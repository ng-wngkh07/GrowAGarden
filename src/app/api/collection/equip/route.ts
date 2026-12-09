import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb, type CollectionItemRow } from "@/lib/db";
import { getCatalogItemById } from "@/lib/catalog";
import { buildAppState } from "@/lib/app-state";
import { SECURITY_HEADERS } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { itemId?: string };
    const itemId = body.itemId?.trim();
    if (!itemId) {
      return NextResponse.json({ error: "Thiếu mã vật phẩm." }, { status: 400, headers: SECURITY_HEADERS });
    }

    const db = getDb();
    const row = db
      .prepare("SELECT * FROM collection_items WHERE item_id = ?")
      .get(itemId) as unknown as CollectionItemRow | undefined;

    if (!row) {
      return NextResponse.json(
        { error: "Vật phẩm này chưa được mở khóa trong Gacha." },
        { status: 403, headers: SECURITY_HEADERS }
      );
    }

    const nowIso = new Date().toISOString();
    const catItem = getCatalogItemById(itemId);

    if (row.category === "biome") {
      db.prepare("UPDATE profile SET active_biome_id = ?, updated_at = ? WHERE id = 1").run(
        itemId,
        nowIso
      );
    } else {
      db.prepare("UPDATE profile SET active_companion_id = ?, updated_at = ? WHERE id = 1").run(
        itemId,
        nowIso
      );

      // Keep active plant slot aligned when equipping a tree/flower
      if ((row.category === "tree" || row.category === "flower") && catItem.plantSpecies) {
        const activePlant = db
          .prepare("SELECT id FROM plants WHERE status = 'active' LIMIT 1")
          .get() as { id: string } | undefined;
        if (activePlant) {
          db.prepare(
            "UPDATE plants SET species_id = ?, xp = ?, xp_required = ?, level = ? WHERE id = ?"
          ).run(itemId, row.xp, row.xp_required, row.level, activePlant.id);
        } else {
          db.prepare(
            `INSERT INTO plants (id, species_id, status, xp, xp_required, level, planted_at)
             VALUES (?, ?, 'active', ?, ?, ?, ?)`
          ).run(crypto.randomUUID(), itemId, row.xp, row.xp_required, row.level, nowIso);
        }
      }
    }

    return NextResponse.json({ ok: true, state: buildAppState() }, { headers: SECURITY_HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể trang bị vật phẩm.";
    return NextResponse.json({ error: message }, { status: 500, headers: SECURITY_HEADERS });
  }
}
