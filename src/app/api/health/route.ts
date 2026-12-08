import { NextResponse } from "next/server";
import { getDbPath } from "@/lib/db";
import { getEvidenceRoot } from "@/lib/evidence-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: "cloud-garden",
    project_root: process.cwd(),
    port: Number(process.env.CLOUD_GARDEN_PORT || process.env.PORT || 4319),
    db_path: getDbPath(),
    evidence_dir: getEvidenceRoot(),
    pid: process.pid,
  });
}
