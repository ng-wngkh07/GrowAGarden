"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X, Lock, Sparkles, CheckCircle2, Flame, Star } from "lucide-react";
import type { CatalogCategory, CatalogItem, CharizardBranch } from "@/lib/catalog";
import type { AppState, FinisherEvent, SerializedCollectionItem } from "@/lib/types";
import { Preview3DStage } from "./Preview3DStage";

interface CollectionDialogProps {
  open: boolean;
  state: AppState;
  onClose: () => void;
  onUpdated: () => Promise<void>;
  onTriggerFinisher: (event: FinisherEvent) => void;
}

const TABS: Array<{ id: CatalogCategory; label: string }> = [
  { id: "character", label: "Nhân vật Anime" },
  { id: "tree", label: "Cây 3D" },
  { id: "flower", label: "Hoa 3D" },
  { id: "biome", label: "Cảnh quan 3D" },
];

export function CollectionDialog({
  open,
  state,
  onClose,
  onUpdated,
  onTriggerFinisher,
}: CollectionDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<CatalogCategory>("character");
  const [selectedId, setSelectedId] = useState<string>("goku");
  const [previewLevel, setPreviewLevel] = useState<number>(1);
  const [busy, setBusy] = useState(false);

  const unlockedMap = useMemo(() => {
    const m = new Map<string, SerializedCollectionItem>();
    for (const c of state.collection) {
      m.set(c.itemId, c);
    }
    return m;
  }, [state.collection]);

  const tabItems = useMemo(
    () => state.fullCatalog.filter((item) => item.category === tab),
    [state.fullCatalog, tab]
  );

  useEffect(() => {
    if (!tabItems.some((i) => i.id === selectedId) && tabItems[0]) {
      setSelectedId(tabItems[0].id);
    }
  }, [tabItems, selectedId]);

  useEffect(() => {
    const entry = unlockedMap.get(selectedId);
    setPreviewLevel(entry?.level ?? 1);
  }, [selectedId, unlockedMap]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const selectedCatalog: CatalogItem | undefined =
    tabItems.find((i) => i.id === selectedId) ?? tabItems[0];
  const selectedUnlocked = selectedCatalog ? unlockedMap.get(selectedCatalog.id) : undefined;
  const isEquipped =
    selectedCatalog &&
    ((selectedCatalog.category === "biome" &&
      state.profile.activeBiomeId === selectedCatalog.id) ||
      (selectedCatalog.category !== "biome" &&
        state.profile.activeCompanionId === selectedCatalog.id));

  const handleEquip = async (itemId: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/collection/equip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId }),
      });
      if (res.ok) await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  const handleCharizardBranch = async (branch: CharizardBranch) => {
    setBusy(true);
    try {
      const res = await fetch("/api/collection/evolve-branch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: "charizard", branch }),
      });
      if (res.ok) await onUpdated();
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="collection-dialog-title"
      onCancel={() => onClose()}
      className="w-[min(1040px,calc(100vw-2rem))]"
    >
      <div className="flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4E0D8] bg-[#F3F6F3] px-6 py-4">
          <div>
            <h2 id="collection-dialog-title" className="font-serif-botanical text-xl font-semibold text-[#15251D]">
              Bộ Sưu Tập 3D ({state.collection.length} / {state.fullCatalog.length} đã mở khóa)
            </h2>
            <p className="text-xs text-[#475D51]">
              Vật phẩm chưa mở khóa hiển thị dưới dạng bóng đen 3D tư thế sẵn sàng kèm biểu tượng khóa.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bộ sưu tập"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D4E0D8] bg-white text-[#475D51]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-[#D4E0D8] bg-white px-6 py-3">
          {TABS.map((t) => {
            const totalInTab = state.fullCatalog.filter((i) => i.category === t.id).length;
            const unlockedInTab = state.collection.filter((c) => c.category === t.id).length;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`min-h-[40px] rounded-xl px-4 text-xs font-bold transition ${
                  active
                    ? "bg-[#1E6B45] text-white"
                    : "border border-[#D4E0D8] bg-[#F8FAF8] text-[#15251D] hover:bg-[#EAF2EC]"
                }`}
              >
                {t.label} ({unlockedInTab}/{totalInTab})
              </button>
            );
          })}
        </div>

        <div className="grid max-h-[72dvh] grid-cols-1 gap-6 overflow-y-auto p-6 lg:grid-cols-12">
          {/* Roster Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-7">
            {tabItems.map((item) => {
              const entry = unlockedMap.get(item.id);
              const locked = !entry;
              const selected = selectedCatalog?.id === item.id;
              const activeInGarden =
                (item.category === "biome" && state.profile.activeBiomeId === item.id) ||
                (item.category !== "biome" && state.profile.activeCompanionId === item.id);

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`relative flex flex-col items-center rounded-2xl border p-3 text-left transition ${
                    selected
                      ? "border-[#1E6B45] bg-[#EAF2EC] ring-2 ring-[#1E6B45]/25"
                      : "border-[#D4E0D8] bg-white hover:bg-[#F8FAF8]"
                  }`}
                >
                  <div className="relative flex w-full justify-center">
                    <Preview3DStage
                      itemId={item.id}
                      level={entry?.level ?? 1}
                      silhouette={locked}
                      evolutionBranch={entry?.evolutionBranch}
                      size={128}
                    />
                    {locked && (
                      <span
                        title="Chưa mở khóa"
                        className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white shadow"
                      >
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    )}
                    {!locked && (
                      <span className="absolute top-2 left-2 rounded-full bg-[#15251D]/80 px-2 py-0.5 text-[10px] font-bold text-white">
                        Lv.{entry.level}
                      </span>
                    )}
                    {activeInGarden && (
                      <span className="absolute right-2 bottom-2 rounded-full bg-[#1E6B45] px-2 py-0.5 text-[10px] font-bold text-white">
                        Đang dùng
                      </span>
                    )}
                  </div>

                  <div className="mt-2 w-full">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-bold text-[#15251D]">
                        {item.name}
                      </span>
                      <span className="shrink-0 rounded bg-[#F3F6F3] px-1.5 py-0.5 text-[10px] font-bold text-[#475D51]">
                        {item.rarity}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[#475D51]">
                      {locked ? "Mở khóa qua Gacha" : `${entry.stars}★ · ${entry.stageName}`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Inspector Panel */}
          {selectedCatalog && (
            <aside className="flex flex-col gap-4 rounded-3xl border border-[#D4E0D8] bg-[#F8FAF8] p-5 lg:col-span-5">
              <div className="flex flex-col items-center">
                <Preview3DStage
                  itemId={selectedCatalog.id}
                  level={previewLevel}
                  silhouette={!selectedUnlocked}
                  evolutionBranch={selectedUnlocked?.evolutionBranch}
                  interactive
                  size={220}
                />
                <div className="mt-3 flex items-center gap-2">
                  <span className="rounded-full bg-[#E7EFE9] px-2.5 py-0.5 text-[11px] font-bold text-[#1E6B45]">
                    {selectedCatalog.rarity}
                  </span>
                  <span className="text-xs font-medium text-[#475D51]">
                    {selectedCatalog.seriesOrOrigin}
                  </span>
                </div>
                <h3 className="mt-1 font-serif-botanical text-xl font-bold text-[#15251D]">
                  {selectedCatalog.name}
                </h3>
                <p className="mt-1 text-center text-xs text-[#475D51]">
                  {selectedCatalog.description}
                </p>
              </div>

              {selectedUnlocked && selectedCatalog.stages.length > 1 && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#15251D]">
                    <span>Xem trước 5 dạng tiến hóa 3D</span>
                    <span className="inline-flex items-center gap-1 text-[#B45309]">
                      <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      {selectedUnlocked.stars} sao
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {selectedCatalog.stages.map((st) => (
                      <button
                        key={st.level}
                        type="button"
                        onClick={() => setPreviewLevel(st.level)}
                        className={`min-h-[34px] rounded-xl text-xs font-bold ${
                          previewLevel === st.level
                            ? "bg-[#1E6B45] text-white"
                            : "border border-[#D4E0D8] bg-white text-[#15251D]"
                        }`}
                      >
                        Cấp {st.level}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 rounded-xl bg-white p-2.5 text-xs text-[#475D51]">
                    <strong className="text-[#15251D]">
                      {selectedCatalog.stages[previewLevel - 1]?.name}:
                    </strong>{" "}
                    {selectedCatalog.stages[previewLevel - 1]?.description}
                  </p>
                </div>
              )}

              {selectedUnlocked &&
                selectedCatalog.hasLevel5Branch &&
                selectedUnlocked.level >= 5 &&
                selectedCatalog.level5Branches && (
                  <div className="rounded-2xl border border-[#F59E0B] bg-[#FEF5DF] p-3">
                    <div className="text-xs font-bold text-[#92400E]">
                      Chọn nhánh tiến hóa Cấp 5 (Charizard):
                    </div>
                    <div className="mt-2 grid grid-cols-1 gap-1.5">
                      {selectedCatalog.level5Branches.map((br) => {
                        const activeBr = selectedUnlocked.evolutionBranch === br.id;
                        return (
                          <button
                            key={br.id}
                            type="button"
                            disabled={busy}
                            onClick={() => handleCharizardBranch(br.id)}
                            className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold ${
                              activeBr
                                ? "bg-[#EA580C] text-white"
                                : "border border-[#FCD34D] bg-white text-[#78350F]"
                            }`}
                          >
                            <span>{br.name}</span>
                            <span className="opacity-80">{br.subtitle}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              {selectedCatalog.finisherName && (
                <div className="rounded-2xl border border-[#D4E0D8] bg-white p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-[#15251D]">
                    <Flame className="h-4 w-4 text-[#EA580C]" aria-hidden="true" />
                    Chiêu thức trả thưởng 3D: {selectedCatalog.finisherName}
                  </div>
                  <p className="mt-1 text-[#475D51]">{selectedCatalog.finisherDescription}</p>
                </div>
              )}

              <div className="mt-auto flex flex-wrap gap-2">
                {!selectedUnlocked ? (
                  <div className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#94A3B8] bg-white py-3 text-xs font-semibold text-[#475D51]">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    Hãy quay Gacha để mở khóa vật phẩm 3D này
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={busy || Boolean(isEquipped)}
                      onClick={() => handleEquip(selectedCatalog.id)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#1E6B45] px-4 text-xs font-bold text-white disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {isEquipped ? "Đang trang bị" : "Trang bị vào vườn"}
                    </button>

                    {selectedCatalog.category !== "biome" && selectedUnlocked.level >= 5 && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!isEquipped) {
                            await handleEquip(selectedCatalog.id);
                          }
                          onClose();
                          onTriggerFinisher({
                            itemId: selectedCatalog.id,
                            category: selectedCatalog.category,
                            name: selectedCatalog.name,
                            finisherName:
                              selectedCatalog.finisherName || "Chiêu thức đặc trưng 3D",
                            evolutionBranch: selectedUnlocked.evolutionBranch,
                          });
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#EA580C] px-4 text-xs font-bold text-white hover:brightness-105"
                      >
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        Xem chiêu thức 3D
                      </button>
                    )}
                  </>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>
    </dialog>
  );
}
