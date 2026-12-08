import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { discardFileIfExists } from "@/lib/evidence-storage";

export const runtime = "nodejs";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const row = db
      .prepare("SELECT temp_path FROM staged_files WHERE id = ?")
      .get(id) as { temp_path: string } | undefined;

    if (row) {
      discardFileIfExists(row.temp_path);
      db.prepare("DELETE FROM staged_files WHERE id = ?").run(id);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể xóa file tạm.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
