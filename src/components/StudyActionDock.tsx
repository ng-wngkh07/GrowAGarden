"use client";

import { LessonHint } from "./LessonHint";
import { useEffect, useState } from "react";
import {
  Play,
  Pause,
  SquareCheck,
  Trash2,
  Sparkles,
  Clock,
  AlertTriangle,
  Sprout,
} from "lucide-react";
import type { AppState } from "@/lib/types";

interface StudyActionDockProps {
  state: AppState;
  onRefresh: () => Promise<void>;
  onOpenSubmitDialog: () => void;
  onOpenSeedPicker: () => void;
}

function getCurrentLocalTimeInput(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, "0")).join(":");
}

export function StudyActionDock({
  state,
  onRefresh,
  onOpenSubmitDialog,
  onOpenSeedPicker,
}: StudyActionDockProps) {
  const [startMode, setStartMode] = useState<"now" | "custom">("now");
  const [customTime, setCustomTime] = useState<string>(getCurrentLocalTimeInput);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const activeSession = state.activeSession;
  const pendingSeeds = state.profile.pendingSeedChoices.length > 0 && !state.activePlant;

  useEffect(() => {
    if (!activeSession) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeSession]);

  let elapsedMs = 0;
  if (activeSession) {
    const startMs = new Date(activeSession.startedAt).getTime();
    const effectiveNow =
      activeSession.status === "paused" && activeSession.pausedAt
        ? new Date(activeSession.pausedAt).getTime()
        : nowMs;
    elapsedMs = Math.max(0, effectiveNow - startMs - activeSession.pausedMs);
  }

  const elapsedMinutes = Math.floor(elapsedMs / 60_000);
  const projectedBaseXp =
    elapsedMinutes >= 15 ? Math.round((Math.min(elapsedMinutes, 600) / 60) * 100) : 0;

  let goldenChancePct = 0;
  if (elapsedMinutes >= 180) {
    const extraHrs = Math.floor((Math.min(elapsedMinutes, 600) - 180) / 60);
    const base = Math.min(80, 20 + 10 * extraHrs);
    const pity = state.profile.goldenPityMisses >= 2 ? 15 : 0;
    goldenChancePct = Math.min(95, base + pity);
  }

  const handleStart = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      let startedAt: string | undefined;
      if (startMode === "custom") {
        const [hh, mm] = customTime.split(":").map(Number);
        const dt = new Date();
        dt.setHours(hh, mm, 0, 0);
        startedAt = dt.toISOString();
      }
      const res = await fetch("/api/sessions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startedAt }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Không thể bắt đầu phiên học.");
        return;
      }
      setNowMs(Date.now());
      await onRefresh();
    } catch {
      setErrorMsg("Lỗi kết nối máy chủ cục bộ.");
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePause = async () => {
    if (!activeSession) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/sessions/${activeSession.id}/pause`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Không thể cập nhật đồng hồ.");
        return;
      }
      setNowMs(Date.now());
      await onRefresh();
    } catch {
      setErrorMsg("Lỗi kết nối máy chủ cục bộ.");
    } finally {
      setBusy(false);
    }
  };

  const handleDiscard = async () => {
    if (!activeSession) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/sessions/${activeSession.id}/discard`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Không thể hủy buổi học.");
        return;
      }
      setConfirmDiscard(false);
      await onRefresh();
    } catch {
      setErrorMsg("Lỗi kết nối máy chủ cục bộ.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex w-full max-w-xl flex-col items-center gap-2.5">
      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-2 text-xs font-medium text-[#B42318] shadow-md"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {pendingSeeds && (
        <button
          type="button"
          onClick={onOpenSeedPicker}
          className="game-btn-gold inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-bold"
        >
          <Sprout className="h-5 w-5" aria-hidden="true" />
          Mở Gói Hạt Giống Mới
          {state.profile.pendingOverflowXp > 0 && ` (+${state.profile.pendingOverflowXp} XP dư)`}
        </button>
      )}

      {!activeSession ? (
        <div className="game-hud-glass flex w-full flex-col gap-2.5 rounded-3xl p-2.5 sm:flex-row sm:items-center sm:justify-between">
          <LessonHint />
          <div className="flex flex-wrap items-center gap-1.5 px-1">
            <button
              type="button"
              onClick={() => setStartMode("now")}
              aria-pressed={startMode === "now"}
              className={`min-h-[44px] rounded-2xl px-3.5 text-xs font-semibold transition ${
                startMode === "now"
                  ? "bg-[#1E7A4C] text-white"
                  : "game-hud-pill hover:opacity-90"
              }`}
            >
              Ngay lúc này
            </button>
            <button
              type="button"
              onClick={() => setStartMode("custom")}
              aria-pressed={startMode === "custom"}
              className={`min-h-[44px] rounded-2xl px-3.5 text-xs font-semibold transition ${
                startMode === "custom"
                  ? "bg-[#1E7A4C] text-white"
                  : "game-hud-pill hover:opacity-90"
              }`}
            >
              Giờ trước đó
            </button>
            {startMode === "custom" && (
              <div className="flex items-center gap-1.5">
                <label htmlFor="dock-custom-time" className="sr-only">
                  Chọn giờ bắt đầu
                </label>
                <input
                  id="dock-custom-time"
                  type="time"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  className="min-h-[44px] rounded-2xl border border-[#D4E0D8] bg-white px-2.5 text-sm font-semibold text-[#15251D]"
                />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleStart}
            disabled={busy}
            className="game-btn-primary inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-2xl px-6 py-2.5 text-sm font-bold disabled:opacity-60"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            {busy ? "Đang bật..." : "Bắt đầu học & trồng"}
          </button>
        </div>
      ) : (
        <div className="game-hud-glass flex w-full flex-col gap-2.5 rounded-3xl p-3">
          {/* Compact Stopwatch + Live Rewards Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#1E7A4C]/15 text-[#1E7A4C]">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-mono-timer text-2xl font-bold tracking-tight sm:text-3xl">
                {formatDuration(elapsedMs)}
              </span>
              {activeSession.status === "paused" && (
                <span className="rounded-full bg-[#FEF5DF] px-2.5 py-0.5 text-[11px] font-bold text-[#9A6506]">
                  Tạm dừng
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
              <span className="game-hud-pill rounded-xl px-2.5 py-1">
                +{projectedBaseXp} XP
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 ${
                  goldenChancePct > 0
                    ? "bg-[#FEF5DF] text-[#9A6506]"
                    : "game-hud-pill"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {goldenChancePct}% Trái Vàng
              </span>
            </div>
          </div>

          {elapsedMinutes < 15 && (
            <p className="game-hud-muted px-1 text-[11px]">
              Tối thiểu 15 phút để bắt đầu nhận XP (còn {15 - elapsedMinutes} phút).
            </p>
          )}
          {elapsedMinutes >= 480 && (
            <p className="px-1 text-[11px] font-semibold text-[#D98B0A]">
              Đã học hơn 8 giờ — bạn có thể chỉnh lại giờ kết thúc khi nộp bài.
            </p>
          )}

          {/* Action Buttons */}
          {!confirmDiscard ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePause}
                disabled={busy}
                className="game-btn-surface inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-bold sm:text-sm"
              >
                {activeSession.status === "paused" ? (
                  <>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Tiếp tục
                  </>
                ) : (
                  <>
                    <Pause className="h-4 w-4" aria-hidden="true" />
                    Tạm dừng
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onOpenSubmitDialog}
                disabled={busy}
                className="game-btn-primary inline-flex min-h-[46px] flex-[2] items-center justify-center gap-2 rounded-2xl px-4 text-xs font-bold sm:text-sm"
              >
                <SquareCheck className="h-4 w-4" aria-hidden="true" />
                Kết thúc &amp; Nộp bài
              </button>

              <button
                type="button"
                onClick={() => setConfirmDiscard(true)}
                aria-label="Hủy phiên học"
                className="game-btn-surface flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl hover:text-[#B42318]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-xs text-[#B42318]">
              <span className="font-semibold">Hủy phiên học này (0 XP)?</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="min-h-[36px] rounded-xl border border-[#D4E0D8] bg-white px-3 font-semibold text-[#15251D]"
                >
                  Giữ lại
                </button>
                <button
                  type="button"
                  onClick={handleDiscard}
                  disabled={busy}
                  className="min-h-[36px] rounded-xl bg-[#B42318] px-3 font-semibold text-white"
                >
                  Xác nhận hủy
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
