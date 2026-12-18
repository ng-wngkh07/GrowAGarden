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
  Orbit,
  Grid,
  Box,
  Download,
} from "lucide-react";
import dynamic from "next/dynamic";
import type { UpdateCheckResult } from "@/lib/app-updater";
import { getEffectiveFlightProfile, type CharizardBranch } from "@/lib/catalog";
import type { GardenMode } from "@/lib/plants";
import type { WeatherState } from "@/lib/xp-engine";
import { getTimeOfDayFromHour, type TimeOfDay } from "@/lib/scene3d/timeOfDay";
import type { AppState, FinisherEvent, MaturePlant, SessionCompleteResponse } from "@/lib/types";
import { StudyActionDock } from "./StudyActionDock";
import { EvidenceSubmitDialog } from "./EvidenceSubmitDialog";
import { RewardAndSeedDialog } from "./RewardAndSeedDialog";
import { SettingsDialog } from "./SettingsDialog";
import { EvidenceVaultDialog } from "./EvidenceVaultDialog";
import { SessionHistoryDialog } from "./SessionHistoryDialog";
import { MaturePlantJournalDialog } from "./MaturePlantJournalDialog";
import { OnboardingTutorial } from "./OnboardingTutorial";
import { GachaDialog } from "./GachaDialog";
import { CollectionDialog } from "./CollectionDialog";
import { Showcase3DStudio } from "./Showcase3DStudio";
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
    label: `Bão sấm sét${missedDays > 0 ? ` · vắng ${missedDays} ngày` : ""}`,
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
  const [celebration, setCelebration] = useState(0);
  const [rewardOpen, setRewardOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gachaOpen, setGachaOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [showcaseOpen, setShowcaseOpen] = useState(false);
  const [tutorialReplayOpen, setTutorialReplayOpen] = useState(false);
  const [rulesCardOpen, setRulesCardOpen] = useState(false);
  const [forestListOpen, setForestListOpen] = useState(false);
  const [selectedMaturePlant, setSelectedMaturePlant] = useState<MaturePlant | null>(null);
  const [completionResult, setCompletionResult] = useState<SessionCompleteResponse | null>(null);
  const [finisherSignal, setFinisherSignal] = useState<{
    key: number;
    event: FinisherEvent;
  } | null>(null);
  const [charizardBranchModalOpen, setCharizardBranchModalOpen] = useState(false);
  const [gpuInfo, setGpuInfo] = useState<{ tier: string; gpuName: string } | null>(null);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);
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
    let active = true;
    fetch("/api/updates/check", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: UpdateCheckResult | null) => {
        if (active && data && data.updateAvailable) {
          setUpdateInfo(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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

  const triggerFinisher = useCallback((event: FinisherEvent) => {
    setFinisherSignal({ key: Date.now(), event });
  }, []);

  const handleSessionCompleted = (result: SessionCompleteResponse) => {
    setSubmitOpen(false);
    setState(result.state);
    setCompletionResult(result);
    if (result.finisherEvent?.needsBranchChoice) {
      setCharizardBranchModalOpen(true);
    } else if (result.finisherEvent) {
      triggerFinisher(result.finisherEvent);
    }
    setRewardOpen(true);
  };

  const handleSelectCharizardBranch = async (branch: CharizardBranch) => {
    const res = await fetch("/api/collection/evolve-branch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: "charizard", branch }),
    });
    if (res.ok) {
      await refreshState();
      setCharizardBranchModalOpen(false);
      triggerFinisher({
        itemId: "charizard",
        category: "character",
        name: "Charizard",
        finisherName: "Blast Burn / G-Max Wildfire 3D",
        evolutionBranch: branch,
      });
    }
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

  const handleSelectCompanionFromGarden = useCallback(async (itemId: string) => {
    try {
      const res = await fetch("/api/collection/equip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.state) {
          setState(data.state as AppState);
        }
      }
    } catch {
      // ignore transient focus error
    }
  }, []);

  const handleOpenExternalUrl = useCallback((url: string) => {
    if (typeof window !== "undefined" && window.cloudGardenDesktop?.openExternal) {
      window.cloudGardenDesktop.openExternal(url).catch(() => {
        window.open(url, "_blank", "noopener,noreferrer");
      });
      return;
    }
    if (typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }, []);

  const effectiveTime = previewTime ?? autoTimeOfDay;
  const effectiveWeather = previewWeather ?? state.profile.weather;
  const isPreviewing = previewTime !== null || previewWeather !== null;
  const weatherMeta = getWeatherMeta(
    effectiveWeather,
    effectiveTime,
    previewWeather ? 0 : state.profile.missedDays
  );
  const WeatherIcon = weatherMeta.Icon;

  const activeCompanion = state.activeCompanion;
  const activePlant = state.activePlant;
  const heroName = activeCompanion?.item.name ?? activePlant?.species.name ?? "Vườn Mây";
  const heroLevel = activeCompanion?.level ?? activePlant?.level ?? 1;
  const heroStage = activeCompanion?.stageName ?? activePlant?.stageName ?? "Sẵn sàng";
  const heroXp = activeCompanion?.xp ?? activePlant?.xp ?? 0;
  const heroXpReq = activeCompanion?.xpRequired ?? activePlant?.xpRequired ?? 1000;
  const heroPct = activeCompanion?.progressPercent ?? activePlant?.progressPercent ?? 0;

  const treeCount = state.maturePlants.filter((p) => p.species.kind === "tree").length;
  const flowerCount = state.maturePlants.filter((p) => p.species.kind === "flower").length;
  const inGardenCompanions = state.collection.filter((c) => c.category !== "biome");
  const isStudying = Boolean(state.activeSession && state.activeSession.status === "active");

  return (
    <div
      data-sky={effectiveTime}
      data-weather={effectiveWeather}
      className="relative h-[100dvh] w-screen overflow-hidden select-none"
    >
      {/* Layer 0: GPU-Adaptive Full-Horizon 3D Living Botanical & Anime World */}
      <GardenScene3D
        viewMode={viewMode}
        timeOfDay={effectiveTime}
        weather={effectiveWeather}
        activeBiomeId={state.profile.activeBiomeId}
        graphicsQuality={state.profile.graphicsQuality}
        activeCompanion={activeCompanion}
        collection={state.collection}
        activePlant={activePlant}
        maturePlants={state.maturePlants}
        companionMode={state.activeSession?.status === "paused" ? "rest" : isStudying ? "focus" : "idle"}
        celebration={celebration}
        isStudying={isStudying}
        goldenChancePct={goldenChancePct}
        finisherSignal={finisherSignal}
        onFinisherFinished={() => setFinisherSignal(null)}
        onSelectMaturePlant={(p) => setSelectedMaturePlant(p)}
        onSelectCompanion={handleSelectCompanionFromGarden}
        onGpuDetected={(info) => setGpuInfo(info)}
      />

      {/* In-App Update Available Banner */}
      {updateInfo && updateInfo.updateAvailable && !updateBannerDismissed && !finisherSignal && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-30 flex justify-center px-4">
          <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-2xl border border-[#38BDF8] bg-[#0F172A]/90 px-4 py-2 text-xs text-white shadow-xl backdrop-blur-md">
            <span className="font-bold text-[#38BDF8]">
              Có bản cập nhật mới v{updateInfo.latestVersion}
            </span>
            <span className="hidden text-slate-200 sm:inline">
              Dữ liệu &amp; DB cũ tự động giữ nguyên và đồng bộ khi cài đè.
            </span>
            <button
              type="button"
              onClick={() => handleOpenExternalUrl(updateInfo.downloadUrl || updateInfo.releaseUrl)}
              className="inline-flex min-h-[30px] items-center gap-1.5 rounded-xl bg-[#0284C7] px-3 font-bold text-white transition hover:bg-[#0369A1]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tải bản mới</span>
            </button>
            <button
              type="button"
              onClick={() => setUpdateBannerDismissed(true)}
              aria-label="Ẩn thông báo cập nhật"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Cinematic 3D Finisher Cutscene Banner */}
      {finisherSignal && (
        <div className="pointer-events-none fixed inset-x-0 top-24 z-30 flex justify-center px-4">
          <div className="rounded-3xl border border-[#F59E0B]/70 bg-black/75 px-6 py-3 text-center text-white shadow-2xl backdrop-blur-md">
            <div className="text-[11px] font-bold tracking-widest text-[#FACC15] uppercase">
              Kích Hoạt Chiêu Thức Trả Thưởng 3D
            </div>
            <div className="font-serif-botanical text-xl font-bold">
              {finisherSignal.event.name} — {finisherSignal.event.finisherName}
            </div>
          </div>
        </div>
      )}

      {/* Layer 1: Perimeter Game HUD */}
      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
        {/* TOP PERIMETER */}
        <header className="flex flex-wrap items-start justify-between gap-2.5">
          {/* Top-Left: Active Companion/Plant Crest + Streak Weather + Orb Countdown */}
          <div className="pointer-events-auto game-hud-glass flex max-w-full flex-col gap-2 rounded-3xl px-4 py-3 sm:min-w-[310px]">
            {viewMode === "nursery" ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <BrandLogo size={38} className="shrink-0 drop-shadow-xs" />
                    <div className="min-w-0">
                      <h1 className="font-serif-botanical truncate text-base font-bold leading-tight">
                        {heroName}
                      </h1>
                      <p className="game-hud-muted truncate text-xs">
                        Cấp {heroLevel}/5 · {heroStage}
                        {activeCompanion ? ` · ${activeCompanion.stars}★` : ""}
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
                    <span className="game-hud-muted">XP tiến hóa 3D</span>
                    <span className="font-mono-timer">
                      {heroXp} / {heroXpReq}
                    </span>
                  </div>
                  <div
                    className="h-2.5 w-full overflow-hidden rounded-full bg-black/10"
                    role="progressbar"
                    aria-valuenow={heroXp}
                    aria-valuemin={0}
                    aria-valuemax={heroXpReq}
                    aria-label="Kinh nghiệm tiến hóa"
                  >
                    <div
                      className="h-full rounded-full bg-[#1E7A4C] transition-all duration-500"
                      style={{ width: `${heroPct}%` }}
                    />
                  </div>
                </div>

                {inGardenCompanions.length > 1 && (
                  <div className="space-y-1 border-t border-black/10 pt-1.5">
                    <div className="game-hud-muted flex items-center justify-between text-[10px] font-bold uppercase">
                      <span>Trong vườn ({inGardenCompanions.length} mô hình)</span>
                      <span>Nhấn để tiêu điểm</span>
                    </div>
                    <div className="flex max-w-[330px] flex-wrap gap-1">
                      {inGardenCompanions.map((comp) => {
                        const isFocused = comp.itemId === activeCompanion?.itemId;
                        const isFlying = Boolean(
                          comp.category === "character" &&
                            getEffectiveFlightProfile(comp.item, comp.level, comp.evolutionBranch)
                        );
                        return (
                          <button
                            key={comp.itemId}
                            type="button"
                            onClick={() => handleSelectCompanionFromGarden(comp.itemId)}
                            className={`inline-flex items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-semibold transition ${
                              isFocused
                                ? "bg-[#1E7A4C] text-white shadow-xs"
                                : "game-hud-pill hover:opacity-90"
                            }`}
                          >
                            <span>{comp.item.name}</span>
                            <span className="opacity-80">Lv.{comp.level}</span>
                            {isFlying && <span title="Đang bay trên trời">✈</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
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

            {/* Real-time Streak Weather + 5h Orb Counter */}
            <div className="flex items-center justify-between gap-2 border-t border-black/10 pt-1.5 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <WeatherIcon className={`h-3.5 w-3.5 ${weatherMeta.tone}`} aria-hidden="true" />
                <span>{weatherMeta.label}</span>
              </span>
              <span className="game-hud-muted">
                Cầu 5h: còn {state.profile.minutesToNextOrb}p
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
              onClick={() => setGachaOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-3.5 text-xs font-bold text-white shadow-md transition hover:brightness-105 sm:text-sm"
            >
              <Orbit className="h-4 w-4" aria-hidden="true" />
              <span>Gacha ({state.profile.gachaOrbs})</span>
            </button>

            <button
              type="button"
              onClick={() => setCollectionOpen(true)}
              className="game-btn-surface inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-3.5 text-xs font-bold sm:text-sm"
            >
              <Grid className="h-4 w-4 text-[#1E7A4C]" aria-hidden="true" />
              <span>
                Bộ sưu tập ({state.collection.length}/{state.fullCatalog.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowcaseOpen(true)}
              className="game-btn-surface inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-3.5 text-xs font-bold sm:text-sm"
            >
              <Box className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
              <span>Mô phỏng 3D</span>
            </button>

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
                  <span>Trung tâm 3D</span>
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
              <span className="hidden md:inline">Bằng chứng</span>
              <span>({state.evidenceFiles.length})</span>
            </button>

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
                  <span className="font-bold">Thời điểm &amp; Thời tiết 3D</span>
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
                    Thời điểm {previewTime ? "(Đang xem thử)" : "(Tự động)"}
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
                        { id: "heavy_rain", label: "Mây đen & Sấm sét" },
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
                {goldenChancePct > 0 ? `Trái Vàng x2: ${goldenChancePct}%` : "Cơ chế & Gacha"}
              </span>
              <Info className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
            </button>

            {rulesCardOpen && (
              <div className="game-hud-glass absolute top-14 right-0 w-76 space-y-2 rounded-2xl p-4 text-xs shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="font-bold">Luật Vườn Tri Thức &amp; Gacha</span>
                  <button
                    type="button"
                    onClick={() => setRulesCardOpen(false)}
                    aria-label="Đóng bảng luật"
                    className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-black/10"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <p>• <strong>100 XP / giờ</strong> (tối thiểu 15 phút), thưởng đa môn +40 / +90 XP.</p>
                <p>• <strong>Đủ Cấp 5</strong>: Kích hoạt chiêu thức 3D đặc trưng &amp; nhận <strong>+1 Quả Cầu</strong>.</p>
                <p>• <strong>Mốc 5 giờ học</strong>: Tự động nhận thêm <strong>+1 Quả Cầu</strong> bổ sung.</p>
                <p>• <strong>Thời tiết 3D</strong>: Giữ chuỗi → nắng/trăng sáng; lỡ chuỗi → mây đen kéo tới, mưa &amp; sấm sét.</p>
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
                  ? "Khu rừng đang chờ mầm xanh đầu tiên — quay lại Trung tâm 3D để học & trồng!"
                  : "Nhấn trực tiếp vào cây/hoa 3D trong khu vườn để xem nhật ký & tài liệu evidence/"}
              </div>
            )}
          </div>

          <div className="pointer-events-none hidden items-center lg:flex">
            <span className="game-hud-glass rounded-2xl px-3.5 py-2 text-[11px] font-medium">
              Kéo xoay 3D · Cuộn zoom · GPU: {gpuInfo?.tier.toUpperCase() || "AUTO"}
            </span>
          </div>
        </footer>
      </div>

      {/* DIALOGS */}
      <OnboardingTutorial
        open={!state.profile.tutorialCompleted || tutorialReplayOpen}
        onCompleted={async () => {
          setTutorialReplayOpen(false);
          await refreshState();
        }}
        onOpenCollection={() => setCollectionOpen(true)}
      />

      <GachaDialog
        open={gachaOpen}
        state={state}
        onClose={() => setGachaOpen(false)}
        onUpdated={refreshState}
      />

      <CollectionDialog
        open={collectionOpen}
        state={state}
        onClose={() => setCollectionOpen(false)}
        onUpdated={refreshState}
        onTriggerFinisher={(ev) => triggerFinisher(ev)}
      />

      <EvidenceSubmitDialog
        open={submitOpen}
        sessionId={state.activeSession?.id ?? null}
        sessionStartedAt={state.activeSession?.startedAt ?? null}
        existingSubjects={state.subjects}
        collection={state.collection}
        activeCompanionId={state.profile.activeCompanionId}
        defaultXpAllocationMode={state.profile.xpAllocationMode}
        onClose={() => setSubmitOpen(false)}
        onCompleted={handleSessionCompleted}
      />

      <RewardAndSeedDialog
        open={rewardOpen}
        completionResult={completionResult}
        pendingSeedChoices={state.profile.pendingSeedChoices}
        pendingOverflowXp={state.profile.pendingOverflowXp}
        onClose={() => {
          setRewardOpen(false);
          if (completionResult) setCelebration(n => n + 1);
        }}
        onSeedPlanted={refreshState}
        onOpenGacha={() => setGachaOpen(true)}
        onPlayFinisher={(ev) => triggerFinisher(ev)}
      />

      {charizardBranchModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <div className="w-[min(460px,100%)] rounded-3xl border border-[#F59E0B] bg-white p-6 shadow-2xl">
            <h2 className="font-serif-botanical text-xl font-bold text-[#15251D]">
              Charizard đạt Cấp 5 — Chọn nhánh tiến hóa tối thượng!
            </h2>
            <p className="mt-1 text-xs text-[#475D51]">
              Chọn một trong 3 dạng tối thượng để biến hình 3D và kích hoạt đòn đánh đặc trưng:
            </p>
            <div className="mt-4 space-y-2">
              {(
                [
                  { id: "mega-x", title: "Mega Charizard X", desc: "Thân hắc ám · Ngọn lửa xanh lam rực sáng" },
                  { id: "mega-y", title: "Mega Charizard Y", desc: "Cánh xé gió · Năng lượng mặt trời" },
                  { id: "gigantamax", title: "Gigantamax Charizard", desc: "Cánh lửa khổng lồ · Bão mây đỏ" },
                ] as const
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleSelectCharizardBranch(b.id)}
                  className="flex w-full flex-col rounded-2xl border border-[#FCD34D] bg-[#FEF5DF] px-4 py-3 text-left hover:bg-[#FDE68A]"
                >
                  <span className="font-bold text-[#78350F]">{b.title}</span>
                  <span className="text-xs text-[#92400E]">{b.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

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
        gpuInfo={gpuInfo}
        onClose={() => setSettingsOpen(false)}
        onSaved={refreshState}
        onReplayTutorial={() => setTutorialReplayOpen(true)}
      />

      {showcaseOpen && (
        <div className="fixed inset-0 z-50">
          <Showcase3DStudio
            onClose={() => setShowcaseOpen(false)}
            initialGraphicsQuality={state.profile.graphicsQuality}
          />
        </div>
      )}
    </div>
  );
}
