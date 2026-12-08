import fs from "node:fs";
import path from "node:path";
import {
  getDb,
  getDbPath,
  getProfile,
  PlantRow,
  SessionRow,
  serializePlant,
} from "./db";
import { getEvidenceRoot } from "./evidence-storage";
import { getActiveOcrEngineLabel } from "./evidence-validator";
import { PLANT_CATALOG, PlantSpecies } from "./plants";
import { computeStreakWeather, formatLocalDateKey } from "./xp-engine";

export function buildAppState() {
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

  const evidenceRows = db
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
    }>;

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

  // Also detect existing subdirectories directly in ./evidence/
  const evidenceRoot = getEvidenceRoot();
  if (fs.existsSync(evidenceRoot)) {
    for (const entry of fs.readdirSync(evidenceRoot, { withFileTypes: true })) {
      if (entry.isDirectory() && !entry.name.startsWith(".")) {
        const lower = entry.name.toLowerCase();
        if (!subjectCounts.has(lower)) {
          const dirFiles = fs.readdirSync(path.join(evidenceRoot, entry.name)).filter((f) => !f.startsWith("."));
          subjectCounts.set(lower, { fileCount: dirFiles.length, lastUpdated: new Date().toISOString() });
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

  const maskedKey = profile.gemini_api_key
    ? `••••${profile.gemini_api_key.slice(-4)}`
    : null;

  const weatherInfo = computeStreakWeather(
    profile.last_study_date,
    formatLocalDateKey(new Date())
  );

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
      hasGeminiApiKey: Boolean(profile.gemini_api_key?.trim()),
      maskedGeminiKey: maskedKey,
      totalXp: profile.total_xp,
      totalMinutes: profile.total_minutes,
      goldenFruitsEarned: profile.golden_fruits_earned,
    },
    activePlant,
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
    storage: {
      evidenceDir: evidenceRoot,
      dbPath: getDbPath(),
      ocrEngine: getActiveOcrEngineLabel(),
      platform: process.platform,
    },
  };
}
