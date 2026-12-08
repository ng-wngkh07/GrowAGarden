import { NextResponse } from "next/server";
import { buildAppState } from "@/lib/app-state";

export const runtime = "nodejs";

export async function GET() {
  try {
    return NextResponse.json(buildAppState());
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi tải trạng thái ứng dụng.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
