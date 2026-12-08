import fs from "node:fs";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getEvidenceRoot, resolveSafeSubpath } from "@/lib/evidence-storage";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Thiếu id tài liệu." }, { status: 400 });
    }

    const db = getDb();
    const row = db
      .prepare(
        "SELECT relative_path, mime_type, stored_name FROM evidence_files WHERE id = ?"
      )
      .get(id) as
      | { relative_path: string; mime_type: string; stored_name: string }
      | undefined;

    if (!row) {
      return NextResponse.json({ error: "Không tìm thấy tài liệu." }, { status: 404 });
    }

    const evidenceRoot = getEvidenceRoot();
    const targetPath = resolveSafeSubpath(evidenceRoot, row.relative_path);

    if (!fs.existsSync(targetPath)) {
      return NextResponse.json(
        { error: "File không còn tồn tại trong thư mục evidence." },
        { status: 404 }
      );
    }

    const buffer = fs.readFileSync(targetPath);
    const contentType = row.mime_type.startsWith("text/")
      ? `${row.mime_type}; charset=utf-8`
      : row.mime_type;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(row.stored_name)}`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi đọc tài liệu.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
