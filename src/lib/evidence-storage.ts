import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { resolveEvidenceRoot, resolveStagingRoot } from "./app-paths";

const FORBIDDEN_FS_CHARS = /[\/\\:*?"<>|\x00-\x1F]/g;
const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

export function getEvidenceRoot(): string {
  return resolveEvidenceRoot();
}

export function getStagingRoot(): string {
  return resolveStagingRoot();
}

export function ensureDirectory(dirPath: string): void {
  fs.mkdirSync(dirPath, { recursive: true });
}

export function normalizeSubjectFolder(rawSubject: string): string {
  let cleaned = rawSubject
    .trim()
    .toLowerCase()
    .replace(FORBIDDEN_FS_CHARS, " ")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .trim();

  if (!cleaned || cleaned === "." || cleaned === "..") {
    throw new Error("Tên môn học không hợp lệ. Vui lòng nhập tên môn có chữ hoặc số.");
  }
  if (WINDOWS_RESERVED_NAME.test(cleaned)) {
    cleaned = `${cleaned}_folder`;
  }
  return cleaned;
}

export function sanitizeTopicForFilename(rawTopic: string): string {
  let cleaned = rawTopic
    .trim()
    .replace(FORBIDDEN_FS_CHARS, " ")
    .replace(/\s+/g, " ")
    .replace(/[.\s]+$/g, "")
    .trim()
    .slice(0, 100)
    .replace(/[.\s]+$/g, "")
    .trim();

  if (!cleaned) {
    throw new Error("Chủ đề / bài học không được để trống.");
  }
  if (WINDOWS_RESERVED_NAME.test(cleaned)) {
    cleaned = `${cleaned}_note`;
  }
  return cleaned;
}

export function formatVietnamDate(date: Date = new Date()): string {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = String(date.getFullYear());
  return `${dd}-${mm}-${yyyy}`;
}

export function resolveSafeSubpath(rootDir: string, ...segments: string[]): string {
  const resolvedRoot = path.resolve(rootDir);
  if (
    segments.some(
      (s) =>
        path.isAbsolute(s) ||
        /^[a-zA-Z]:/.test(s) ||
        s.startsWith("\\") ||
        s.startsWith("/")
    )
  ) {
    throw new Error("Đường dẫn lưu trữ không hợp lệ.");
  }
  const normalizedSegments = segments.flatMap((segment) =>
    segment.split(/[\\/]+/).filter(Boolean)
  );
  const candidate = path.resolve(resolvedRoot, ...normalizedSegments);
  const rel = path.relative(resolvedRoot, candidate);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error("Đường dẫn lưu trữ không hợp lệ.");
  }
  return candidate;
}

export function resolveUniqueEvidencePath(
  rawSubject: string,
  rawTopic: string,
  originalFilename: string,
  date: Date = new Date()
): {
  evidenceRoot: string;
  normalizedSubject: string;
  sanitizedTopic: string;
  subjectDir: string;
  folderCreated: boolean;
  storedName: string;
  absolutePath: string;
  relativePath: string;
} {
  const evidenceRoot = getEvidenceRoot();
  ensureDirectory(evidenceRoot);

  const normalizedSubject = normalizeSubjectFolder(rawSubject);
  const sanitizedTopic = sanitizeTopicForFilename(rawTopic);
  const subjectDir = resolveSafeSubpath(evidenceRoot, normalizedSubject);

  const folderCreated = !fs.existsSync(subjectDir);
  if (folderCreated) {
    fs.mkdirSync(subjectDir, { recursive: true });
  }

  const ext = path.extname(originalFilename).toLowerCase() || ".bin";
  const datePart = formatVietnamDate(date);
  const baseName = `${datePart} - ${sanitizedTopic}`;

  let suffix = 0;
  let storedName = `${baseName}${ext}`;
  let absolutePath = resolveSafeSubpath(subjectDir, storedName);

  while (fs.existsSync(absolutePath)) {
    suffix += 1;
    storedName = `${baseName}_${suffix}${ext}`;
    absolutePath = resolveSafeSubpath(subjectDir, storedName);
  }

  const relativePath = path.relative(evidenceRoot, absolutePath).split(path.sep).join("/");
  return {
    evidenceRoot,
    normalizedSubject,
    sanitizedTopic,
    subjectDir,
    folderCreated,
    storedName,
    absolutePath,
    relativePath,
  };
}

export function stageValidatedBuffer(buffer: Buffer, originalName: string): {
  stagedId: string;
  tempPath: string;
} {
  const stagingRoot = getStagingRoot();
  ensureDirectory(stagingRoot);

  const stagedId = crypto.randomUUID();
  const ext = path.extname(originalName).toLowerCase() || ".bin";
  const tempPath = resolveSafeSubpath(stagingRoot, `${stagedId}${ext}`);
  fs.writeFileSync(tempPath, buffer);
  return { stagedId, tempPath };
}

export function commitStagedFileToEvidence(
  tempPath: string,
  rawSubject: string,
  rawTopic: string,
  originalName: string,
  date: Date = new Date()
) {
  if (!fs.existsSync(tempPath)) {
    throw new Error(`Không tìm thấy file tạm cho "${originalName}". Vui lòng tải lại file.`);
  }

  const resolved = resolveUniqueEvidencePath(rawSubject, rawTopic, originalName, date);
  try {
    fs.renameSync(tempPath, resolved.absolutePath);
  } catch {
    fs.copyFileSync(tempPath, resolved.absolutePath);
    fs.unlinkSync(tempPath);
  }
  return resolved;
}

export function discardFileIfExists(filePath: string): void {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Best-effort cleanup
  }
}
