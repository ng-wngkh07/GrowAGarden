import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, it, expect } from "vitest";
import { resolveDbPath, resolveEvidenceRoot, resolveStagingRoot } from "@/lib/app-paths";
import { buildAppState } from "@/lib/app-state";
import { CURRENT_SCHEMA_VERSION, getDb, getSchemaVersion } from "@/lib/db";
import {
  formatVietnamDate,
  normalizeSubjectFolder,
  resolveSafeSubpath,
  resolveUniqueEvidencePath,
  sanitizeTopicForFilename,
} from "@/lib/evidence-storage";

describe("evidence-storage", () => {
  let tmpRoot: string;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cg-storage-test-"));
    process.env.CLOUD_GARDEN_EVIDENCE_DIR = tmpRoot;
  });

  afterEach(() => {
    delete process.env.CLOUD_GARDEN_EVIDENCE_DIR;
    delete process.env.CLOUD_GARDEN_DATA_DIR;
    delete process.env.CLOUD_GARDEN_DB_PATH;
    delete process.env.CLOUD_GARDEN_STAGING_DIR;
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it("normalizes subject names to lowercase and prevents traversal", () => {
    expect(normalizeSubjectFolder("  Toán   Cao Cấp  ")).toBe("toán cao cấp");
    expect(normalizeSubjectFolder("IELTS / Writing: Task 2")).toBe("ielts writing task 2");
    expect(() => normalizeSubjectFolder("   ")).toThrow();
    expect(() => resolveSafeSubpath(tmpRoot, "../../etc/passwd")).toThrow();
    expect(() => resolveSafeSubpath(tmpRoot, "/etc/passwd")).toThrow();
  });

  it("guards Windows reserved names and trailing dots/spaces", () => {
    expect(normalizeSubjectFolder("CON")).toBe("con_folder");
    expect(normalizeSubjectFolder("...NUL...")).toBe("nul_folder");
    expect(sanitizeTopicForFilename("PRN")).toBe("PRN_note");
    expect(sanitizeTopicForFilename("Bài tập 1...   ")).toBe("Bài tập 1");
  });

  it("formats DD-MM-YYYY - topic filenames with POSIX relativePath and avoids overwriting duplicates", () => {
    const fixedDate = new Date(2026, 11, 7, 10, 0, 0); // 07-12-2026
    expect(formatVietnamDate(fixedDate)).toBe("07-12-2026");
    expect(sanitizeTopicForFilename("Đạo hàm / Tích phân")).toBe("Đạo hàm Tích phân");

    const first = resolveUniqueEvidencePath("Toán Cao Cấp", "Đạo hàm", "note.png", fixedDate);
    expect(first.normalizedSubject).toBe("toán cao cấp");
    expect(first.folderCreated).toBe(true);
    expect(first.storedName).toBe("07-12-2026 - Đạo hàm.png");
    expect(first.relativePath).toBe("toán cao cấp/07-12-2026 - Đạo hàm.png");
    expect(first.relativePath.includes("\\")).toBe(false);
    fs.writeFileSync(first.absolutePath, "file-1");

    const second = resolveUniqueEvidencePath("TOÁN CAO CẤP", "Đạo hàm", "note2.png", fixedDate);
    expect(second.folderCreated).toBe(false);
    expect(second.storedName).toBe("07-12-2026 - Đạo hàm_1.png");
    expect(second.subjectDir).toBe(first.subjectDir);
  });

  it("isolates DB, evidence, and staging roots per CLOUD_GARDEN_DATA_DIR", () => {
    delete process.env.CLOUD_GARDEN_EVIDENCE_DIR;
    const machineA = path.join(tmpRoot, "machine-a");
    const machineB = path.join(tmpRoot, "machine-b");

    process.env.CLOUD_GARDEN_DATA_DIR = machineA;
    expect(resolveDbPath()).toBe(path.join(machineA, "cloud-garden.db"));
    expect(resolveEvidenceRoot()).toBe(path.join(machineA, "evidence"));
    expect(resolveStagingRoot()).toBe(path.join(machineA, "staging"));
    const dbA = getDb();
    dbA.prepare("UPDATE profile SET total_xp = 123 WHERE id = 1").run();

    process.env.CLOUD_GARDEN_DATA_DIR = machineB;
    expect(resolveDbPath()).toBe(path.join(machineB, "cloud-garden.db"));
    expect(resolveEvidenceRoot()).toBe(path.join(machineB, "evidence"));
    expect(resolveStagingRoot()).toBe(path.join(machineB, "staging"));
    const dbB = getDb();
    const rowB = dbB.prepare("SELECT total_xp FROM profile WHERE id = 1").get() as {
      total_xp: number;
    };
    expect(rowB.total_xp).toBe(0);
    dbB.close();
  });

  it("serializes all SQLite rows in buildAppState as plain objects (no null-prototype objects for Next.js RSC)", () => {
    delete process.env.CLOUD_GARDEN_EVIDENCE_DIR;
    process.env.CLOUD_GARDEN_DATA_DIR = path.join(tmpRoot, "rsc-plain");
    const db = getDb();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO sessions (id, status, started_at, ended_at, paused_ms, effective_minutes, base_xp, subject_bonus_xp, streak_bonus_xp, golden_chance, golden_triggered, total_xp, created_at)
       VALUES ('s1', 'completed', ?, ?, 0, 30, 30, 10, 0, 0, 0, 40, ?)`
    ).run(now, now, now);
    db.prepare(
      `INSERT INTO session_subjects (id, session_id, raw_subject, normalized_subject, topic, created_at)
       VALUES ('ss1', 's1', 'Math', 'math', 'integrals', ?)`
    ).run(now);
    db.prepare(
      `INSERT INTO evidence_files (id, session_id, session_subject_id, plant_id, normalized_subject, topic, original_name, stored_name, relative_path, mime_type, file_size, validation_method, char_count, created_at)
       VALUES ('ev1', 's1', 'ss1', NULL, 'math', 'integrals', 'note.txt', 'note.txt', 'math/note.txt', 'text/plain', 120, 'fast-path-text', 120, ?)`
    ).run(now);

    const state = buildAppState();
    expect(state.evidenceFiles).toHaveLength(1);

    const assertPlainTree = (value: unknown, trail: string) => {
      if (value === null || typeof value !== "object") return;
      if (Array.isArray(value)) {
        value.forEach((v, i) => assertPlainTree(v, `${trail}[${i}]`));
        return;
      }
      expect(
        Object.getPrototypeOf(value),
        `Non-plain object prototype at ${trail}`
      ).toBe(Object.prototype);
      for (const [k, v] of Object.entries(value)) {
        assertPlainTree(v, `${trail}.${k}`);
      }
    };
    assertPlainTree(state, "AppState");
    db.close();
  });

  it("auto-backups and migrates legacy SQLite DB (v0 without xp_allocation_mode) to current schema version", () => {
    delete process.env.CLOUD_GARDEN_EVIDENCE_DIR;
    const migrateDir = path.join(tmpRoot, "legacy-migrate");
    fs.mkdirSync(migrateDir, { recursive: true });
    process.env.CLOUD_GARDEN_DATA_DIR = migrateDir;

    const legacyDbPath = resolveDbPath();
    const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as {
      DatabaseSync: new (p: string) => {
        exec: (sql: string) => void;
        close: () => void;
      };
    };
    const raw = new DatabaseSync(legacyDbPath);
    raw.exec(`
      CREATE TABLE profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        garden_mode TEXT NOT NULL DEFAULT 'mixed',
        streak_days INTEGER NOT NULL DEFAULT 3,
        last_study_date TEXT,
        freezes_remaining INTEGER NOT NULL DEFAULT 1,
        last_freeze_week TEXT,
        golden_pity_misses INTEGER NOT NULL DEFAULT 0,
        pending_overflow_xp INTEGER NOT NULL DEFAULT 0,
        pending_seed_choices_json TEXT,
        gemini_api_key TEXT,
        total_xp INTEGER NOT NULL DEFAULT 496,
        total_minutes INTEGER NOT NULL DEFAULT 266,
        golden_fruits_earned INTEGER NOT NULL DEFAULT 0,
        gacha_orbs INTEGER NOT NULL DEFAULT 2,
        study_orb_milestones INTEGER NOT NULL DEFAULT 0,
        gacha_pity_sr INTEGER NOT NULL DEFAULT 0,
        gacha_pity_ssr INTEGER NOT NULL DEFAULT 0,
        tutorial_completed INTEGER NOT NULL DEFAULT 1,
        active_biome_id TEXT NOT NULL DEFAULT 'cloud-meadow',
        graphics_quality TEXT NOT NULL DEFAULT 'auto',
        active_companion_id TEXT,
        updated_at TEXT NOT NULL
      );
      INSERT INTO profile (id, streak_days, total_xp, total_minutes, updated_at)
      VALUES (1, 3, 496, 266, '2026-12-08T00:00:00.000Z');
    `);
    raw.close();

    const migratedDb = getDb();
    expect(getSchemaVersion(migratedDb)).toBe(CURRENT_SCHEMA_VERSION);

    const row = migratedDb
      .prepare("SELECT total_xp, total_minutes, xp_allocation_mode FROM profile WHERE id = 1")
      .get() as { total_xp: number; total_minutes: number; xp_allocation_mode: string };
    expect(row.total_xp).toBe(496);
    expect(row.total_minutes).toBe(266);
    expect(row.xp_allocation_mode).toBe("focus");

    const backups = fs
      .readdirSync(migrateDir)
      .filter((name) => name.startsWith("cloud-garden.db.bak-v0-"));
    expect(backups.length).toBeGreaterThanOrEqual(1);
    migratedDb.close();
  });
});
