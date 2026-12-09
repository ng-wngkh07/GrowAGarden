import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  getDb,
  getProfile,
  PlantRow,
  SessionRow,
  serializePlant,
  type CollectionItemRow,
  type XpAllocationMode,
} from "@/lib/db";
import { calculateStudyHourOrbs, computeXpDistribution } from "@/lib/gacha-engine";
import {
  commitStagedFileToEvidence,
  normalizeSubjectFolder,
  sanitizeTopicForFilename,
} from "@/lib/evidence-storage";
import { pickSeedPackChoices } from "@/lib/plants";
import {
  applyXpToPlant,
  calculateSessionRewards,
  formatLocalDateKey,
  MIN_SESSION_MINUTES,
} from "@/lib/xp-engine";
import { buildAppState } from "@/lib/app-state";
import type { FinisherEvent, XpAllocationItem } from "@/lib/types";

export const runtime = "nodejs";

interface SubjectSubmissionInput {
  subjectName: string;
  topic: string;
  stagedFileIds: string[];
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const session = db
      .prepare("SELECT * FROM sessions WHERE id = ?")
      .get(id) as unknown as SessionRow | undefined;

    if (!session || (session.status !== "active" && session.status !== "paused")) {
      return NextResponse.json(
        { error: "Buổi học không tồn tại hoặc đã kết thúc." },
        { status: 404 }
      );
    }

    const body = (await req.json()) as {
      subjects?: SubjectSubmissionInput[];
      adjustedEndedAt?: string;
      xpAllocationMode?: XpAllocationMode;
      targetCompanionId?: string;
    };

    if (!Array.isArray(body.subjects) || body.subjects.length === 0) {
      return NextResponse.json(
        { error: "Cần thêm ít nhất 1 môn học kèm tài liệu ghi chép hợp lệ." },
        { status: 400 }
      );
    }

    // Pre-validate all subject inputs and staged files before mutating disk/DB
    const preparedSubjects: Array<{
      rawSubject: string;
      normalizedSubject: string;
      sanitizedTopic: string;
      stagedFiles: Array<{
        id: string;
        original_name: string;
        mime_type: string;
        file_size: number;
        temp_path: string;
        validation_method: string;
        char_count: number;
      }>;
    }> = [];

    for (let i = 0; i < body.subjects.length; i++) {
      const item = body.subjects[i];
      if (!item || typeof item.subjectName !== "string" || typeof item.topic !== "string") {
        return NextResponse.json(
          { error: `Môn học thứ ${i + 1} thiếu thông tin.` },
          { status: 400 }
        );
      }

      const normalizedSubject = normalizeSubjectFolder(item.subjectName);
      const sanitizedTopic = sanitizeTopicForFilename(item.topic);

      if (!Array.isArray(item.stagedFileIds) || item.stagedFileIds.length === 0) {
        return NextResponse.json(
          {
            error: `Môn "${item.subjectName}" chưa có tài liệu ghi chép hợp lệ nào.`,
          },
          { status: 400 }
        );
      }

      const stagedFiles = [];
      for (const sid of item.stagedFileIds) {
        const row = db
          .prepare("SELECT * FROM staged_files WHERE id = ?")
          .get(sid) as
          | {
              id: string;
              original_name: string;
              mime_type: string;
              file_size: number;
              temp_path: string;
              validation_method: string;
              char_count: number;
            }
          | undefined;
        if (!row) {
          return NextResponse.json(
            { error: "Một tài liệu đã hết hạn hoặc không tồn tại. Vui lòng tải lại." },
            { status: 400 }
          );
        }
        stagedFiles.push(row);
      }

      preparedSubjects.push({
        rawSubject: item.subjectName.trim(),
        normalizedSubject,
        sanitizedTopic,
        stagedFiles,
      });
    }

    const nowDate = new Date();
    const startMs = new Date(session.started_at).getTime();
    let endDate = nowDate;

    if (body.adjustedEndedAt) {
      const parsedEnd = new Date(body.adjustedEndedAt);
      if (
        Number.isNaN(parsedEnd.getTime()) ||
        parsedEnd.getTime() < startMs ||
        parsedEnd.getTime() > nowDate.getTime() + 60_000
      ) {
        return NextResponse.json(
          { error: "Thời gian kết thúc điều chỉnh không hợp lệ." },
          { status: 400 }
        );
      }
      endDate = parsedEnd;
    }

    let extraPausedMs = session.paused_ms;
    if (session.status === "paused" && session.paused_at) {
      extraPausedMs += Math.max(0, endDate.getTime() - new Date(session.paused_at).getTime());
    }

    const activeMs = Math.max(0, endDate.getTime() - startMs - extraPausedMs);
    const effectiveMinutes = Math.floor(activeMs / 60_000);

    const profile = getProfile(db);
    let activePlant = db
      .prepare("SELECT * FROM plants WHERE status = 'active' LIMIT 1")
      .get() as unknown as PlantRow | undefined;

    if (!activePlant && !profile.pending_seed_choices_json) {
      const idNew = crypto.randomUUID();
      db.prepare(
        `INSERT INTO plants (id, species_id, status, xp, xp_required, level, planted_at)
         VALUES (?, 'thong-xanh', 'active', 0, 1000, 1, ?)`
      ).run(idNew, endDate.toISOString());
      activePlant = db
        .prepare("SELECT * FROM plants WHERE id = ?")
        .get(idNew) as unknown as PlantRow;
    }

    const uniqueSubjects = new Set(preparedSubjects.map((s) => s.normalizedSubject));
    const todayKey = formatLocalDateKey(endDate);

    const rewards = calculateSessionRewards({
      effectiveMinutes,
      uniqueSubjectCount: uniqueSubjects.size,
      lastStudyDate: profile.last_study_date,
      todayDate: todayKey,
      currentStreak: profile.streak_days,
      freezesRemaining: profile.freezes_remaining,
      lastFreezeResetWeek: profile.last_freeze_week,
      goldenPityMisses: profile.golden_pity_misses,
    });

    const savedFiles: Array<{
      id: string;
      subject: string;
      topic: string;
      storedName: string;
      relativePath: string;
      folderCreated: boolean;
      method: string;
    }> = [];

    const nowIso = endDate.toISOString();
    const targetPlantId = activePlant?.id ?? null;

    db.exec("BEGIN IMMEDIATE");
    try {
      for (const subj of preparedSubjects) {
        const subjectId = crypto.randomUUID();
        db.prepare(
          `INSERT INTO session_subjects (id, session_id, raw_subject, normalized_subject, topic, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(
          subjectId,
          id,
          subj.rawSubject,
          subj.normalizedSubject,
          subj.sanitizedTopic,
          nowIso
        );

        for (const staged of subj.stagedFiles) {
          const committed = commitStagedFileToEvidence(
            staged.temp_path,
            subj.rawSubject,
            subj.sanitizedTopic,
            staged.original_name,
            endDate
          );

          const evId = crypto.randomUUID();
          db.prepare(
            `INSERT INTO evidence_files
             (id, session_id, session_subject_id, plant_id, normalized_subject, topic,
              original_name, stored_name, relative_path, mime_type, file_size,
              validation_method, char_count, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            evId,
            id,
            subjectId,
            targetPlantId,
            committed.normalizedSubject,
            committed.sanitizedTopic,
            staged.original_name,
            committed.storedName,
            committed.relativePath,
            staged.mime_type,
            staged.file_size,
            staged.validation_method,
            staged.char_count,
            nowIso
          );

          db.prepare("DELETE FROM staged_files WHERE id = ?").run(staged.id);

          savedFiles.push({
            id: evId,
            subject: committed.normalizedSubject,
            topic: committed.sanitizedTopic,
            storedName: committed.storedName,
            relativePath: committed.relativePath,
            folderCreated: committed.folderCreated,
            method: staged.validation_method,
          });
        }
      }

      db.prepare(
        `UPDATE sessions
         SET status = 'completed',
             ended_at = ?,
             paused_at = NULL,
             paused_ms = ?,
             effective_minutes = ?,
             plant_id = ?,
             base_xp = ?,
             subject_bonus_xp = ?,
             streak_bonus_xp = ?,
             golden_chance = ?,
             golden_triggered = ?,
             total_xp = ?
         WHERE id = ?`
      ).run(
        nowIso,
        extraPausedMs,
        effectiveMinutes,
        targetPlantId,
        rewards.baseXp,
        rewards.subjectBonusXp,
        rewards.streakBonusXp,
        rewards.goldenChance,
        rewards.goldenTriggered ? 1 : 0,
        rewards.totalXp,
        id
      );

      let plantUpdate: {
        reachedMax: boolean;
        overflowXp: number;
        maturedPlant: ReturnType<typeof serializePlant> | null;
        activePlant: ReturnType<typeof serializePlant> | null;
      } = {
        reachedMax: false,
        overflowXp: 0,
        maturedPlant: null,
        activePlant: null,
      };

      let pendingOverflow = profile.pending_overflow_xp;
      let pendingSeedJson = profile.pending_seed_choices_json;
      let orbsFromLevelMax = 0;
      let finisherEvent: FinisherEvent | null = null;

      const resolvedXpMode: XpAllocationMode =
        body.xpAllocationMode === "split" || body.xpAllocationMode === "focus"
          ? body.xpAllocationMode
          : profile.xp_allocation_mode === "split"
            ? "split"
            : "focus";

      const unlockedCollectionRows = db
        .prepare("SELECT * FROM collection_items ORDER BY unlocked_at ASC")
        .all() as unknown as CollectionItemRow[];

      const distributions = computeXpDistribution(
        unlockedCollectionRows.map((row) => ({
          itemId: row.item_id,
          category: row.category,
          stars: row.stars,
          xp: row.xp,
          xpRequired: row.xp_required,
          level: row.level,
          evolutionBranch: row.evolution_branch,
        })),
        rewards.totalXp,
        resolvedXpMode,
        typeof body.targetCompanionId === "string" ? body.targetCompanionId : null,
        profile.active_companion_id
      );

      const xpAllocations: XpAllocationItem[] = distributions.map((d) => ({
        itemId: d.itemId,
        name: d.name,
        category: d.category,
        xpAdded: d.xpAdded,
        prevLevel: d.prevLevel,
        newLevel: d.newLevel,
        reachedMax: d.reachedMax,
      }));

      for (const alloc of distributions) {
        if (alloc.reachedMax) {
          orbsFromLevelMax += 1;
          const shouldReplaceFinisher =
            !finisherEvent ||
            (finisherEvent.category !== "character" && alloc.category === "character") ||
            alloc.needsBranchChoice;
          if (shouldReplaceFinisher) {
            finisherEvent = {
              itemId: alloc.itemId,
              category: alloc.category,
              name: alloc.name,
              finisherName: alloc.finisherName,
              evolutionBranch: alloc.evolutionBranch,
              needsBranchChoice: alloc.needsBranchChoice,
            };
          }
        }

        db.prepare(
          `UPDATE collection_items
           SET xp = ?,
               level = ?,
               finisher_count = finisher_count + ?,
               last_leveled_at = ?
           WHERE item_id = ?`
        ).run(alloc.nextXp, alloc.newLevel, alloc.reachedMax ? 1 : 0, nowIso, alloc.itemId);
      }

      if (activePlant) {
        const plantAlloc = distributions.find((d) => d.itemId === activePlant.species_id);
        const hasSyncedCollectionRow = unlockedCollectionRows.some(
          (row) => row.item_id === activePlant.species_id
        );
        const xpForPlant = plantAlloc
          ? plantAlloc.xpAdded
          : hasSyncedCollectionRow
            ? 0
            : rewards.totalXp;

        const applied = applyXpToPlant(activePlant.species_id, activePlant.xp, xpForPlant);
        const newMinutes = activePlant.total_minutes + effectiveMinutes;
        const newGolden = activePlant.golden_count + (rewards.goldenTriggered ? 1 : 0);

        if (xpForPlant > 0 && applied.reachedMax) {
          db.prepare(
            `UPDATE plants
             SET status = 'mature', xp = ?, level = 5, matured_at = ?, total_minutes = ?, golden_count = ?
             WHERE id = ?`
          ).run(applied.newXp, nowIso, newMinutes, newGolden, activePlant.id);

          const maturedRow = db
            .prepare("SELECT * FROM plants WHERE id = ?")
            .get(activePlant.id) as unknown as PlantRow;

          const ownedSpecies = (
            db.prepare("SELECT DISTINCT species_id FROM plants WHERE status = 'mature'").all() as Array<{
              species_id: string;
            }>
          ).map((r) => r.species_id);

          const choices = pickSeedPackChoices(
            profile.garden_mode,
            ownedSpecies,
            rewards.goldenTriggered || profile.golden_fruits_earned > 0
          );
          pendingOverflow = profile.pending_overflow_xp + applied.overflowXp;
          pendingSeedJson = JSON.stringify(choices);

          if (!plantAlloc && orbsFromLevelMax === 0) {
            orbsFromLevelMax = 1;
          }

          plantUpdate = {
            reachedMax: true,
            overflowXp: applied.overflowXp,
            maturedPlant: serializePlant(maturedRow),
            activePlant: null,
          };
        } else {
          db.prepare(
            `UPDATE plants
             SET xp = ?, level = ?, total_minutes = ?, golden_count = ?
             WHERE id = ?`
          ).run(applied.newXp, applied.level, newMinutes, newGolden, activePlant.id);

          const updatedRow = db
            .prepare("SELECT * FROM plants WHERE id = ?")
            .get(activePlant.id) as unknown as PlantRow;

          plantUpdate = {
            reachedMax: false,
            overflowXp: 0,
            maturedPlant: null,
            activePlant: serializePlant(updatedRow),
          };
        }
      } else if (distributions.length === 0) {
        pendingOverflow = profile.pending_overflow_xp + rewards.totalXp;
      }

      const hourMilestone = calculateStudyHourOrbs(
        profile.total_minutes + effectiveMinutes,
        profile.study_orb_milestones
      );
      const orbsFromStudyHours = hourMilestone.earnedOrbs;
      const totalOrbsEarned = orbsFromLevelMax + orbsFromStudyHours;

      db.prepare(
        `UPDATE profile
         SET streak_days = ?,
             last_study_date = ?,
             freezes_remaining = ?,
             last_freeze_week = ?,
             golden_pity_misses = ?,
             pending_overflow_xp = ?,
             pending_seed_choices_json = ?,
             total_xp = total_xp + ?,
             total_minutes = total_minutes + ?,
             golden_fruits_earned = golden_fruits_earned + ?,
             gacha_orbs = gacha_orbs + ?,
             study_orb_milestones = ?,
             updated_at = ?
         WHERE id = 1`
      ).run(
        rewards.streakDays,
        rewards.baseXp > 0 ? todayKey : profile.last_study_date,
        rewards.freezesRemaining,
        rewards.lastFreezeResetWeek,
        rewards.nextPityMisses,
        pendingOverflow,
        pendingSeedJson,
        rewards.totalXp,
        effectiveMinutes,
        rewards.goldenTriggered ? 1 : 0,
        totalOrbsEarned,
        hourMilestone.nextMilestones,
        nowIso
      );

      db.exec("COMMIT");

      const state = buildAppState();
      return NextResponse.json({
        ok: true,
        belowMinimumMinutes: effectiveMinutes < MIN_SESSION_MINUTES,
        rewards,
        xpAllocationMode: resolvedXpMode,
        xpAllocations,
        orbsEarned: totalOrbsEarned,
        orbsFromLevelMax,
        orbsFromStudyHours,
        finisherEvent,
        savedFiles,
        plantUpdate,
        state,
      });
    } catch (innerErr) {
      db.exec("ROLLBACK");
      throw innerErr;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể hoàn tất buổi học.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
