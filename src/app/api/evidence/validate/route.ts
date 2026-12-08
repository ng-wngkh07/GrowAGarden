import { NextResponse } from "next/server";
import { getDb, getProfile } from "@/lib/db";
import { inferMimeType, validateEvidenceFile } from "@/lib/evidence-validator";
import { stageValidatedBuffer } from "@/lib/evidence-storage";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { valid: false, error: "Không tìm thấy file được tải lên." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const db = getDb();
    const profile = getProfile(db);

    const validation = await validateEvidenceFile({
      buffer,
      originalName: file.name,
      geminiApiKey: profile.gemini_api_key,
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
        { status: 422 }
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

    return NextResponse.json({
      valid: true,
      stagedId,
      originalName: file.name,
      fileSize: buffer.length,
      method: validation.method,
      charCount: validation.charCount,
      confidence: validation.confidence,
      previewText: validation.previewText,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi kiểm tra file tải lên.";
    return NextResponse.json({ valid: false, error: message }, { status: 500 });
  }
}
