"use client";

import { WeeklyExchange } from "./WeeklyExchange";
import { sessionCsv } from "@/lib/studyExchange";
import { useEffect, useRef } from "react";
import { X, BookOpen, Sparkles, Flame, Clock } from "lucide-react";
import type { AppState } from "@/lib/types";

interface SessionHistoryDialogProps {
  open: boolean;
  state: AppState;
  onClose: () => void;
}

export function SessionHistoryDialog({ open, state, onClose }: SessionHistoryDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const totalHours = Math.round((state.profile.totalMinutes / 60) * 10) / 10;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="history-dialog-title"
      onCancel={() => onClose()}
      className="w-[min(680px,calc(100vw-2rem))]"
    >
      <div className="flex items-center justify-between border-b border-[#D4E0D8] bg-[#F3F6F3] px-6 py-4">
        <h2
          id="history-dialog-title"
          className="font-serif-botanical flex items-center gap-2 text-xl font-semibold text-[#15251D]"
        >
          <BookOpen className="h-5 w-5 text-[#1E6B45]" aria-hidden="true" />
          Nhật ký học tập &amp; Thành tựu
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng nhật ký"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D4E0D8] bg-white text-[#475D51] hover:text-[#15251D]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-5 p-6">
        {open && <WeeklyExchange />}
        {state.recentSessions.length > 0 && (
          <div className="text-sm text-[#475D51]">
            <a className="font-semibold text-[#1E6B45] underline" download="cloud-garden.csv"
              href={"data:text/csv;charset=utf-8," + encodeURIComponent(sessionCsv(state.recentSessions))}>
              Xuất {state.recentSessions.length} phiên gần nhất cho DataFlow
            </a>
            <p>CSV gồm thời điểm bắt đầu, số phút, XP, số môn và số minh chứng.</p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-[#F3F6F3] p-3.5">
            <div className="flex items-center gap-1 text-xs text-[#475D51]">
              <Clock className="h-3.5 w-3.5 text-[#1E6B45]" aria-hidden="true" />
              Tổng giờ học
            </div>
            <div className="mt-1 text-lg font-bold text-[#15251D]">{totalHours} giờ</div>
          </div>
          <div className="rounded-2xl bg-[#F3F6F3] p-3.5">
            <div className="text-xs text-[#475D51]">Tổng XP</div>
            <div className="mt-1 text-lg font-bold text-[#1E6B45]">{state.profile.totalXp} XP</div>
          </div>
          <div className="rounded-2xl bg-[#F3F6F3] p-3.5">
            <div className="flex items-center gap-1 text-xs text-[#475D51]">
              <Flame className="h-3.5 w-3.5 text-[#B87D0B]" aria-hidden="true" />
              Chuỗi hiện tại
            </div>
            <div className="mt-1 text-lg font-bold text-[#15251D]">
              {state.profile.streakDays} ngày
            </div>
          </div>
          <div className="rounded-2xl bg-[#FEF5DF] p-3.5">
            <div className="flex items-center gap-1 text-xs text-[#9A6506]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Trái Vàng
            </div>
            <div className="mt-1 text-lg font-bold text-[#9A6506]">
              {state.profile.goldenFruitsEarned} lần
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-[#15251D]">Các buổi học gần đây</h3>
          {state.recentSessions.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-dashed border-[#D4E0D8] p-6 text-center text-sm text-[#475D51]">
              Chưa có buổi học nào hoàn tất. Nhấn &ldquo;Bắt đầu học &amp; trồng&rdquo; ở màn hình
              chính để bắt đầu!
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#E7EFE9]">
              {state.recentSessions.map((session) => (
                <li
                  key={session.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <div className="font-semibold text-[#15251D]">
                      {session.subjects.join(", ")}
                    </div>
                    <div className="text-xs text-[#475D51]">
                      {session.endedAt ? new Date(session.endedAt).toLocaleString("vi-VN") : ""} ·{" "}
                      {session.effectiveMinutes} phút · {session.evidenceCount} tài liệu
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {session.goldenTriggered && (
                      <span className="rounded-full bg-[#FEF5DF] px-2.5 py-0.5 text-xs font-semibold text-[#9A6506]">
                        Trái Vàng x2
                      </span>
                    )}
                    <span className="font-mono-timer rounded-xl bg-[#E7EFE9] px-3 py-1 text-xs font-semibold text-[#1E6B45]">
                      +{session.totalXp} XP
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </dialog>
  );
}
