import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { resolveDbPath } from "./app-paths";
import { GardenMode, getPlantStageInfo, getSpeciesById } from "./plants";

interface SqliteModule {
  DatabaseSync: new (path: string) => DatabaseSync;
}

const { DatabaseSync: SqliteDatabaseSync } = process.getBuiltinModule("node:sqlite") as SqliteModule;

let cachedDb: DatabaseSync | null = null;
let cachedDbPath: string | null = null;

export function getDbPath(): string {
  return resolveDbPath();
}

export function getDb(): DatabaseSync {
  const targetPath = getDbPath();
  if (cachedDb && cachedDbPath === targetPath) {
    return cachedDb;
  }
  if (cachedDb) {
    try {
      cachedDb.close();
    } catch {
      // ignore close error on path switch
    }
    cachedDb = null;
    cachedDbPath = null;
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const db = new SqliteDatabaseSync(targetPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      garden_mode TEXT NOT NULL DEFAULT 'mixed',
      streak_days INTEGER NOT NULL DEFAULT 0,
      last_study_date TEXT,
      freezes_remaining INTEGER NOT NULL DEFAULT 1,
      last_freeze_week TEXT,
      golden_pity_misses INTEGER NOT NULL DEFAULT 0,
      pending_overflow_xp INTEGER NOT NULL DEFAULT 0,
      pending_seed_choices_json TEXT,
      gemini_api_key TEXT,
      total_xp INTEGER NOT NULL DEFAULT 0,
      total_minutes INTEGER NOT NULL DEFAULT 0,
      golden_fruits_earned INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS plants (
      id TEXT PRIMARY KEY,
      species_id TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('active', 'mature')),
      xp INTEGER NOT NULL DEFAULT 0,
      xp_required INTEGER NOT NULL,
      level INTEGER NOT NULL DEFAULT 1,
      planted_at TEXT NOT NULL,
      matured_at TEXT,
      total_minutes INTEGER NOT NULL DEFAULT 0,
      golden_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL CHECK (status IN ('active', 'paused', 'completed', 'discarded')),
      started_at TEXT NOT NULL,
      ended_at TEXT,
      paused_at TEXT,
      paused_ms INTEGER NOT NULL DEFAULT 0,
      effective_minutes INTEGER NOT NULL DEFAULT 0,
      plant_id TEXT REFERENCES plants(id),
      base_xp INTEGER NOT NULL DEFAULT 0,
      subject_bonus_xp INTEGER NOT NULL DEFAULT 0,
      streak_bonus_xp INTEGER NOT NULL DEFAULT 0,
      golden_chance REAL NOT NULL DEFAULT 0,
      golden_triggered INTEGER NOT NULL DEFAULT 0,
      total_xp INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS session_subjects (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      raw_subject TEXT NOT NULL,
      normalized_subject TEXT NOT NULL,
      topic TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS evidence_files (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      session_subject_id TEXT NOT NULL REFERENCES session_subjects(id) ON DELETE CASCADE,
      plant_id TEXT REFERENCES plants(id),
      normalized_subject TEXT NOT NULL,
      topic TEXT NOT NULL,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      relative_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      validation_method TEXT NOT NULL,
      char_count INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS staged_files (
      id TEXT PRIMARY KEY,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      temp_path TEXT NOT NULL,
      validation_method TEXT NOT NULL,
      char_count INTEGER NOT NULL,
      preview_text TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const now = new Date().toISOString();
  const profileRow = db.prepare("SELECT id FROM profile WHERE id = 1").get();
  if (!profileRow) {
    db.prepare(
      `INSERT INTO profile (id, garden_mode, updated_at) VALUES (1, 'mixed', ?)`
    ).run(now);
  }

  const activePlant = db
    .prepare("SELECT id FROM plants WHERE status = 'active' LIMIT 1")
    .get();
  const pendingSeed = db
    .prepare("SELECT pending_seed_choices_json FROM profile WHERE id = 1")
    .get() as { pending_seed_choices_json: string | null } | undefined;

  if (!activePlant && !pendingSeed?.pending_seed_choices_json) {
    const starter = getSpeciesById("thong-xanh");
    db.prepare(
      `INSERT INTO plants (id, species_id, status, xp, xp_required, level, planted_at)
       VALUES (?, ?, 'active', 0, ?, 1, ?)`
    ).run(crypto.randomUUID(), starter.id, starter.xpRequired, now);
  }

  cachedDb = db;
  cachedDbPath = targetPath;
  return db;
}

export interface ProfileRow {
  id: number;
  garden_mode: GardenMode;
  streak_days: number;
  last_study_date: string | null;
  freezes_remaining: number;
  last_freeze_week: string | null;
  golden_pity_misses: number;
  pending_overflow_xp: number;
  pending_seed_choices_json: string | null;
  gemini_api_key: string | null;
  total_xp: number;
  total_minutes: number;
  golden_fruits_earned: number;
  updated_at: string;
}

export interface PlantRow {
  id: string;
  species_id: string;
  status: "active" | "mature";
  xp: number;
  xp_required: number;
  level: number;
  planted_at: string;
  matured_at: string | null;
  total_minutes: number;
  golden_count: number;
}

export interface SessionRow {
  id: string;
  status: "active" | "paused" | "completed" | "discarded";
  started_at: string;
  ended_at: string | null;
  paused_at: string | null;
  paused_ms: number;
  effective_minutes: number;
  plant_id: string | null;
  base_xp: number;
  subject_bonus_xp: number;
  streak_bonus_xp: number;
  golden_chance: number;
  golden_triggered: number;
  total_xp: number;
  created_at: string;
}

export function getProfile(db: DatabaseSync): ProfileRow {
  return db.prepare("SELECT * FROM profile WHERE id = 1").get() as unknown as ProfileRow;
}

export function serializePlant(row: PlantRow) {
  const species = getSpeciesById(row.species_id);
  const stage = getPlantStageInfo(species, row.xp);
  return {
    id: row.id,
    speciesId: row.species_id,
    status: row.status,
    xp: row.xp,
    xpRequired: row.xp_required,
    level: stage.level,
    stageName: stage.stageName,
    currentThreshold: stage.currentThreshold,
    nextThreshold: stage.nextThreshold,
    progressPercent: stage.progressPercent,
    isMax: stage.isMax,
    plantedAt: row.planted_at,
    maturedAt: row.matured_at,
    totalMinutes: row.total_minutes,
    goldenCount: row.golden_count,
    species,
  };
}
