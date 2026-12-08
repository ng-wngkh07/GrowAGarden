"use client";

import { useEffect, useRef, useState } from "react";
import { Trees, Flower2, Sparkles, BookOpen, Calendar, Clock, X, ExternalLink } from "lucide-react";
import type { GardenMode } from "@/lib/plants";
import type { AppState, MaturePlant } from "@/lib/types";
import { PlantArtwork } from "./PlantArtwork";

interface ForestGardenViewProps {
  state: AppState;
  onModeChange: (mode: GardenMode) => Promise<void>;
}

export function ForestGardenView({ state, onModeChange }: ForestGardenViewProps) {
  const [filterKind, setFilterKind] = useState<"all" | "tree" | "flower">("all");
  const [selectedPlant, setSelectedPlant] = useState<MaturePlant | null>(null);
  const [savingMode, setSavingMode] = useState(false);
  const journalDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = journalDialogRef.current;
    if (!dialog) return;
    if (selectedPlant && !dialog.open) {
      dialog.showModal();
    } else if (!selectedPlant && dialog.open) {
      dialog.close();
    }
  }, [selectedPlant]);

  const handleModeClick = async (mode: GardenMode) => {
    setSavingMode(true);
    try {
      await onModeChange(mode);
    } finally {
      setSavingMode(false);
    }
  };

  const filtered = state.maturePlants.filter((p) => {
    if (filterKind === "all") return true;
    return p.species.kind === filterKind;
  });

  const treeCount = state.maturePlants.filter((p) => p.species.kind === "tree").length;
  const flowerCount = state.maturePlants.filter((p) => p.species.kind === "flower").length;

  return (
    <div className="space-y-6">
      {/* Garden Mode Selector Banner */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-[#D4E0D8] bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-serif-botanical text-2xl font-semibold text-[#15251D]">
            Khu rừng &amp; Vườn hoa tri thức
          </h2>
          <p className="mt-1 text-sm text-[#475D51]">
            Đã trưởng thành: <strong>{treeCount} cây</strong> và <strong>{flowerCount} hoa</strong>.
            Chọn định hướng khu vườn khi mở gói hạt giống mới:
          </p>
        </div>

        <div
          role="group"
          aria-label="Chế độ hạt giống khu vườn"
          className="inline-flex flex-wrap gap-2 rounded-2xl bg-[#F3F6F3] p-1.5"
        >
          {(
            [
              { id: "trees", label: "Chỉ trồng Cây", Icon: Trees },
              { id: "flowers", label: "Chỉ trồng Hoa", Icon: Flower2 },
              { id: "mixed", label: "Cả Cây & Hoa", Icon: Sparkles },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = state.profile.gardenMode === id;
            return (
              <button
                key={id}
                type="button"
                disabled={savingMode}
                aria-pressed={active}
                onClick={() => handleModeClick(id)}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-[#1E6B45] text-white shadow-2xs"
                    : "text-[#475D51] hover:bg-white hover:text-[#15251D]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: "all", label: `Tất cả (${state.maturePlants.length})` },
            { id: "tree", label: `Cây (${treeCount})` },
            { id: "flower", label: `Hoa (${flowerCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterKind(tab.id)}
            className={`min-h-[40px] rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
              filterKind === tab.id
                ? "border-[#1E6B45] bg-[#E7EFE9] text-[#1E6B45]"
                : "border-[#D4E0D8] bg-white text-[#475D51] hover:text-[#15251D]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Forest Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#D4E0D8] bg-white p-10 text-center">
          <p className="font-serif-botanical text-lg font-semibold text-[#15251D]">
            Khu rừng đang chờ mầm xanh đầu tiên
          </p>
          <p className="mt-1.5 text-sm text-[#475D51]">
            Khi cây hoặc hoa đang trồng đạt cấp tối đa (Cấp 5), nó sẽ xuất hiện tại đây kèm toàn bộ
            bằng chứng ghi chép bạn đã học.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((plant) => (
            <button
              key={plant.id}
              type="button"
              onClick={() => setSelectedPlant(plant)}
              className="flex flex-col items-center rounded-3xl border border-[#D4E0D8] bg-white p-5 text-left transition hover:border-[#1E6B45] hover:shadow-sm"
            >
              <div className="flex w-full items-center justify-between text-xs text-[#475D51]">
                <span className="rounded-full bg-[#E7EFE9] px-2.5 py-0.5 font-medium text-[#1E6B45]">
                  {plant.species.kind === "flower" ? "Hoa trưởng thành" : "Cây trưởng thành"}
                </span>
                <span>{Math.round((plant.totalMinutes / 60) * 10) / 10} giờ học</span>
              </div>

              <div className="my-2">
                <PlantArtwork
                  species={plant.species}
                  level={5}
                  size={150}
                  goldenAura={plant.goldenCount > 0}
                />
              </div>

              <div className="w-full">
                <h3 className="font-serif-botanical text-lg font-semibold text-[#15251D]">
                  {plant.species.name}
                </h3>
                <p className="mt-1 text-xs text-[#475D51]">
                  {plant.evidenceCount} tài liệu · {plant.subjects.length} môn học
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Mature Plant Journal Dialog */}
      <dialog
        ref={journalDialogRef}
        aria-labelledby="plant-journal-title"
        onCancel={() => setSelectedPlant(null)}
        className="w-[min(640px,calc(100vw-2rem))]"
      >
        {selectedPlant && (
          <div>
            <div className="flex items-start justify-between gap-4 border-b border-[#D4E0D8] bg-[#F3F6F3] px-6 py-5">
              <div>
                <h3
                  id="plant-journal-title"
                  className="font-serif-botanical text-xl font-semibold text-[#15251D]"
                >
                  Nhật ký sinh trưởng — {selectedPlant.species.name}
                </h3>
                <p className="text-xs italic text-[#475D51]">{selectedPlant.species.latinName}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlant(null)}
                aria-label="Đóng nhật ký cây"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D4E0D8] bg-white text-[#475D51]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-5 p-6">
              <div className="flex flex-col items-center gap-4 rounded-2xl bg-[#F3F6F3] p-4 sm:flex-row">
                <PlantArtwork
                  species={selectedPlant.species}
                  level={5}
                  size={120}
                  goldenAura={selectedPlant.goldenCount > 0}
                />
                <div className="space-y-1.5 text-sm">
                  <div className="flex items-center gap-2 text-[#15251D]">
                    <Calendar className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
                    <span>
                      Trồng ngày:{" "}
                      {new Date(selectedPlant.plantedAt).toLocaleDateString("vi-VN")} → Đạt tối đa:{" "}
                      {selectedPlant.maturedAt
                        ? new Date(selectedPlant.maturedAt).toLocaleDateString("vi-VN")
                        : "—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[#15251D]">
                    <Clock className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
                    <span>
                      Tổng thời gian nuôi cây: {selectedPlant.totalMinutes} phút · Trái Vàng:{" "}
                      {selectedPlant.goldenCount} lần
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedPlant.subjects.map((subj) => (
                      <span
                        key={subj}
                        className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-[#1E6B45]"
                      >
                        {subj}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-[#15251D]">
                  <BookOpen className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
                  Bằng chứng kiến thức đã nuôi lớn cây này ({selectedPlant.evidenceFiles.length})
                </h4>
                {selectedPlant.evidenceFiles.length === 0 ? (
                  <p className="mt-2 text-xs text-[#475D51]">
                    Cây trưởng thành từ phần XP dư chuyển tiếp.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {selectedPlant.evidenceFiles.map((ev) => (
                      <li
                        key={ev.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#D4E0D8] px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[#15251D]">
                            {ev.stored_name}
                          </div>
                          <div className="text-[#475D51]">
                            Môn: {ev.normalized_subject} · {ev.char_count} ký tự
                          </div>
                        </div>
                        <a
                          href={`/api/evidence/file?id=${encodeURIComponent(ev.id)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-[#E7EFE9] px-3 py-1 font-semibold text-[#1E6B45]"
                        >
                          Xem
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
