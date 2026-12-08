import { NextResponse } from "next/server";
import { getDb, SessionRow } from "@/lib/db";
import { discardFileIfExists } from "@/lib/evidence-storage";
import { buildAppState } from "@/lib/app-state";

export const runtime = "nodejs";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const session = db
      .prepare("SELECT * FROM sessions WHERE id = ?")
      .get(id) as unknown as SessionRow | undefined;

    if (!session || (session.status !== "active" && session.status !== "paused")) {
      return NextResponse.json(
        { error: "Không tìm thấy buổi học để hủy." },
        { status: 404 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as { stagedFileIds?: string[] };
    const stagedIds = Array.isArray(body.stagedFileIds) ? body.stagedFileIds : [];

    for (const sid of stagedIds) {
      const row = db
        .prepare("SELECT temp_path FROM staged_files WHERE id = ?")
        .get(sid) as { temp_path: string } | undefined;
      if (row) {
        discardFileIfExists(row.temp_path);
        db.prepare("DELETE FROM staged_files WHERE id = ?").run(sid);
      }
    }

    db.prepare(
      "UPDATE sessions SET status = 'discarded', ended_at = ? WHERE id = ?"
    ).run(new Date().toISOString(), id);

    return NextResponse.json({ state: buildAppState() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể hủy buổi học.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
