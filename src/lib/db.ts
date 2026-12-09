import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { resolveDbPath } from "./app-paths";
import {
  type CatalogCategory,
  type CharizardBranch,
  getCatalogItemById,
  getCompanionStageInfo,
} from "./catalog";
import { GardenMode, getPlantStageInfo, getSpeciesById } from "./plants";

export type GraphicsQuality = "auto" | "low" | "medium" | "high" | "ultra";
export type XpAllocationMode = "focus" | "split";
export const CURRENT_SCHEMA_VERSION = 3;

interface SqliteModule {
  DatabaseSync: new (path: string) => DatabaseSync;
}

const { DatabaseSync: SqliteDatabaseSync } = process.getBuiltinModule("node:sqlite") as SqliteModule;

let cachedDb: DatabaseSync | null = null;
let cachedDbPath: string | null = null;

export function getDbPath(): string {
  return resolveDbPath();
}

function ensureColumn(
  db: DatabaseSync,
  table: string,
  column: string,
  definition: string
): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function getSchemaVersion(db: DatabaseSync): number {
  const row = db.prepare("PRAGMA user_version").get() as { user_version?: number } | undefined;
  return typeof row?.user_version === "number" ? row.user_version : 0;
}

function formatBackupTimestamp(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(
    d.getMinutes()
  )}${pad(d.getSeconds())}`;
}

export function backupDatabaseBeforeMigration(
  db: DatabaseSync,
  dbPath: string,
  fromVersion: number
): string | null {
  if (!dbPath || dbPath === ":memory:" || !fs.existsSync(dbPath)) {
    return null;
  }
  try {
    db.exec("PRAGMA wal_checkpoint(PASSIVE);");
  } catch {
    // ignore checkpoint errors if DB wasn't in WAL yet
  }

  const backupPath = `${dbPath}.bak-v${fromVersion}-${formatBackupTimestamp()}`;
  fs.copyFileSync(dbPath, backupPath);

  const dir = path.dirname(dbPath);
  const baseName = `${path.basename(dbPath)}.bak-v`;
  const existingBackups = fs
    .readdirSync(dir)
    .filter((name) => name.startsWith(baseName))
    .map((name) => ({
      name,
      fullPath: path.join(dir, name),
      mtimeMs: fs.statSync(path.join(dir, name)).mtimeMs,
    }))
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  for (const stale of existingBackups.slice(3)) {
    fs.rmSync(stale.fullPath, { force: true });
  }
  return backupPath;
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

  const existingProfileTable = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='profile'")
    .get() as { name?: string } | undefined;
  const previousVersion = getSchemaVersion(db);
  if (existingProfileTable && previousVersion < CURRENT_SCHEMA_VERSION) {
    backupDatabaseBeforeMigration(db, targetPath, previousVersion);
  }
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
      gacha_orbs INTEGER NOT NULL DEFAULT 1,
      study_orb_milestones INTEGER NOT NULL DEFAULT 0,
      gacha_pity_sr INTEGER NOT NULL DEFAULT 0,
      gacha_pity_ssr INTEGER NOT NULL DEFAULT 0,
      tutorial_completed INTEGER NOT NULL DEFAULT 0,
      active_biome_id TEXT NOT NULL DEFAULT 'cloud-meadow',
      graphics_quality TEXT NOT NULL DEFAULT 'auto',
      xp_allocation_mode TEXT NOT NULL DEFAULT 'focus',
      active_companion_id TEXT,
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

    CREATE TABLE IF NOT EXISTS collection_items (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL CHECK (category IN ('character', 'tree', 'flower', 'biome')),
      stars INTEGER NOT NULL DEFAULT 1,
      xp INTEGER NOT NULL DEFAULT 0,
      xp_required INTEGER NOT NULL,
      level INTEGER NOT NULL DEFAULT 1,
      evolution_branch TEXT,
      finisher_count INTEGER NOT NULL DEFAULT 0,
      unlocked_at TEXT NOT NULL,
      last_leveled_at TEXT
    );

    CREATE TABLE IF NOT EXISTS gacha_history (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL,
      category TEXT NOT NULL,
      rarity TEXT NOT NULL,
      is_duplicate INTEGER NOT NULL DEFAULT 0,
      is_tutorial INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  // Safe migrations for pre-existing databases
  ensureColumn(db, "profile", "gacha_orbs", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "profile", "study_orb_milestones", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "profile", "gacha_pity_sr", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "profile", "gacha_pity_ssr", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "profile", "tutorial_completed", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "profile", "active_biome_id", "TEXT NOT NULL DEFAULT 'cloud-meadow'");
  ensureColumn(db, "profile", "graphics_quality", "TEXT NOT NULL DEFAULT 'auto'");
  ensureColumn(db, "profile", "xp_allocation_mode", "TEXT NOT NULL DEFAULT 'focus'");
  ensureColumn(db, "profile", "active_companion_id", "TEXT");
  db.exec(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION};`);

  const now = new Date().toISOString();
  const profileRow = db.prepare("SELECT id FROM profile WHERE id = 1").get();
  if (!profileRow) {
    db.prepare(
      `INSERT INTO profile (id, garden_mode, gacha_orbs, tutorial_completed, active_biome_id, graphics_quality, updated_at)
       VALUES (1, 'mixed', 1, 0, 'cloud-meadow', 'auto', ?)`
    ).run(now);
  }

  // Ensure default biome is unlocked
  const defaultBiome = db
    .prepare("SELECT id FROM collection_items WHERE item_id = 'cloud-meadow'")
    .get();
  if (!defaultBiome) {
    db.prepare(
      `INSERT INTO collection_items (id, item_id, category, stars, xp, xp_required, level, unlocked_at)
       VALUES (?, 'cloud-meadow', 'biome', 1, 0, 0, 1, ?)`
    ).run(crypto.randomUUID(), now);
  }

  const activePlant = db
    .prepare("SELECT * FROM plants WHERE status = 'active' LIMIT 1")
    .get() as unknown as PlantRow | undefined;
  const pendingSeed = db
    .prepare("SELECT pending_seed_choices_json, active_companion_id, total_minutes FROM profile WHERE id = 1")
    .get() as
    | {
        pending_seed_choices_json: string | null;
        active_companion_id: string | null;
        total_minutes: number;
      }
    | undefined;

  if (!activePlant && !pendingSeed?.pending_seed_choices_json) {
    const starter = getSpeciesById("thong-xanh");
    db.prepare(
      `INSERT INTO plants (id, species_id, status, xp, xp_required, level, planted_at)
       VALUES (?, ?, 'active', 0, ?, 1, ?)`
    ).run(crypto.randomUUID(), starter.id, starter.xpRequired, now);
  }

  // Sync existing active/mature plants into collection_items if needed
  const existingCompanions = db
    .prepare("SELECT item_id FROM collection_items WHERE category IN ('character', 'tree', 'flower')")
    .all() as Array<{ item_id: string }>;

  if (existingCompanions.length === 0) {
    const allPlants = db.prepare("SELECT * FROM plants ORDER BY planted_at ASC").all() as unknown as PlantRow[];
    for (const pl of allPlants) {
      const catItem = getCatalogItemById(pl.species_id);
      const exists = db
        .prepare("SELECT id FROM collection_items WHERE item_id = ?")
        .get(catItem.id);
      if (!exists) {
        db.prepare(
          `INSERT INTO collection_items (id, item_id, category, stars, xp, xp_required, level, finisher_count, unlocked_at)
           VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?)`
        ).run(
          crypto.randomUUID(),
          catItem.id,
          catItem.category,
          pl.xp,
          catItem.xpRequired,
          pl.level,
          pl.status === "mature" ? 1 : 0,
          pl.planted_at
        );
      }
    }
  }

  // Ensure active_companion_id is populated if a plant is active
  if (!pendingSeed?.active_companion_id) {
    const currentActivePlant = db
      .prepare("SELECT species_id FROM plants WHERE status = 'active' LIMIT 1")
      .get() as { species_id: string } | undefined;
    const fallbackCompanion = currentActivePlant?.species_id ?? "thong-xanh";
    const ensureRow = db
      .prepare("SELECT item_id FROM collection_items WHERE item_id = ?")
      .get(fallbackCompanion);
    if (!ensureRow) {
      const item = getCatalogItemById(fallbackCompanion);
      db.prepare(
        `INSERT INTO collection_items (id, item_id, category, stars, xp, xp_required, level, unlocked_at)
         VALUES (?, ?, ?, 1, 0, ?, 1, ?)`
      ).run(crypto.randomUUID(), item.id, item.category, item.xpRequired, now);
    }
    db.prepare("UPDATE profile SET active_companion_id = ? WHERE id = 1").run(fallbackCompanion);
  }

  // If this is an existing user with prior study minutes, mark tutorial completed so it doesn't interrupt them
  if ((pendingSeed?.total_minutes ?? 0) > 0) {
    db.prepare("UPDATE profile SET tutorial_completed = 1 WHERE id = 1 AND tutorial_completed = 0").run();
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
  gacha_orbs: number;
  study_orb_milestones: number;
  gacha_pity_sr: number;
  gacha_pity_ssr: number;
  tutorial_completed: number;
  active_biome_id: string;
  graphics_quality: GraphicsQuality;
  xp_allocation_mode: XpAllocationMode;
  active_companion_id: string | null;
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

export interface CollectionItemRow {
  id: string;
  item_id: string;
  category: CatalogCategory;
  stars: number;
  xp: number;
  xp_required: number;
  level: number;
  evolution_branch: CharizardBranch | null;
  finisher_count: number;
  unlocked_at: string;
  last_leveled_at: string | null;
}

export interface GachaHistoryRow {
  id: string;
  item_id: string;
  category: CatalogCategory;
  rarity: string;
  is_duplicate: number;
  is_tutorial: number;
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

export function serializeCollectionItem(row: CollectionItemRow) {
  const catalogItem = getCatalogItemById(row.item_id);
  const stage = getCompanionStageInfo(catalogItem, row.xp, row.evolution_branch);
  return {
    id: row.id,
    itemId: row.item_id,
    category: row.category,
    stars: row.stars,
    xp: row.xp,
    xpRequired: row.xp_required,
    level: stage.level,
    stageName: stage.stageName,
    currentThreshold: stage.currentThreshold,
    nextThreshold: stage.nextThreshold,
    progressPercent: stage.progressPercent,
    isMax: stage.isMax,
    evolutionBranch: row.evolution_branch,
    finisherCount: row.finisher_count,
    unlockedAt: row.unlocked_at,
    lastLeveledAt: row.last_leveled_at,
    item: catalogItem,
  };
}
