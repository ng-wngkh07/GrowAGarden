import { NextResponse } from "next/server";
import { getDb, SessionRow } from "@/lib/db";
import { buildAppState } from "@/lib/app-state";

export const runtime = "nodejs";

export async function POST(
  _req: Request,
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
        { error: "Không tìm thấy buổi học đang chạy." },
        { status: 404 }
      );
    }

    const now = Date.now();
    if (session.status === "active") {
      db.prepare("UPDATE sessions SET status = 'paused', paused_at = ? WHERE id = ?").run(
        new Date(now).toISOString(),
        id
      );
    } else {
      const pausedStart = session.paused_at ? new Date(session.paused_at).getTime() : now;
      const addedPausedMs = Math.max(0, now - pausedStart);
      db.prepare(
        "UPDATE sessions SET status = 'active', paused_at = NULL, paused_ms = ? WHERE id = ?"
      ).run(session.paused_ms + addedPausedMs, id);
    }

    return NextResponse.json({ state: buildAppState() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể tạm dừng/tiếp tục.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
