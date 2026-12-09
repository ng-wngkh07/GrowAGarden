import { NextResponse } from "next/server";
import { getDb, getProfile, type GraphicsQuality } from "@/lib/db";
import { GardenMode, pickSeedPackChoices } from "@/lib/plants";
import { buildAppState } from "@/lib/app-state";
import { SECURITY_HEADERS } from "@/lib/security";

export const runtime = "nodejs";

const VALID_QUALITY = new Set<GraphicsQuality>(["auto", "low", "medium", "high", "ultra"]);

export async function PATCH(req: Request) {
  try {
    const body = (await req.json()) as {
      gardenMode?: GardenMode;
      graphicsQuality?: GraphicsQuality;
    };

    const db = getDb();
    const profile = getProfile(db);
    const nowIso = new Date().toISOString();

    let nextMode: GardenMode = profile.garden_mode;
    let nextChoicesJson = profile.pending_seed_choices_json;

    if (body.gardenMode) {
      if (!["trees", "flowers", "mixed"].includes(body.gardenMode)) {
        return NextResponse.json(
          { error: "Chế độ khu vườn không hợp lệ." },
          { status: 400, headers: SECURITY_HEADERS }
        );
      }
      nextMode = body.gardenMode;
      if (profile.pending_seed_choices_json) {
        const ownedSpecies = (
          db.prepare("SELECT DISTINCT species_id FROM plants WHERE status = 'mature'").all() as Array<{
            species_id: string;
          }>
        ).map((r) => r.species_id);
        nextChoicesJson = JSON.stringify(
          pickSeedPackChoices(nextMode, ownedSpecies, profile.golden_fruits_earned > 0)
        );
      }
    }

    let nextQuality: GraphicsQuality = profile.graphics_quality || "auto";
    if (body.graphicsQuality) {
      if (!VALID_QUALITY.has(body.graphicsQuality)) {
        return NextResponse.json(
          { error: "Chất lượng đồ họa 3D không hợp lệ." },
          { status: 400, headers: SECURITY_HEADERS }
        );
      }
      nextQuality = body.graphicsQuality;
    }

    db.prepare(
      `UPDATE profile
       SET garden_mode = ?,
           pending_seed_choices_json = ?,
           graphics_quality = ?,
           updated_at = ?
       WHERE id = 1`
    ).run(nextMode, nextChoicesJson, nextQuality, nowIso);

    return NextResponse.json({ state: buildAppState() }, { headers: SECURITY_HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể lưu cài đặt.";
    return NextResponse.json({ error: message }, { status: 500, headers: SECURITY_HEADERS });
  }
}
