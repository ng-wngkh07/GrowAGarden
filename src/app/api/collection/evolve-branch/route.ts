import { NextResponse } from "next/server";
import { getDb, type CollectionItemRow } from "@/lib/db";
import type { CharizardBranch } from "@/lib/catalog";
import { buildAppState } from "@/lib/app-state";
import { SECURITY_HEADERS } from "@/lib/security";

export const runtime = "nodejs";

const VALID_BRANCHES = new Set<CharizardBranch>(["mega-x", "mega-y", "gigantamax"]);

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { itemId?: string; branch?: CharizardBranch };
    const itemId = body.itemId?.trim() || "charizard";
    const branch = body.branch;

    if (!branch || !VALID_BRANCHES.has(branch)) {
      return NextResponse.json(
        { error: "Nhánh tiến hóa không hợp lệ (chỉ hỗ trợ mega-x, mega-y, gigantamax)." },
        { status: 400, headers: SECURITY_HEADERS }
      );
    }

    const db = getDb();
    const row = db
      .prepare("SELECT * FROM collection_items WHERE item_id = ?")
      .get(itemId) as unknown as CollectionItemRow | undefined;

    if (!row) {
      return NextResponse.json(
        { error: "Nhân vật này chưa được mở khóa." },
        { status: 403, headers: SECURITY_HEADERS }
      );
    }

    if (row.level < 5 && row.xp < row.xp_required) {
      return NextResponse.json(
        { error: "Cần đạt cấp 5 mới có thể chọn nhánh tiến hóa tối thượng." },
        { status: 400, headers: SECURITY_HEADERS }
      );
    }

    db.prepare(
      "UPDATE collection_items SET evolution_branch = ?, last_leveled_at = ? WHERE item_id = ?"
    ).run(branch, new Date().toISOString(), itemId);

    return NextResponse.json({ ok: true, state: buildAppState() }, { headers: SECURITY_HEADERS });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể cập nhật nhánh tiến hóa.";
    return NextResponse.json({ error: message }, { status: 500, headers: SECURITY_HEADERS });
  }
}
