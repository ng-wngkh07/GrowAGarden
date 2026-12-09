"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles, CheckCircle2, FolderCheck, Sprout, X, Orbit } from "lucide-react";
import type { PlantSpecies } from "@/lib/plants";
import type { FinisherEvent, SessionCompleteResponse } from "@/lib/types";
import { Preview3DStage } from "./Preview3DStage";

interface RewardAndSeedDialogProps {
  open: boolean;
  completionResult: SessionCompleteResponse | null;
  pendingSeedChoices: PlantSpecies[];
  pendingOverflowXp: number;
  onClose: () => void;
  onSeedPlanted: () => Promise<void>;
  onOpenGacha: () => void;
  onPlayFinisher: (event: FinisherEvent) => void;
}

export function RewardAndSeedDialog({
  open,
  completionResult,
  pendingSeedChoices,
  pendingOverflowXp,
  onClose,
  onSeedPlanted,
  onOpenGacha,
  onPlayFinisher,
}: RewardAndSeedDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [plantingId, setPlantingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handlePlantSeed = async (speciesId: string) => {
    setPlantingId(speciesId);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/garden/plant-seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ speciesId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Không thể gieo hạt giống.");
        return;
      }
      await onSeedPlanted();
      onClose();
    } catch {
      setErrorMsg("Lỗi kết nối khi gieo hạt giống.");
    } finally {
      setPlantingId(null);
    }
  };

  const rewards = completionResult?.rewards;
  const mustPickSeed = pendingSeedChoices.length > 0;
  const orbsEarned = completionResult?.orbsEarned ?? 0;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="reward-dialog-title"
      onCancel={() => onClose()}
      className="w-[min(740px,calc(100vw-2rem))]"
    >
      <div className="flex flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-[#D4E0D8] bg-[#F3F6F3] px-6 py-5">
          <div>
            <h2
              id="reward-dialog-title"
              className="font-serif-botanical text-xl font-semibold text-[#15251D]"
            >
              {completionResult
                ? "Tổng kết buổi học & Bằng chứng đã lưu"
                : "Chọn hạt giống mới cho khu vườn"}
            </h2>
            {rewards && (
              <p className="mt-1 text-sm text-[#475D51]">
                Thời gian thực học: {rewards.effectiveMinutes} phút · Tổng nhận{" "}
                <strong className="text-[#1E6B45]">+{rewards.totalXp} XP</strong>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại tổng kết"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4E0D8] bg-white text-[#475D51]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[75dvh] space-y-5 overflow-y-auto p-6">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]"
            >
              {errorMsg}
            </div>
          )}

          {completionResult && rewards && (
            <>
              {orbsEarned > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#38BDF8] bg-gradient-to-r from-[#E0F2FE] to-[#EDE9FE] p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0284C7] text-white">
                      <Orbit className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="font-bold text-[#0C4A6E]">
                        Nhận +{orbsEarned} Quả Cầu Tri Thức Gacha!
                      </div>
                      <p className="text-xs text-[#0369A1]">
                        {completionResult.orbsFromLevelMax > 0 && "Đạt cấp 5 tối đa (+1 cầu) "}
                        {completionResult.orbsFromStudyHours > 0 &&
                          `Mốc tích lũy 5 giờ học (+${completionResult.orbsFromStudyHours} cầu)`}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {completionResult.finisherEvent && (
                      <button
                        type="button"
                        onClick={() => {
                          const ev = completionResult.finisherEvent!;
                          onClose();
                          onPlayFinisher(ev);
                        }}
                        className="min-h-[38px] rounded-xl bg-[#EA580C] px-3.5 text-xs font-bold text-white"
                      >
                        Xem chiêu thức 3D
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenGacha();
                      }}
                      className="min-h-[38px] rounded-xl bg-[#0284C7] px-3.5 text-xs font-bold text-white"
                    >
                      Quay Gacha ngay
                    </button>
                  </div>
                </div>
              )}

              {rewards.goldenTriggered && (
                <div className="flex items-center gap-3 rounded-2xl border border-[#F5B731] bg-[#FEF5DF] p-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F5B731] text-white">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="font-semibold text-[#7A4F04]">
                      Chúc mừng! Bạn nhận được Trái Vàng (x2 XP)!
                    </div>
                    <p className="text-xs text-[#9A6506]">
                      Với tỉ lệ {Math.round(rewards.goldenChance * 100)}%, toàn bộ XP nền và thưởng
                      môn học của buổi này đã được nhân đôi.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl bg-[#F3F6F3] p-3.5">
                  <div className="text-xs text-[#475D51]">XP theo giờ</div>
                  <div className="mt-1 text-lg font-bold text-[#15251D]">+{rewards.baseXp}</div>
                </div>
                <div className="rounded-2xl bg-[#F3F6F3] p-3.5">
                  <div className="text-xs text-[#475D51]">Nhiệm vụ môn</div>
                  <div className="mt-1 text-lg font-bold text-[#15251D]">
                    +{rewards.subjectBonusXp}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#F3F6F3] p-3.5">
                  <div className="text-xs text-[#475D51]">Chuỗi ({rewards.streakDays} ngày)</div>
                  <div className="mt-1 text-lg font-bold text-[#15251D]">
                    +{rewards.streakBonusXp}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#E7EFE9] p-3.5">
                  <div className="text-xs text-[#1E6B45]">Tổng cộng</div>
                  <div className="mt-1 text-lg font-bold text-[#1E6B45]">+{rewards.totalXp} XP</div>
                </div>
              </div>

              {completionResult.xpAllocations && completionResult.xpAllocations.length > 0 && (
                <div className="rounded-2xl border border-[#D4E0D8] bg-[#F8FAF8] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-[#15251D]">
                      Phân bổ XP cho mô hình 3D
                    </h3>
                    <span className="rounded-full bg-[#E7EFE9] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E6B45]">
                      {completionResult.xpAllocationMode === "split"
                        ? `Chia đều (${completionResult.xpAllocations.length} mô hình)`
                        : "Dồn 100% vào 1 mô hình"}
                    </span>
                  </div>
                  <ul className="mt-2.5 space-y-1.5">
                    {completionResult.xpAllocations.map((alloc) => (
                      <li
                        key={alloc.itemId}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#D4E0D8] bg-white px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 font-semibold text-[#15251D]">
                          <span>{alloc.name}</span>
                          <span className="rounded bg-[#F3F6F3] px-1.5 py-0.5 text-[11px] text-[#475D51]">
                            {alloc.newLevel > alloc.prevLevel
                              ? `Lv.${alloc.prevLevel} → Lv.${alloc.newLevel}`
                              : `Lv.${alloc.newLevel}/5`}
                          </span>
                          {alloc.reachedMax && (
                            <span className="rounded bg-[#FEF5DF] px-1.5 py-0.5 text-[11px] font-bold text-[#9A6506]">
                              MAX Lv.5
                            </span>
                          )}
                        </div>
                        <span className="font-bold text-[#1E6B45]">+{alloc.xpAdded} XP</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#15251D]">
                  <FolderCheck className="h-4 w-4 text-[#1E6B45]" aria-hidden="true" />
                  Bằng chứng đã lưu cục bộ trên máy này
                </h3>
                <ul className="mt-2 space-y-1.5">
                  {completionResult.savedFiles.map((f) => (
                    <li
                      key={f.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#D4E0D8] px-3.5 py-2 text-xs"
                    >
                      <span className="truncate font-mono text-[#15251D]">
                        evidence/{f.relativePath}
                      </span>
                      <span className="shrink-0 rounded bg-[#E7EFE9] px-2 py-0.5 font-medium text-[#1E6B45]">
                        {f.folderCreated ? "Tạo thư mục mới" : "Đã thêm vào thư mục"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {mustPickSeed && (
            <div className="space-y-3 rounded-2xl border border-[#B7DFC7] bg-[#E7EFE9]/55 p-5">
              <div className="flex items-center gap-2">
                <Sprout className="h-5 w-5 text-[#1E6B45]" aria-hidden="true" />
                <h3 className="font-serif-botanical text-lg font-semibold text-[#15251D]">
                  Cây đã đạt cấp tối đa — Chọn 1 hạt giống 3D tiếp theo
                </h3>
              </div>
              {pendingOverflowXp > 0 && (
                <p className="text-xs font-medium text-[#1E6B45]">
                  +{pendingOverflowXp} XP dư sẽ được tự động bón cho hạt giống bạn chọn!
                </p>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {pendingSeedChoices.map((species) => (
                  <button
                    key={species.id}
                    type="button"
                    disabled={plantingId !== null}
                    onClick={() => handlePlantSeed(species.id)}
                    className="flex flex-col items-center rounded-2xl border border-[#D4E0D8] bg-white p-4 text-center transition hover:border-[#1E6B45] hover:shadow-sm"
                  >
                    <Preview3DStage itemId={species.id} level={5} size={115} />
                    <div className="mt-2 font-serif-botanical text-base font-semibold text-[#15251D]">
                      {species.name}
                    </div>
                    <div className="mt-0.5 text-xs text-[#475D51]">
                      {species.kind === "flower" ? "Hoa 3D" : "Cây 3D"} · {species.xpRequired} XP
                    </div>
                    <span className="mt-3 inline-flex min-h-[36px] items-center rounded-xl bg-[#1E6B45] px-3 py-1.5 text-xs font-semibold text-white">
                      {plantingId === species.id ? "Đang gieo..." : "Trồng giống này"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {!mustPickSeed && (
          <div className="flex justify-end border-t border-[#D4E0D8] bg-[#F3F6F3] px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1E6B45] px-5 py-2 text-sm font-semibold text-white hover:bg-[#165335]"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Hoàn tất
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
