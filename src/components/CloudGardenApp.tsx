"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Trees,
  Flower2,
  FolderArchive,
  Settings,
  Sprout,
  Sparkles,
  Flame,
  BookOpen,
  Sun,
  Sunset,
  Moon,
  CloudDrizzle,
  CloudRain,
  CloudLightning,
  Info,
  ListTree,
  X,
  RotateCcw,
} from "lucide-react";
import dynamic from "next/dynamic";
import type { GardenMode } from "@/lib/plants";
import type { WeatherState } from "@/lib/xp-engine";
import { getTimeOfDayFromHour, type TimeOfDay } from "@/lib/scene3d/timeOfDay";
import type { AppState, MaturePlant, SessionCompleteResponse } from "@/lib/types";
import { StudyActionDock } from "./StudyActionDock";
import { EvidenceSubmitDialog } from "./EvidenceSubmitDialog";
import { RewardAndSeedDialog } from "./RewardAndSeedDialog";
import { SettingsDialog } from "./SettingsDialog";
import { EvidenceVaultDialog } from "./EvidenceVaultDialog";
import { SessionHistoryDialog } from "./SessionHistoryDialog";
import { MaturePlantJournalDialog } from "./MaturePlantJournalDialog";
import { BrandLogo } from "./BrandLogo";

const GardenScene3D = dynamic(
  () => import("./GardenScene3D").then((m) => m.GardenScene3D),
  { ssr: false }
);

function getWeatherMeta(weather: WeatherState, timeOfDay: TimeOfDay, missedDays: number) {
  if (weather === "clear") {
    if (timeOfDay === "night") {
      return { label: "Trăng sáng", Icon: Moon, tone: "text-[#F5D061]" };
    }
    if (timeOfDay === "sunset") {
      return { label: "Hoàng hôn êm", Icon: Sunset, tone: "text-[#E07A5F]" };
    }
    if (timeOfDay === "dawn") {
      return { label: "Bình minh trong", Icon: Sun, tone: "text-[#E39B12]" };
    }
    return { label: "Nắng đẹp", Icon: Sun, tone: "text-[#E39B12]" };
  }
  if (weather === "drizzle") {
    return {
      label: `Mưa nhỏ${missedDays > 0 ? ` · lỡ ${missedDays} ngày` : ""}`,
      Icon: CloudDrizzle,
      tone: "text-[#3B82F6]",
    };
  }
  if (weather === "rain") {
    return {
      label: `Mưa vừa${missedDays > 0 ? ` · lỡ ${missedDays} ngày` : ""}`,
      Icon: CloudRain,
      tone: "text-[#2563EB]",
    };
  }
  return {
    label: `Mưa to${missedDays > 0 ? ` · lỡ ${missedDays} ngày` : ""}`,
    Icon: CloudLightning,
    tone: "text-[#6366F1]",
  };
}

function getTimeLabel(t: TimeOfDay): string {
  switch (t) {
    case "dawn":
      return "Bình minh (5–8h)";
    case "day":
      return "Ban ngày (8–17h)";
    case "sunset":
      return "Hoàng hôn (17–19h)";
    case "night":
      return "Đêm (19–5h)";
  }
}

export function CloudGardenApp({ initialState }: { initialState: AppState }) {
  const [state, setState] = useState<AppState>(initialState);
  const [viewMode, setViewMode] = useState<"nursery" | "forest">("nursery");
  const [autoTimeOfDay, setAutoTimeOfDay] = useState<TimeOfDay>(() =>
    getTimeOfDayFromHour(new Date().getHours())
  );
  const [previewTime, setPreviewTime] = useState<TimeOfDay | null>(null);
  const [previewWeather, setPreviewWeather] = useState<WeatherState | null>(null);
  const [envMenuOpen, setEnvMenuOpen] = useState(false);

  const [submitOpen, setSubmitOpen] = useState(false);
  const [rewardOpen, setRewardOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rulesCardOpen, setRulesCardOpen] = useState(false);
  const [forestListOpen, setForestListOpen] = useState(false);
  const [selectedMaturePlant, setSelectedMaturePlant] = useState<MaturePlant | null>(null);
  const [completionResult, setCompletionResult] = useState<SessionCompleteResponse | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const forestListDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const updateClock = () => setAutoTimeOfDay(getTimeOfDayFromHour(new Date().getHours()));
    updateClock();
    const id = window.setInterval(updateClock, 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const dialog = forestListDialogRef.current;
    if (!dialog) return;
    if (forestListOpen && !dialog.open) {
      dialog.showModal();
    } else if (!forestListOpen && dialog.open) {
      dialog.close();
    }
  }, [forestListOpen]);

  const refreshState = useCallback(async () => {
    const res = await fetch("/api/state", { cache: "no-store" });
    if (res.ok) {
      const next = (await res.json()) as AppState;
      setState(next);
    }
  }, []);

  useEffect(() => {
    refreshState().catch(() => {});
  }, [refreshState]);

  useEffect(() => {
    if (!state.activeSession) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, [state.activeSession]);

  let goldenChancePct = 0;
  if (state.activeSession) {
    const startMs = new Date(state.activeSession.startedAt).getTime();
    const effectiveNow =
      state.activeSession.status === "paused" && state.activeSession.pausedAt
        ? new Date(state.activeSession.pausedAt).getTime()
        : nowTick;
    const elapsedMinutes = Math.floor(
      Math.max(0, effectiveNow - startMs - state.activeSession.pausedMs) / 60_000
    );
    if (elapsedMinutes >= 180) {
      const extraHrs = Math.floor((Math.min(elapsedMinutes, 600) - 180) / 60);
      const base = Math.min(80, 20 + 10 * extraHrs);
      const pity = state.profile.goldenPityMisses >= 2 ? 15 : 0;
      goldenChancePct = Math.min(95, base + pity);
    }
  }

  const handleSessionCompleted = (result: SessionCompleteResponse) => {
    setSubmitOpen(false);
    setState(result.state);
    setCompletionResult(result);
    setRewardOpen(true);
  };

  const handleModeChange = async (mode: GardenMode) => {
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gardenMode: mode }),
    });
    if (res.ok) {
      const data = await res.json();
      setState(data.state);
    }
  };

  const effectiveTime = previewTime ?? autoTimeOfDay;
  const effectiveWeather = previewWeather ?? state.profile.weather;
  const isPreviewing = previewTime !== null || previewWeather !== null;
  const weatherMeta = getWeatherMeta(
    effectiveWeather,
    effectiveTime,
    previewWeather ? 0 : state.profile.missedDays
  );
  const WeatherIcon = weatherMeta.Icon;

  const activePlant = state.activePlant;
  const treeCount = state.maturePlants.filter((p) => p.species.kind === "tree").length;
  const flowerCount = state.maturePlants.filter((p) => p.species.kind === "flower").length;
  const isStudying = Boolean(state.activeSession && state.activeSession.status === "active");

  return (
    <div
      data-sky={effectiveTime}
      data-weather={effectiveWeather}
      className="relative h-[100dvh] w-screen overflow-hidden select-none"
    >
      {/* Layer 0: Full-Horizon 3D Living Botanical Garden */}
      <GardenScene3D
        viewMode={viewMode}
        timeOfDay={effectiveTime}
        weather={effectiveWeather}
        activePlant={activePlant}
        maturePlants={state.maturePlants}
        isStudying={isStudying}
        goldenChancePct={goldenChancePct}
        onSelectMaturePlant={(p) => setSelectedMaturePlant(p)}
      />

      {/* Layer 1: Perimeter Game HUD */}
      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
        {/* TOP PERIMETER */}
        <header className="flex flex-wrap items-start justify-between gap-2.5">
          {/* Top-Left: Plant Crest OR Forest Crest + Weather & Streak Pill */}
          <div className="pointer-events-auto game-hud-glass flex max-w-full flex-col gap-2 rounded-3xl px-4 py-3 sm:min-w-[300px]">
            {viewMode === "nursery" ? (
              activePlant ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <BrandLogo size={38} className="shrink-0 drop-shadow-xs" />
                      <div className="min-w-0">
                        <h1 className="font-serif-botanical truncate text-base font-bold leading-tight">
                          {activePlant.species.name}
                        </h1>
                        <p className="game-hud-muted truncate text-xs">
                          Cấp {activePlant.level}/5 · {activePlant.stageName}
                        </p>
                      </div>
                    </div>
                    <span className="game-hud-pill inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold">
                      <Flame className="h-3.5 w-3.5 text-[#E39B12]" aria-hidden="true" />
                      {state.profile.streakDays}d
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="game-hud-muted">XP trưởng thành</span>
                      <span className="font-mono-timer">
                        {activePlant.xp} / {activePlant.xpRequired}
                      </span>
                    </div>
                    <div
                      className="h-2.5 w-full overflow-hidden rounded-full bg-black/10"
                      role="progressbar"
                      aria-valuenow={activePlant.xp}
                      aria-valuemin={0}
                      aria-valuemax={activePlant.xpRequired}
                      aria-label="Kinh nghiệm của cây"
                    >
                      <div
                        className="h-full rounded-full bg-[#1E7A4C] transition-all duration-500"
                        style={{ width: `${activePlant.progressPercent}%` }}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-2.5">
                  <BrandLogo size={38} className="shrink-0 drop-shadow-xs" />
                  <div>
                    <h1 className="font-serif-botanical text-base font-bold">Vườn Mây</h1>
                    <p className="game-hud-muted text-xs">
                      Sẵn sàng chọn hạt giống mới bên dưới
                    </p>
                  </div>
                </div>
              )
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <BrandLogo size={36} className="shrink-0 drop-shadow-xs" />
                    <div>
                      <h1 className="font-serif-botanical text-base font-bold leading-tight">
                        Khu rừng tri thức
                      </h1>
                      <p className="game-hud-muted text-xs">
                        {treeCount} cây · {flowerCount} hoa trưởng thành
                      </p>
                    </div>
                  </div>
                </div>
                <div role="group" aria-label="Chế độ hạt giống" className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "trees", label: "Chỉ Cây", Icon: Trees },
                      { id: "flowers", label: "Chỉ Hoa", Icon: Flower2 },
                      { id: "mixed", label: "Cả Hai", Icon: Sparkles },
                    ] as const
                  ).map(({ id, label, Icon }) => {
                    const active = state.profile.gardenMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleModeChange(id)}
                        className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition ${
                          active ? "bg-[#1E7A4C] text-white" : "game-hud-pill hover:opacity-90"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Real-time Streak Weather Strip */}
            <div className="flex items-center justify-between gap-2 border-t border-black/10 pt-1.5 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <WeatherIcon className={`h-3.5 w-3.5 ${weatherMeta.tone}`} aria-hidden="true" />
                <span>{weatherMeta.label}</span>
              </span>
              <span className="game-hud-muted">
                {isPreviewing ? "Xem thử" : getTimeLabel(effectiveTime).split(" (")[0]}
              </span>
            </div>
          </div>

          {/* Top-Right: Game Nav Dock */}
          <nav
            aria-label="Điều hướng trò chơi"
            className="pointer-events-auto relative flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              onClick={() => setViewMode(viewMode === "nursery" ? "forest" : "nursery")}
              className="game-btn-surface inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-3.5 text-xs font-bold sm:text-sm"
            >
              {viewMode === "nursery" ? (
                <>
                  <Trees className="h-4 w-4 text-[#1E7A4C]" aria-hidden="true" />
                  <span>Khu rừng ({state.maturePlants.length})</span>
                </>
              ) : (
                <>
                  <Sprout className="h-4 w-4 text-[#1E7A4C]" aria-hidden="true" />
                  <span>Vườn ươm</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setVaultOpen(true)}
              aria-label={`Kho bằng chứng (${state.evidenceFiles.length} tài liệu)`}
              className="game-btn-surface inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-3.5 text-xs font-bold sm:text-sm"
            >
              <FolderArchive className="h-4 w-4 text-[#1E7A4C]" aria-hidden="true" />
              <span className="hidden sm:inline">Bằng chứng</span>
              <span>({state.evidenceFiles.length})</span>
            </button>

            {/* Environment Preview Popover Trigger */}
            <button
              type="button"
              onClick={() => {
                setEnvMenuOpen((v) => !v);
                setRulesCardOpen(false);
              }}
              aria-expanded={envMenuOpen}
              aria-label="Thời tiết và khung giờ"
              title="Xem thời tiết & thời điểm trong ngày"
              className={`game-btn-surface flex h-[44px] w-[44px] items-center justify-center rounded-2xl ${
                isPreviewing ? "ring-2 ring-[#E39B12]" : ""
              }`}
            >
              <WeatherIcon className={`h-4 w-4 ${weatherMeta.tone}`} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Mở cài đặt"
              className="game-btn-surface flex h-[44px] w-[44px] items-center justify-center rounded-2xl"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>

            {envMenuOpen && (
              <div className="game-hud-glass absolute top-14 right-0 z-20 w-72 space-y-3 rounded-2xl p-4 text-xs shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="font-bold">Thời điểm &amp; Thời tiết</span>
                  <button
                    type="button"
                    onClick={() => setEnvMenuOpen(false)}
                    aria-label="Đóng bảng thời tiết"
                    className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-black/10"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div>
                  <div className="game-hud-muted mb-1.5 font-semibold">
                    Thời điểm trong ngày {previewTime ? "(Đang xem thử)" : "(Tự động)"}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["dawn", "day", "sunset", "night"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setPreviewTime(t)}
                        className={`min-h-[34px] rounded-xl px-2 text-left font-semibold ${
                          effectiveTime === t ? "bg-[#1E7A4C] text-white" : "game-hud-pill"
                        }`}
                      >
                        {getTimeLabel(t).split(" (")[0]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="game-hud-muted mb-1.5 font-semibold">
                    Thời tiết theo chuỗi {previewWeather ? "(Đang xem thử)" : "(Tự động)"}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: "clear", label: "Nắng / Trăng sáng" },
                        { id: "drizzle", label: "Mưa nhỏ (lỡ 1d)" },
                        { id: "rain", label: "Mưa vừa (lỡ 2-3d)" },
                        { id: "heavy_rain", label: "Mưa to (lỡ 4d+)" },
                      ] as const
                    ).map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setPreviewWeather(w.id)}
                        className={`min-h-[34px] rounded-xl px-2 text-left font-semibold ${
                          effectiveWeather === w.id ? "bg-[#1E7A4C] text-white" : "game-hud-pill"
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                {isPreviewing && (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewTime(null);
                      setPreviewWeather(null);
                    }}
                    className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#E39B12] px-3 font-bold text-[#1F1503]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Quay về Tự động theo giờ &amp; chuỗi thật
                  </button>
                )}
              </div>
            )}
          </nav>
        </header>

        {/* MIDDLE PERIMETER */}
        <div className="flex flex-1 items-center justify-end">
          <div className="pointer-events-auto relative hidden sm:block">
            <button
              type="button"
              onClick={() => {
                setRulesCardOpen((v) => !v);
                setEnvMenuOpen(false);
              }}
              aria-expanded={rulesCardOpen}
              className="game-hud-glass flex min-h-[44px] items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-bold transition hover:scale-[1.02]"
            >
              <Sparkles className="h-4 w-4 text-[#E39B12]" aria-hidden="true" />
              <span>
                {goldenChancePct > 0 ? `Trái Vàng x2: ${goldenChancePct}%` : "Cơ chế & Nhiệm vụ"}
              </span>
              <Info className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
            </button>

            {rulesCardOpen && (
              <div className="game-hud-glass absolute top-14 right-0 w-72 space-y-2 rounded-2xl p-4 text-xs shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="font-bold">Luật nuôi trồng</span>
                  <button
                    type="button"
                    onClick={() => setRulesCardOpen(false)}
                    aria-label="Đóng bảng luật"
                    className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-black/10"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <p>• <strong>100 XP / giờ</strong> tính theo từng phút (tối thiểu 15 phút).</p>
                <p>• <strong>Nhiệm vụ đa môn</strong>: 2 môn +40 XP, 3+ môn +90 XP.</p>
                <p>• <strong>Trái Vàng x2 XP</strong>: học từ 3 giờ có 20% + 10%/giờ thêm (tối đa 80%).</p>
                <p>• <strong>Thời tiết</strong>: giữ chuỗi → nắng/trăng sáng; mất chuỗi → mưa nhỏ đến mưa to.</p>
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM PERIMETER */}
        <footer className="flex flex-wrap items-end justify-between gap-3">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="game-btn-surface inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-3.5 text-xs font-bold"
            >
              <BookOpen className="h-4 w-4 text-[#1E7A4C]" aria-hidden="true" />
              <span>Nhật ký</span>
            </button>

            {viewMode === "forest" && state.maturePlants.length > 0 && (
              <button
                type="button"
                onClick={() => setForestListOpen(true)}
                className="game-btn-surface inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-3.5 text-xs font-bold"
              >
                <ListTree className="h-4 w-4 text-[#1E7A4C]" aria-hidden="true" />
                <span>Danh sách cây</span>
              </button>
            )}
          </div>

          <div className="pointer-events-auto mx-auto flex w-full max-w-xl justify-center sm:w-auto sm:flex-1">
            {viewMode === "nursery" ? (
              <StudyActionDock
                state={state}
                onRefresh={refreshState}
                onOpenSubmitDialog={() => setSubmitOpen(true)}
                onOpenSeedPicker={() => {
                  setCompletionResult(null);
                  setRewardOpen(true);
                }}
              />
            ) : (
              <div className="game-hud-glass rounded-2xl px-4 py-2.5 text-center text-xs font-semibold">
                {state.maturePlants.length === 0
                  ? "Khu rừng đang chờ mầm xanh đầu tiên — quay lại Vườn ươm để học & trồng!"
                  : "Nhấn trực tiếp vào cây/hoa 3D trong khu vườn để xem nhật ký & tài liệu evidence/"}
              </div>
            )}
          </div>

          <div className="pointer-events-none hidden items-center lg:flex">
            <span className="game-hud-glass rounded-2xl px-3.5 py-2 text-[11px] font-medium">
              Kéo xoay vườn · Cuộn zoom · Nhấn cây rung lá
            </span>
          </div>
        </footer>
      </div>

      {/* DIALOGS */}
      <EvidenceSubmitDialog
        open={submitOpen}
        sessionId={state.activeSession?.id ?? null}
        sessionStartedAt={state.activeSession?.startedAt ?? null}
        existingSubjects={state.subjects}
        onClose={() => setSubmitOpen(false)}
        onCompleted={handleSessionCompleted}
      />

      <RewardAndSeedDialog
        open={rewardOpen}
        completionResult={completionResult}
        pendingSeedChoices={state.profile.pendingSeedChoices}
        pendingOverflowXp={state.profile.pendingOverflowXp}
        onClose={() => setRewardOpen(false)}
        onSeedPlanted={refreshState}
      />

      <EvidenceVaultDialog open={vaultOpen} state={state} onClose={() => setVaultOpen(false)} />

      <SessionHistoryDialog open={historyOpen} state={state} onClose={() => setHistoryOpen(false)} />

      <MaturePlantJournalDialog
        plant={selectedMaturePlant}
        onClose={() => setSelectedMaturePlant(null)}
      />

      <dialog
        ref={forestListDialogRef}
        aria-labelledby="forest-list-title"
        onCancel={() => setForestListOpen(false)}
        className="w-[min(600px,calc(100vw-2rem))]"
      >
        <div className="flex items-center justify-between border-b border-[#D4E0D8] bg-[#F3F6F3] px-6 py-4">
          <h2 id="forest-list-title" className="font-serif-botanical text-lg font-semibold">
            Danh sách cây &amp; hoa trưởng thành ({state.maturePlants.length})
          </h2>
          <button
            type="button"
            onClick={() => setForestListOpen(false)}
            aria-label="Đóng danh sách cây"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D4E0D8] bg-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <ul className="max-h-[60dvh] divide-y divide-[#E7EFE9] overflow-y-auto p-4">
          {state.maturePlants.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  setForestListOpen(false);
                  setSelectedMaturePlant(p);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left hover:bg-[#F3F6F3]"
              >
                <div>
                  <div className="font-serif-botanical font-semibold text-[#15251D]">
                    {p.species.name}
                  </div>
                  <div className="text-xs text-[#475D51]">
                    {p.subjects.join(", ") || "XP dư"} · {p.evidenceCount} tài liệu
                  </div>
                </div>
                <span className="rounded-xl bg-[#E7EFE9] px-3 py-1 text-xs font-semibold text-[#1E6B45]">
                  Xem nhật ký
                </span>
              </button>
            </li>
          ))}
        </ul>
      </dialog>

      <SettingsDialog
        open={settingsOpen}
        state={state}
        onClose={() => setSettingsOpen(false)}
        onSaved={refreshState}
      />
    </div>
  );
}
