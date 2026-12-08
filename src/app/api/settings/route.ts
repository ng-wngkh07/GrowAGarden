import { NextResponse } from "next/server";
import { getDb, getProfile } from "@/lib/db";
import { GardenMode, pickSeedPackChoices } from "@/lib/plants";
import { buildAppState } from "@/lib/app-state";

export const runtime = "nodejs";

export async function PATCH(req: Request) {
  try {
    const body = (await req.json()) as {
      gardenMode?: GardenMode;
      geminiApiKey?: string | null;
    };

    const db = getDb();
    const profile = getProfile(db);
    const nowIso = new Date().toISOString();

    let nextMode: GardenMode = profile.garden_mode;
    let nextChoicesJson = profile.pending_seed_choices_json;

    if (body.gardenMode) {
      if (!["trees", "flowers", "mixed"].includes(body.gardenMode)) {
        return NextResponse.json({ error: "Chế độ khu vườn không hợp lệ." }, { status: 400 });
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

    let nextApiKey = profile.gemini_api_key;
    if (body.geminiApiKey !== undefined) {
      nextApiKey = body.geminiApiKey ? body.geminiApiKey.trim() : null;
    }

    db.prepare(
      `UPDATE profile
       SET garden_mode = ?,
           pending_seed_choices_json = ?,
           gemini_api_key = ?,
           updated_at = ?
       WHERE id = 1`
    ).run(nextMode, nextChoicesJson, nextApiKey, nowIso);

    return NextResponse.json({ state: buildAppState() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể lưu cài đặt.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
