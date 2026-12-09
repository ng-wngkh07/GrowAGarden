import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { buildAppState } from "@/lib/app-state";
import { SECURITY_HEADERS } from "@/lib/security";

export const runtime = "nodejs";

export async function POST() {
  try {
    const db = getDb();
    db.prepare("UPDATE profile SET tutorial_completed = 1, updated_at = ? WHERE id = 1").run(
      new Date().toISOString()
    );
    return NextResponse.json({ ok: true, state: buildAppState() }, { headers: SECURITY_HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể lưu trạng thái hướng dẫn.";
    return NextResponse.json({ error: message }, { status: 500, headers: SECURITY_HEADERS });
  }
}
