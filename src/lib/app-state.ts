import fs from "node:fs";
import path from "node:path";
import {
  type CollectionItemRow,
  type GachaHistoryRow,
  type PlantRow,
  type SessionRow,
  getDb,
  getDbPath,
  getProfile,
  getSchemaVersion,
  serializeCollectionItem,
  serializePlant,
} from "./db";
import { getCurrentAppVersion } from "./app-updater";
import { FULL_CATALOG, getCatalogItemById, type GachaRarity } from "./catalog";
import { MINUTES_PER_BONUS_ORB } from "./gacha-engine";
import { getEvidenceRoot } from "./evidence-storage";
import { getActiveOcrEngineLabel, getAiGatewayStatus } from "./evidence-validator";
import { PLANT_CATALOG, PlantSpecies } from "./plants";
import { computeStreakWeather, formatLocalDateKey } from "./xp-engine";
import type { AppState } from "./types";

export function buildAppState(): AppState {
  const db = getDb();
  const profile = getProfile(db);

  const activePlantRow = db
    .prepare("SELECT * FROM plants WHERE status = 'active' ORDER BY planted_at DESC LIMIT 1")
    .get() as unknown as PlantRow | undefined;

  const maturePlantRows = db
    .prepare("SELECT * FROM plants WHERE status = 'mature' ORDER BY matured_at DESC")
    .all() as unknown as PlantRow[];

  const activeSessionRow = db
    .prepare("SELECT * FROM sessions WHERE status IN ('active', 'paused') ORDER BY created_at DESC LIMIT 1")
    .get() as unknown as SessionRow | undefined;

  const recentSessionRows = db
    .prepare("SELECT * FROM sessions WHERE status = 'completed' ORDER BY ended_at DESC LIMIT 15")
    .all() as unknown as SessionRow[];

  const collectionRows = db
    .prepare("SELECT * FROM collection_items ORDER BY unlocked_at DESC")
    .all() as unknown as CollectionItemRow[];

  const gachaHistoryRows = db
    .prepare("SELECT * FROM gacha_history ORDER BY created_at DESC LIMIT 30")
    .all() as unknown as GachaHistoryRow[];

  const evidenceRows = (
    db
      .prepare(
        `SELECT id, session_id, session_subject_id, plant_id, normalized_subject, topic,
                original_name, stored_name, relative_path, mime_type, file_size,
                validation_method, char_count, created_at
         FROM evidence_files
         ORDER BY created_at DESC`
      )
      .all() as unknown as Array<{
        id: string;
        session_id: string;
        session_subject_id: string;
        plant_id: string | null;
        normalized_subject: string;
        topic: string;
        original_name: string;
        stored_name: string;
        relative_path: string;
        mime_type: string;
        file_size: number;
        validation_method: string;
        char_count: number;
        created_at: string;
      }>
  ).map((row) => ({ ...row }));

  const evidenceByPlant = new Map<string, typeof evidenceRows>();
  const evidenceBySession = new Map<string, typeof evidenceRows>();
  const subjectCounts = new Map<string, { fileCount: number; lastUpdated: string }>();

  for (const ev of evidenceRows) {
    if (ev.plant_id) {
      const list = evidenceByPlant.get(ev.plant_id) ?? [];
      list.push(ev);
      evidenceByPlant.set(ev.plant_id, list);
    }
    const sList = evidenceBySession.get(ev.session_id) ?? [];
    sList.push(ev);
    evidenceBySession.set(ev.session_id, sList);

    const existing = subjectCounts.get(ev.normalized_subject);
    if (!existing) {
      subjectCounts.set(ev.normalized_subject, { fileCount: 1, lastUpdated: ev.created_at });
    } else {
      existing.fileCount += 1;
    }
  }

  const evidenceRoot = getEvidenceRoot();
  if (fs.existsSync(evidenceRoot)) {
    for (const entry of fs.readdirSync(evidenceRoot, { withFileTypes: true })) {
      if (entry.isDirectory() && !entry.name.startsWith(".")) {
        const lower = entry.name.toLowerCase();
        if (!subjectCounts.has(lower)) {
          const dirFiles = fs
            .readdirSync(path.join(evidenceRoot, entry.name))
            .filter((f) => !f.startsWith("."));
          subjectCounts.set(lower, {
            fileCount: dirFiles.length,
            lastUpdated: new Date().toISOString(),
          });
        }
      }
    }
  }

  const maturePlants = maturePlantRows.map((row) => {
    const base = serializePlant(row);
    const files = evidenceByPlant.get(row.id) ?? [];
    const subjects = Array.from(new Set(files.map((f) => f.normalized_subject)));
    return {
      ...base,
      subjects,
      evidenceCount: files.length,
      evidenceFiles: files,
    };
  });

  const activePlant = activePlantRow
    ? (() => {
        const base = serializePlant(activePlantRow);
        const files = evidenceByPlant.get(activePlantRow.id) ?? [];
        return {
          ...base,
          evidenceCount: files.length,
        };
      })()
    : null;

  const collection = collectionRows.map(serializeCollectionItem);
  const activeCompanion =
    collection.find((c) => c.itemId === profile.active_companion_id) ??
    collection.find((c) => c.category !== "biome") ??
    null;

  let pendingSeedChoices: PlantSpecies[] = [];
  if (profile.pending_seed_choices_json) {
    try {
      pendingSeedChoices = JSON.parse(profile.pending_seed_choices_json) as PlantSpecies[];
    } catch {
      pendingSeedChoices = [];
    }
  }

  const recentSessions = recentSessionRows.map((s) => {
    const files = evidenceBySession.get(s.id) ?? [];
    const subjects = Array.from(new Set(files.map((f) => f.normalized_subject)));
    return {
      id: s.id,
      startedAt: s.started_at,
      endedAt: s.ended_at,
      effectiveMinutes: s.effective_minutes,
      baseXp: s.base_xp,
      subjectBonusXp: s.subject_bonus_xp,
      streakBonusXp: s.streak_bonus_xp,
      goldenChance: s.golden_chance,
      goldenTriggered: Boolean(s.golden_triggered),
      totalXp: s.total_xp,
      subjects,
      evidenceCount: files.length,
    };
  });

  const subjects = Array.from(subjectCounts.entries())
    .map(([name, info]) => ({
      name,
      fileCount: info.fileCount,
      lastUpdated: info.lastUpdated,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));

  const weatherInfo = computeStreakWeather(
    profile.last_study_date,
    formatLocalDateKey(new Date())
  );

  const nextMilestoneTarget = (profile.study_orb_milestones + 1) * MINUTES_PER_BONUS_ORB;
  const minutesToNextOrb = Math.max(0, nextMilestoneTarget - profile.total_minutes);

  const gachaHistory = gachaHistoryRows.map((row) => ({
    id: row.id,
    itemId: row.item_id,
    category: row.category,
    rarity: row.rarity as GachaRarity,
    isDuplicate: Boolean(row.is_duplicate),
    isTutorial: Boolean(row.is_tutorial),
    createdAt: row.created_at,
    itemName: getCatalogItemById(row.item_id).name,
  }));

  return {
    profile: {
      gardenMode: profile.garden_mode,
      streakDays: profile.streak_days,
      missedDays: weatherInfo.missedDays,
      weather: weatherInfo.weather,
      lastStudyDate: profile.last_study_date,
      freezesRemaining: profile.freezes_remaining,
      goldenPityMisses: profile.golden_pity_misses,
      pendingOverflowXp: profile.pending_overflow_xp,
      pendingSeedChoices,
      totalXp: profile.total_xp,
      totalMinutes: profile.total_minutes,
      goldenFruitsEarned: profile.golden_fruits_earned,
      gachaOrbs: profile.gacha_orbs,
      studyOrbMilestones: profile.study_orb_milestones,
      minutesToNextOrb,
      gachaPitySr: profile.gacha_pity_sr,
      gachaPitySsr: profile.gacha_pity_ssr,
      tutorialCompleted: Boolean(profile.tutorial_completed),
      activeBiomeId: profile.active_biome_id || "cloud-meadow",
      graphicsQuality: profile.graphics_quality || "auto",
      xpAllocationMode: profile.xp_allocation_mode === "split" ? "split" : "focus",
      activeCompanionId: profile.active_companion_id,
    },
    activePlant,
    activeCompanion,
    activeSession: activeSessionRow
      ? {
          id: activeSessionRow.id,
          status: activeSessionRow.status as "active" | "paused",
          startedAt: activeSessionRow.started_at,
          pausedAt: activeSessionRow.paused_at,
          pausedMs: activeSessionRow.paused_ms,
        }
      : null,
    maturePlants,
    recentSessions,
    subjects,
    evidenceFiles: evidenceRows,
    catalog: PLANT_CATALOG,
    collection,
    fullCatalog: FULL_CATALOG,
    gachaHistory,
    storage: {
      evidenceDir: evidenceRoot,
      dbPath: getDbPath(),
      schemaVersion: getSchemaVersion(db),
      appVersion: getCurrentAppVersion(),
      ocrEngine: getActiveOcrEngineLabel(),
      aiGatewayStatus: getAiGatewayStatus(),
      platform: process.platform,
    },
  };
}
