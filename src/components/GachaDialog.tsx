"use client";

import { useEffect, useRef, useState } from "react";
import { X, Sparkles, Orbit, Check, Clock, History } from "lucide-react";
import type { AppState, SerializedCollectionItem } from "@/lib/types";
import type { CatalogItem, GachaRarity } from "@/lib/catalog";
import { Preview3DStage } from "./Preview3DStage";

interface GachaDialogProps {
  open: boolean;
  state: AppState;
  onClose: () => void;
  onUpdated: () => Promise<void>;
}

interface PullResultPayload {
  item: CatalogItem;
  rarity: GachaRarity;
  isNew: boolean;
  isDuplicate: boolean;
  duplicateBonusXp: number;
  collectionEntry: SerializedCollectionItem;
}

const RARITY_BADGE: Record<GachaRarity, string> = {
  R: "bg-[#E2E8F0] text-[#334155]",
  SR: "bg-[#EDE9FE] text-[#6D28D9] border border-[#C4B5FD]",
  SSR: "bg-gradient-to-r from-[#F59E0B] to-[#EF4444] text-white",
};

export function GachaDialog({ open, state, onClose, onUpdated }: GachaDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [summoning, setSummoning] = useState(false);
  const [pullResult, setPullResult] = useState<PullResultPayload | null>(null);
  const [equipping, setEquipping] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setErrorMsg(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handlePull = async () => {
    setSummoning(true);
    setErrorMsg(null);
    setPullResult(null);
    try {
      const [res] = await Promise.all([
        fetch("/api/gacha/pull", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isTutorial: false }),
        }),
        new Promise((r) => setTimeout(r, 950)),
      ]);
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Không thể quay Gacha.");
        return;
      }
      setPullResult(data.pull);
      await onUpdated();
    } catch {
      setErrorMsg("Lỗi kết nối khi quay Gacha.");
    } finally {
      setSummoning(false);
    }
  };

  const handleEquip = async (itemId: string) => {
    setEquipping(true);
    try {
      const res = await fetch("/api/collection/equip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId }),
      });
      if (res.ok) {
        await onUpdated();
      }
    } finally {
      setEquipping(false);
    }
  };

  const minutesDoneInCycle = 300 - state.profile.minutesToNextOrb;
  const hourPct = Math.min(100, Math.round((minutesDoneInCycle / 300) * 100));

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="gacha-dialog-title"
      onCancel={() => onClose()}
      className="w-[min(780px,calc(100vw-2rem))]"
    >
      <div className="flex flex-col">
        <div className="flex items-center justify-between border-b border-[#D4E0D8] bg-[#F3F6F3] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1E6B45] text-white">
              <Orbit className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="gacha-dialog-title" className="font-serif-botanical text-xl font-semibold text-[#15251D]">
                Triệu Hồi Gacha 3D
              </h2>
              <p className="text-xs text-[#475D51]">
                Dùng Quả Cầu mở khóa Nhân vật Anime, Cây, Hoa &amp; Cảnh quan 3D mới
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Gacha"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D4E0D8] bg-white text-[#475D51]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12">
          {/* Left: Summon Altar */}
          <div className="flex flex-col items-center justify-between rounded-3xl border border-[#D4E0D8] bg-gradient-to-b from-[#13241C] to-[#1B3529] p-6 text-center text-white md:col-span-7">
            <div className="flex w-full items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-bold">
                <Sparkles className="h-3.5 w-3.5 text-[#FACC15]" aria-hidden="true" />
                Quả Cầu hiện có: {state.profile.gachaOrbs}
              </span>
              <span className="text-white/75">
                Pity SSR: {state.profile.gachaPitySsr}/20 · SR: {state.profile.gachaPitySr}/5
              </span>
            </div>

            <div className="my-5 flex min-h-[240px] w-full flex-col items-center justify-center">
              {summoning ? (
                <div className="flex flex-col items-center gap-4">
                  <div className="h-28 w-28 animate-pulse rounded-full bg-gradient-to-tr from-[#38BDF8] via-[#A855F7] to-[#FACC15] p-1 shadow-[0_0_50px_rgba(56,189,248,0.6)]">
                    <div className="h-full w-full animate-spin rounded-full border-4 border-white/60 border-t-transparent" />
                  </div>
                  <p className="text-sm font-semibold text-white/90">
                    Đang mở khóa thực thể 3D...
                  </p>
                </div>
              ) : pullResult ? (
                <div className="flex flex-col items-center gap-3">
                  <Preview3DStage
                    itemId={pullResult.item.id}
                    level={pullResult.collectionEntry.level}
                    evolutionBranch={pullResult.collectionEntry.evolutionBranch}
                    interactive
                    size={215}
                  />
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${RARITY_BADGE[pullResult.rarity]}`}>
                      {pullResult.rarity}
                    </span>
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">
                      {pullResult.isNew
                        ? "MỞ KHÓA MỚI!"
                        : `TRÙNG LẶP (+1★ & +${pullResult.duplicateBonusXp} XP)`}
                    </span>
                  </div>
                  <h3 className="font-serif-botanical text-xl font-bold">{pullResult.item.name}</h3>
                  <p className="max-w-xs text-xs text-white/75">{pullResult.item.description}</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <div className="flex h-32 w-32 items-center justify-center rounded-full border border-white/25 bg-radial from-[#38BDF8]/30 via-[#1E6B45]/40 to-transparent shadow-[0_0_40px_rgba(56,189,248,0.28)]">
                    <Orbit className="h-14 w-14 text-[#7DD3FC]" aria-hidden="true" />
                  </div>
                  <p className="max-w-xs text-xs text-white/80">
                    Nhấn Quay để sử dụng 1 Quả Cầu Tri Thức. Tỷ lệ: SSR 10% (bảo hiểm 20 lần), SR
                    30% (bảo hiểm 5 lần), R 60%.
                  </p>
                </div>
              )}
            </div>

            {errorMsg && (
              <p className="mb-3 w-full rounded-xl bg-red-500/20 px-3 py-2 text-xs text-red-100">
                {errorMsg}
              </p>
            )}

            <div className="flex w-full flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={summoning || state.profile.gachaOrbs < 1}
                onClick={handlePull}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-5 text-sm font-bold text-white shadow-lg transition hover:brightness-105 disabled:opacity-45"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {summoning ? "Đang triệu hồi..." : "Quay Gacha (1 Quả Cầu)"}
              </button>

              {pullResult && (
                <button
                  type="button"
                  disabled={equipping}
                  onClick={() => handleEquip(pullResult.item.id)}
                  className="inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-[#1E6B45] px-4 text-xs font-bold text-white hover:bg-[#165335]"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Trang bị ngay
                </button>
              )}
            </div>
          </div>

          {/* Right: 5-Hour Bonus Orb Progress & History */}
          <div className="flex flex-col gap-4 md:col-span-5">
            <div className="rounded-2xl border border-[#D4E0D8] bg-[#F8FAF8] p-4">
              <div className="flex items-center justify-between text-xs font-bold text-[#15251D]">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
                  Thưởng Quả Cầu mỗi 5 giờ học
                </span>
                <span className="text-[#1E6B45]">{minutesDoneInCycle} / 300 phút</span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#D4E0D8]">
                <div
                  className="h-full rounded-full bg-[#1E6B45] transition-all"
                  style={{ width: `${hourPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-[#475D51]">
                Còn <strong>{state.profile.minutesToNextOrb} phút</strong> học nữa để nhận +1 Quả Cầu
                bổ sung (bên cạnh quả cầu khi đạt Cấp 5).
              </p>
            </div>

            <div className="flex-1 rounded-2xl border border-[#D4E0D8] bg-white p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#15251D]">
                <History className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
                Lịch sử triệu hồi gần đây
              </h3>
              {state.gachaHistory.length === 0 ? (
                <p className="mt-4 text-center text-xs text-[#475D51]">
                  Chưa có lượt quay Gacha nào.
                </p>
              ) : (
                <ul className="mt-3 max-h-60 space-y-1.5 overflow-y-auto pr-1">
                  {state.gachaHistory.map((h) => (
                    <li
                      key={h.id}
                      className="flex items-center justify-between rounded-xl bg-[#F8FAF8] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#15251D]">{h.itemName}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${RARITY_BADGE[h.rarity]}`}>
                        {h.rarity} {h.isDuplicate ? "★" : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
