import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  inferMimeType,
  MAX_EVIDENCE_BYTES,
  validateEvidenceFile,
} from "@/lib/evidence-validator";
import { stageValidatedBuffer } from "@/lib/evidence-storage";
import {
  SECURITY_HEADERS,
  SlidingWindowRateLimiter,
  extractClientKey,
} from "@/lib/security";

export const runtime = "nodejs";

const uploadRateLimiter = new SlidingWindowRateLimiter({
  perMinute: 30,
  perDay: 300,
});

export async function POST(req: Request) {
  try {
    const clientKey = extractClientKey(req.headers);
    const rl = uploadRateLimiter.check(clientKey);
    if (!rl.allowed) {
      return NextResponse.json(
        { valid: false, error: "Bạn gửi quá nhiều yêu cầu. Vui lòng chờ ít giây." },
        {
          status: 429,
          headers: { ...SECURITY_HEADERS, "Retry-After": String(rl.retryAfterSec) },
        }
      );
    }

    const contentLength = Number(req.headers.get("content-length") || "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_EVIDENCE_BYTES + 1024 * 1024) {
      return NextResponse.json(
        { valid: false, error: "Dung lượng tải lên vượt quá giới hạn cho phép." },
        { status: 413, headers: SECURITY_HEADERS }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { valid: false, error: "Không tìm thấy file được tải lên." },
        { status: 400, headers: SECURITY_HEADERS }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const db = getDb();

    const validation = await validateEvidenceFile({
      buffer,
      originalName: file.name,
    });

    if (!validation.valid) {
      return NextResponse.json(
        {
          valid: false,
          originalName: file.name,
          method: validation.method,
          charCount: validation.charCount,
          confidence: validation.confidence,
          error: validation.error,
        },
        { status: 422, headers: SECURITY_HEADERS }
      );
    }

    const { stagedId, tempPath } = stageValidatedBuffer(buffer, file.name);
    const mimeType = file.type || inferMimeType(file.name);

    db.prepare(
      `INSERT INTO staged_files
       (id, original_name, mime_type, file_size, temp_path, validation_method, char_count, preview_text, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      stagedId,
      file.name,
      mimeType,
      buffer.length,
      tempPath,
      validation.method,
      validation.charCount,
      validation.previewText,
      new Date().toISOString()
    );

    return NextResponse.json(
      {
        valid: true,
        stagedId,
        originalName: file.name,
        fileSize: buffer.length,
        method: validation.method,
        charCount: validation.charCount,
        confidence: validation.confidence,
        previewText: validation.previewText,
      },
      { headers: SECURITY_HEADERS }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi kiểm tra file tải lên.";
    return NextResponse.json(
      { valid: false, error: message },
      { status: 500, headers: SECURITY_HEADERS }
    );
  }
}
