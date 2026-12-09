import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb, getProfile, PlantRow } from "@/lib/db";
import { getSpeciesById, pickSeedPackChoices, PlantSpecies } from "@/lib/plants";
import { applyXpToPlant } from "@/lib/xp-engine";
import { buildAppState } from "@/lib/app-state";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { speciesId?: string };
    if (!body.speciesId) {
      return NextResponse.json({ error: "Thiếu mã giống cây/hoa." }, { status: 400 });
    }

    const db = getDb();
    const profile = getProfile(db);

    const active = db
      .prepare("SELECT id FROM plants WHERE status = 'active' LIMIT 1")
      .get();
    if (active) {
      return NextResponse.json(
        { error: "Hiện đã có một cây/hoa đang nuôi trồng." },
        { status: 409 }
      );
    }

    let allowedIds = new Set<string>();
    if (profile.pending_seed_choices_json) {
      try {
        const parsed = JSON.parse(profile.pending_seed_choices_json) as PlantSpecies[];
        allowedIds = new Set(parsed.map((p) => p.id));
      } catch {
        allowedIds = new Set();
      }
    }

    const species = getSpeciesById(body.speciesId);
    if (allowedIds.size > 0 && !allowedIds.has(species.id)) {
      return NextResponse.json(
        { error: "Giống cây này không nằm trong gói hạt giống hiện tại." },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const overflow = Math.max(0, profile.pending_overflow_xp);
    const applied = applyXpToPlant(species.id, 0, overflow);
    const newId = crypto.randomUUID();

    if (applied.reachedMax) {
      db.prepare(
        `INSERT INTO plants (id, species_id, status, xp, xp_required, level, planted_at, matured_at)
         VALUES (?, ?, 'mature', ?, ?, 5, ?, ?)`
      ).run(newId, species.id, applied.newXp, species.xpRequired, nowIso, nowIso);

      const ownedSpecies = (
        db.prepare("SELECT DISTINCT species_id FROM plants WHERE status = 'mature'").all() as Array<{
          species_id: string;
        }>
      ).map((r) => r.species_id);
      const nextChoices = pickSeedPackChoices(
        profile.garden_mode,
        ownedSpecies,
        profile.golden_fruits_earned > 0
      );

      db.prepare(
        `UPDATE profile
         SET pending_overflow_xp = ?,
             pending_seed_choices_json = ?,
             updated_at = ?
         WHERE id = 1`
      ).run(applied.overflowXp, JSON.stringify(nextChoices), nowIso);
    } else {
      db.prepare(
        `INSERT INTO plants (id, species_id, status, xp, xp_required, level, planted_at)
         VALUES (?, ?, 'active', ?, ?, ?, ?)`
      ).run(newId, species.id, applied.newXp, species.xpRequired, applied.level, nowIso);

      db.prepare(
        `UPDATE profile
         SET pending_overflow_xp = 0,
             pending_seed_choices_json = NULL,
             active_companion_id = ?,
             updated_at = ?
         WHERE id = 1`
      ).run(species.id, nowIso);
    }

    const existsInCollection = db
      .prepare("SELECT id FROM collection_items WHERE item_id = ?")
      .get(species.id);
    if (!existsInCollection) {
      db.prepare(
        `INSERT INTO collection_items (id, item_id, category, stars, xp, xp_required, level, unlocked_at)
         VALUES (?, ?, ?, 1, ?, ?, ?, ?)`
      ).run(
        crypto.randomUUID(),
        species.id,
        species.kind === "flower" ? "flower" : "tree",
        applied.newXp,
        species.xpRequired,
        applied.level,
        nowIso
      );
    }

    const createdRow = db
      .prepare("SELECT * FROM plants WHERE id = ?")
      .get(newId) as unknown as PlantRow;

    return NextResponse.json({
      ok: true,
      plantedId: createdRow.id,
      state: buildAppState(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể gieo hạt giống mới.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
