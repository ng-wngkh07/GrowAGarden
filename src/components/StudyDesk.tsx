"use client";

import { useEffect, useState } from "react";
import {
  Play,
  Pause,
  SquareCheck,
  Trash2,
  Sparkles,
  Flame,
  Clock,
  ShieldCheck,
  Sprout,
  AlertTriangle,
} from "lucide-react";
import type { AppState } from "@/lib/types";
import { PlantArtwork } from "./PlantArtwork";

interface StudyDeskProps {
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

export function StudyDesk({
  state,
  onRefresh,
  onOpenSubmitDialog,
  onOpenSeedPicker,
}: StudyDeskProps) {
  const [startMode, setStartMode] = useState<"now" | "custom">("now");
  const [customTime, setCustomTime] = useState<string>(getCurrentLocalTimeInput);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const activeSession = state.activeSession;
  const activePlant = state.activePlant;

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
        setErrorMsg(data.error || "Không thể cập nhật trạng thái đồng hồ.");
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
        setErrorMsg(data.error || "Không thể hủy phiên học.");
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

  const pendingSeeds = state.profile.pendingSeedChoices.length > 0;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Active Plant Showcase */}
      <section
        aria-label="Cây đang nuôi trồng"
        className="flex flex-col justify-between rounded-3xl border border-[#D4E0D8] bg-white p-6 shadow-xs lg:col-span-5"
      >
        {activePlant ? (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E7EFE9] px-3 py-1 text-xs font-medium text-[#1E6B45]">
                  <Sprout className="h-3.5 w-3.5" aria-hidden="true" />
                  {activePlant.species.kind === "flower" ? "Hoa đang trồng" : "Cây đang trồng"}
                  {" · "}
                  Cấp {activePlant.level}/5
                </span>
                <h2 className="font-serif-botanical mt-2.5 text-2xl font-semibold text-[#15251D]">
                  {activePlant.species.name}
                </h2>
                <p className="text-xs italic text-[#475D51]">{activePlant.species.latinName}</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  activePlant.species.rarity === "legendary"
                    ? "bg-[#FEF5DF] text-[#9A6506]"
                    : activePlant.species.rarity === "rare"
                      ? "bg-[#E7F2FB] text-[#1D5B9B]"
                      : "bg-[#F3F6F3] text-[#475D51]"
                }`}
              >
                {activePlant.species.rarity === "legendary"
                  ? "Huyền thoại"
                  : activePlant.species.rarity === "rare"
                    ? "Hiếm"
                    : "Phổ thông"}
              </span>
            </div>

            <div className="my-4 flex flex-col items-center justify-center rounded-2xl bg-[#F3F6F3] py-4">
              <PlantArtwork
                species={activePlant.species}
                level={activePlant.level}
                size={210}
                animate={Boolean(activeSession && activeSession.status === "active")}
                goldenAura={goldenChancePct > 0}
              />
              <p className="mt-1 text-sm font-medium text-[#1E6B45]">{activePlant.stageName}</p>
            </div>

            <div className="space-y-3">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium text-[#15251D]">Kinh nghiệm trưởng thành</span>
                <span className="font-mono-timer font-semibold text-[#1E6B45]">
                  {activePlant.xp} / {activePlant.xpRequired} XP
                </span>
              </div>
              <div
                className="h-3 w-full overflow-hidden rounded-full bg-[#E7EFE9]"
                role="progressbar"
                aria-valuenow={activePlant.xp}
                aria-valuemin={0}
                aria-valuemax={activePlant.xpRequired}
                aria-label="Tiến độ kinh nghiệm của cây"
              >
                <div
                  className="h-full rounded-full bg-[#1E6B45] transition-all duration-500"
                  style={{ width: `${activePlant.progressPercent}%` }}
                />
              </div>
              <p className="text-xs text-[#475D51]">{activePlant.species.description}</p>
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center py-8 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#FEF5DF] text-[#B87D0B]">
              <Sparkles className="h-8 w-8" aria-hidden="true" />
            </div>
            <h2 className="font-serif-botanical text-2xl font-semibold text-[#15251D]">
              Đã có hạt giống mới!
            </h2>
            <p className="mt-2 max-w-xs text-sm text-[#475D51]">
              Cây vừa rồi đã đạt cấp tối đa và gia nhập khu rừng. Chọn một hạt giống mới để tiếp tục
              {state.profile.pendingOverflowXp > 0
                ? ` (đang giữ sẵn ${state.profile.pendingOverflowXp} XP dư).`
                : "."}
            </p>
            <button
              type="button"
              onClick={onOpenSeedPicker}
              disabled={!pendingSeeds}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1E6B45] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#165335]"
            >
              <Sprout className="h-4 w-4" aria-hidden="true" />
              Chọn hạt giống mới
            </button>
          </div>
        )}
      </section>

      {/* Right: Study Timer & Rules Card */}
      <section
        aria-label="Bấm giờ học tập"
        className="flex flex-col justify-between rounded-3xl border border-[#D4E0D8] bg-white p-6 shadow-xs lg:col-span-7"
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif-botanical text-2xl font-semibold text-[#15251D]">
                {activeSession ? "Phiên học đang diễn ra" : "Đăng ký giờ bắt đầu học"}
              </h2>
              <p className="mt-1 text-sm text-[#475D51]">
                {activeSession
                  ? "Khi học xong, nhấn Kết thúc để nộp bản ghi chép bằng chứng vào thư mục evidence/."
                  : "Bắt đầu tính giờ ngay hoặc đăng ký lại thời điểm bạn đã ngồi vào bàn học hôm nay."}
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-2xl bg-[#E7EFE9] px-3.5 py-2 text-sm font-medium text-[#1E6B45]">
              <Flame className="h-4 w-4 text-[#B87D0B]" aria-hidden="true" />
              <span>Chuỗi: {state.profile.streakDays} ngày</span>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!activeSession ? (
            <div className="mt-6 space-y-5">
              <fieldset className="space-y-3">
                <legend className="text-sm font-medium text-[#15251D]">
                  Thời điểm bắt đầu buổi học
                </legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-2xl border border-[#D4E0D8] bg-[#F3F6F3] px-4 py-3 transition has-[:checked]:border-[#1E6B45] has-[:checked]:bg-[#E7EFE9]">
                    <input
                      type="radio"
                      name="startMode"
                      value="now"
                      checked={startMode === "now"}
                      onChange={() => setStartMode("now")}
                      className="h-4 w-4 accent-[#1E6B45]"
                    />
                    <div>
                      <div className="text-sm font-semibold text-[#15251D]">Bắt đầu ngay lúc này</div>
                      <div className="text-xs text-[#475D51]">Ghi nhận đúng thời điểm hiện tại</div>
                    </div>
                  </label>

                  <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-2xl border border-[#D4E0D8] bg-[#F3F6F3] px-4 py-3 transition has-[:checked]:border-[#1E6B45] has-[:checked]:bg-[#E7EFE9]">
                    <input
                      type="radio"
                      name="startMode"
                      value="custom"
                      checked={startMode === "custom"}
                      onChange={() => setStartMode("custom")}
                      className="h-4 w-4 accent-[#1E6B45]"
                    />
                    <div>
                      <div className="text-sm font-semibold text-[#15251D]">Đăng ký giờ trước đó</div>
                      <div className="text-xs text-[#475D51]">Chọn giờ bắt đầu trong hôm nay</div>
                    </div>
                  </label>
                </div>

                {startMode === "custom" && (
                  <div className="rounded-2xl border border-[#D4E0D8] bg-[#F8FAF8] p-4">
                    <label
                      htmlFor="custom-start-time"
                      className="block text-sm font-medium text-[#15251D]"
                    >
                      Giờ bắt đầu hôm nay (tối đa cách hiện tại 10 giờ)
                    </label>
                    <input
                      id="custom-start-time"
                      type="time"
                      value={customTime}
                      onChange={(e) => setCustomTime(e.target.value)}
                      className="mt-2 min-h-[44px] rounded-xl border border-[#D4E0D8] bg-white px-3.5 py-2 text-base font-medium text-[#15251D]"
                    />
                  </div>
                )}
              </fieldset>

              <button
                type="button"
                onClick={handleStart}
                disabled={busy}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#1E6B45] px-6 py-3.5 text-base font-semibold text-white shadow-xs transition hover:bg-[#165335] disabled:opacity-60"
              >
                <Play className="h-5 w-5" aria-hidden="true" />
                {busy ? "Đang khởi tạo..." : "Bắt đầu bấm giờ học"}
              </button>
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              {/* Live Stopwatch */}
              <div className="rounded-3xl border border-[#D4E0D8] bg-[#F3F6F3] p-6 text-center">
                <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#475D51]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Bắt đầu lúc{" "}
                    {new Date(activeSession.startedAt).toLocaleTimeString("vi-VN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  {activeSession.status === "paused" && (
                    <span className="rounded-full bg-[#FEF5DF] px-2.5 py-0.5 text-[#9A6506]">
                      Đang tạm dừng
                    </span>
                  )}
                </div>

                <div
                  className="font-mono-timer mt-2 text-5xl font-bold tracking-tight text-[#15251D] sm:text-6xl"
                  aria-live="off"
                >
                  {formatDuration(elapsedMs)}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm">
                  <span className="rounded-xl bg-white px-3 py-1.5 font-medium text-[#1E6B45] shadow-2xs">
                    Dự kiến: +{projectedBaseXp} XP nền
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-medium shadow-2xs ${
                      goldenChancePct > 0
                        ? "bg-[#FEF5DF] text-[#9A6506]"
                        : "bg-white text-[#475D51]"
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Trái Vàng x2: {goldenChancePct}%
                  </span>
                </div>
                {elapsedMinutes < 15 && (
                  <p className="mt-2.5 text-xs text-[#475D51]">
                    Học tối thiểu 15 phút để bắt đầu nhận XP (còn {15 - elapsedMinutes} phút).
                  </p>
                )}
                {elapsedMinutes >= 480 && (
                  <p className="mt-2.5 text-xs font-medium text-[#B87D0B]">
                    Phiên học đã vượt 8 giờ — bạn có thể điều chỉnh lại giờ kết thúc thực tế khi nộp
                    bài.
                  </p>
                )}
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleTogglePause}
                  disabled={busy}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#D4E0D8] bg-white px-4 py-3 text-sm font-semibold text-[#15251D] transition hover:bg-[#F3F6F3]"
                >
                  {activeSession.status === "paused" ? (
                    <>
                      <Play className="h-4 w-4" aria-hidden="true" />
                      Tiếp tục học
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
                  className="inline-flex min-h-[48px] flex-[2] items-center justify-center gap-2 rounded-2xl bg-[#1E6B45] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#165335]"
                >
                  <SquareCheck className="h-4 w-4" aria-hidden="true" />
                  Kết thúc giờ học &amp; Nộp bài
                </button>
              </div>

              {!confirmDiscard ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setConfirmDiscard(true)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-xs font-medium text-[#475D51] hover:text-[#B42318]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Hủy phiên học này (0 XP)
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm">
                  <span className="font-medium text-[#B42318]">
                    Xác nhận hủy phiên học? Thời gian sẽ không được tính XP.
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDiscard(false)}
                      className="min-h-[40px] rounded-xl border border-[#D4E0D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#15251D]"
                    >
                      Giữ lại
                    </button>
                    <button
                      type="button"
                      onClick={handleDiscard}
                      disabled={busy}
                      className="min-h-[40px] rounded-xl bg-[#B42318] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Xác nhận hủy
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Mechanics Reference Strip */}
        <div className="mt-6 grid grid-cols-1 gap-3 border-t border-[#D4E0D8] pt-5 sm:grid-cols-3">
          <div className="rounded-2xl bg-[#F3F6F3] p-3.5">
            <div className="text-xs font-semibold text-[#1E6B45]">100 XP / giờ</div>
            <p className="mt-1 text-xs text-[#475D51]">
              Tính theo từng phút học thực tế (tối thiểu 15 phút).
            </p>
          </div>
          <div className="rounded-2xl bg-[#F3F6F3] p-3.5">
            <div className="text-xs font-semibold text-[#1E6B45]">Nhiệm vụ môn học</div>
            <p className="mt-1 text-xs text-[#475D51]">
              Không bắt buộc: học 2 môn +40 XP, 3+ môn +90 XP.
            </p>
          </div>
          <div className="rounded-2xl bg-[#F3F6F3] p-3.5">
            <div className="flex items-center gap-1 text-xs font-semibold text-[#B87D0B]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Trái Vàng x2 XP
            </div>
            <p className="mt-1 text-xs text-[#475D51]">
              Từ 3h: 20% tỉ lệ + 10% mỗi giờ thêm (tối đa 80%).
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
