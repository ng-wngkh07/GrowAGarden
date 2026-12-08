import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, it, expect } from "vitest";
import { resolveDbPath, resolveEvidenceRoot, resolveStagingRoot } from "@/lib/app-paths";
import { getDb } from "@/lib/db";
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
});
