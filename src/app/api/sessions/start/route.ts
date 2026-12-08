import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb, PlantRow } from "@/lib/db";
import { buildAppState } from "@/lib/app-state";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const db = getDb();
    const body = (await req.json().catch(() => ({}))) as { startedAt?: string };

    const existing = db
      .prepare("SELECT id FROM sessions WHERE status IN ('active', 'paused') LIMIT 1")
      .get();
    if (existing) {
      return NextResponse.json(
        { error: "Bạn đang có một buổi học chưa kết thúc." },
        { status: 409 }
      );
    }

    const activePlant = db
      .prepare("SELECT id FROM plants WHERE status = 'active' LIMIT 1")
      .get() as unknown as PlantRow | undefined;

    const now = new Date();
    let startDate = now;
    if (body.startedAt) {
      const parsed = new Date(body.startedAt);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json(
          { error: "Thời gian bắt đầu không hợp lệ." },
          { status: 400 }
        );
      }
      if (parsed.getTime() > now.getTime() + 60_000) {
        return NextResponse.json(
          { error: "Thời gian bắt đầu không được ở tương lai." },
          { status: 400 }
        );
      }
      if (now.getTime() - parsed.getTime() > 10 * 3600 * 1000) {
        return NextResponse.json(
          { error: "Thời gian bắt đầu tối đa cách hiện tại 10 giờ." },
          { status: 400 }
        );
      }
      startDate = parsed;
    }

    const sessionId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO sessions (id, status, started_at, plant_id, created_at)
       VALUES (?, 'active', ?, ?, ?)`
    ).run(sessionId, startDate.toISOString(), activePlant?.id ?? null, now.toISOString());

    return NextResponse.json({
      sessionId,
      state: buildAppState(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể bắt đầu buổi học.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
