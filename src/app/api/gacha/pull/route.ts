import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb, getProfile, serializeCollectionItem, type CollectionItemRow } from "@/lib/db";
import { rollGacha } from "@/lib/gacha-engine";
import { buildAppState } from "@/lib/app-state";
import { SECURITY_HEADERS } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    let body: { isTutorial?: boolean } = {};
    try {
      body = (await req.json()) as { isTutorial?: boolean };
    } catch {
      body = {};
    }

    const db = getDb();
    const profile = getProfile(db);
    const isTutorialPull = Boolean(body.isTutorial) && !profile.tutorial_completed;

    if (!isTutorialPull && profile.gacha_orbs < 1) {
      return NextResponse.json(
        { error: "Bạn chưa có Quả Cầu Tri Thức nào. Hãy học đủ cấp hoặc tích lũy đủ 5 giờ học để nhận cầu!" },
        { status: 400, headers: SECURITY_HEADERS }
      );
    }

    const ownedRows = db
      .prepare("SELECT item_id FROM collection_items")
      .all() as Array<{ item_id: string }>;
    const ownedIds = ownedRows.map((r) => r.item_id);

    const outcome = rollGacha({
      isTutorial: isTutorialPull,
      ownedIds,
      pitySr: profile.gacha_pity_sr,
      pitySsr: profile.gacha_pity_ssr,
    });

    const nowIso = new Date().toISOString();
    let unlockedOrUpdatedId = outcome.item.id;

    db.exec("BEGIN IMMEDIATE");
    try {
      const existing = db
        .prepare("SELECT * FROM collection_items WHERE item_id = ?")
        .get(outcome.item.id) as unknown as CollectionItemRow | undefined;

      if (existing) {
        const nextXp = Math.min(existing.xp_required, existing.xp + outcome.duplicateBonusXp);
        const nextStars = Math.min(6, existing.stars + 1);
        db.prepare(
          `UPDATE collection_items
           SET stars = ?, xp = ?, last_leveled_at = ?
           WHERE item_id = ?`
        ).run(nextStars, nextXp, nowIso, outcome.item.id);
      } else {
        db.prepare(
          `INSERT INTO collection_items (id, item_id, category, stars, xp, xp_required, level, unlocked_at)
           VALUES (?, ?, ?, 1, 0, ?, 1, ?)`
        ).run(
          crypto.randomUUID(),
          outcome.item.id,
          outcome.item.category,
          outcome.item.xpRequired,
          nowIso
        );
      }

      db.prepare(
        `INSERT INTO gacha_history (id, item_id, category, rarity, is_duplicate, is_tutorial, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        crypto.randomUUID(),
        outcome.item.id,
        outcome.item.category,
        outcome.rarity,
        outcome.isDuplicate ? 1 : 0,
        isTutorialPull ? 1 : 0,
        nowIso
      );

      const nextOrbs = isTutorialPull ? profile.gacha_orbs : Math.max(0, profile.gacha_orbs - 1);
      const nextTutorialDone = isTutorialPull ? 1 : profile.tutorial_completed;
      const nextActiveCompanion =
        isTutorialPull || !profile.active_companion_id
          ? outcome.item.category !== "biome"
            ? outcome.item.id
            : profile.active_companion_id
          : profile.active_companion_id;
      const nextActiveBiome =
        outcome.item.category === "biome" && outcome.isNew
          ? outcome.item.id
          : profile.active_biome_id;

      db.prepare(
        `UPDATE profile
         SET gacha_orbs = ?,
             gacha_pity_sr = ?,
             gacha_pity_ssr = ?,
             tutorial_completed = ?,
             active_companion_id = ?,
             active_biome_id = ?,
             updated_at = ?
         WHERE id = 1`
      ).run(
        nextOrbs,
        outcome.nextPitySr,
        outcome.nextPitySsr,
        nextTutorialDone,
        nextActiveCompanion,
        nextActiveBiome,
        nowIso
      );

      db.exec("COMMIT");
    } catch (innerErr) {
      db.exec("ROLLBACK");
      throw innerErr;
    }

    const updatedRow = db
      .prepare("SELECT * FROM collection_items WHERE item_id = ?")
      .get(unlockedOrUpdatedId) as unknown as CollectionItemRow;

    return NextResponse.json(
      {
        ok: true,
        pull: {
          item: outcome.item,
          rarity: outcome.rarity,
          isNew: outcome.isNew,
          isDuplicate: outcome.isDuplicate,
          duplicateBonusXp: outcome.duplicateBonusXp,
          isTutorial: isTutorialPull,
          collectionEntry: serializeCollectionItem(updatedRow),
        },
        state: buildAppState(),
      },
      { headers: SECURITY_HEADERS }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể thực hiện lượt gacha.";
    return NextResponse.json({ error: message }, { status: 500, headers: SECURITY_HEADERS });
  }
}
