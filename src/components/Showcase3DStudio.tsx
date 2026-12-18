"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CloudLightning,
  CloudRain,
  Eye,
  EyeOff,
  Flower2,
  Layers,
  Moon,
  Mountain,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  Sun,
  Sunset,
  Trees,
  Zap,
} from "lucide-react";
import {
  ANIME_CHARACTERS,
  BIOME_CATALOG,
  FULL_CATALOG,
  getCatalogItemById,
  getCompanionStageInfo,
  getEffectiveFlightProfile,
  type CharizardBranch,
} from "@/lib/catalog";
import { getStageThresholds } from "@/lib/plants";
import type { GraphicsQuality } from "@/lib/db";
import type { FinisherEvent, SerializedCollectionItem } from "@/lib/types";
import type { WeatherState } from "@/lib/xp-engine";
import type { TimeOfDay } from "@/lib/scene3d/timeOfDay";

const GardenScene3D = dynamic(
  () => import("./GardenScene3D").then((m) => m.GardenScene3D),
  { ssr: false }
);

type ShowcaseTab = "characters" | "trees" | "flowers" | "environment";
type CharacterSeriesFilter = "all" | "anime" | "pokemon" | "original";

interface Showcase3DStudioProps {
  onClose?: () => void;
  initialGraphicsQuality?: GraphicsQuality;
}

const TREE_ITEMS = FULL_CATALOG.filter((item) => item.category === "tree");
const FLOWER_ITEMS = FULL_CATALOG.filter((item) => item.category === "flower");

export function Showcase3DStudio({
  onClose,
  initialGraphicsQuality = "auto",
}: Showcase3DStudioProps) {
  const [tab, setTab] = useState<ShowcaseTab>("characters");
  const [charFilter, setCharFilter] = useState<CharacterSeriesFilter>("all");
  const [inspect, setInspect] = useState(false);
  const [panelCollapsed, setPanelCollapsed] = useState(false);

  const [charId, setCharId] = useState<string>(ANIME_CHARACTERS[0]?.id ?? "goku");
  const [treeId, setTreeId] = useState<string>(TREE_ITEMS[0]?.id ?? "thong-xanh");
  const [flowerId, setFlowerId] = useState<string>(FLOWER_ITEMS[0]?.id ?? "huong-duong");

  const [level, setLevel] = useState<number>(5);
  const [ensembleMode, setEnsembleMode] = useState<boolean>(false);
  const [charizardBranch, setCharizardBranch] = useState<CharizardBranch>("mega-x");
  const [goldenFruits, setGoldenFruits] = useState<boolean>(true);
  const [silhouette, setSilhouette] = useState<boolean>(false);

  const [biomeId, setBiomeId] = useState<string>(BIOME_CATALOG[0]?.id ?? "cloud-meadow");
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("day");
  const [weather, setWeather] = useState<WeatherState>("clear");
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(initialGraphicsQuality);
  const [gpuInfo, setGpuInfo] = useState<{ tier: string; gpuName: string } | null>(null);

  const [finisherSignal, setFinisherSignal] = useState<{
    key: number;
    event: FinisherEvent;
  } | null>(null);

  const activeCategoryItems = useMemo(() => {
    if (tab === "trees") return TREE_ITEMS;
    if (tab === "flowers") return FLOWER_ITEMS;
    if (charFilter === "pokemon") {
      return ANIME_CHARACTERS.filter((c) => c.seriesOrOrigin === "Pokémon");
    }
    if (charFilter === "original") {
      return ANIME_CHARACTERS.filter((c) => c.seriesOrOrigin === "Cloud Garden Originals");
    }
    if (charFilter === "anime") {
      return ANIME_CHARACTERS.filter(
        (c) => c.seriesOrOrigin !== "Pokémon" && c.seriesOrOrigin !== "Cloud Garden Originals"
      );
    }
    return ANIME_CHARACTERS;
  }, [tab, charFilter]);

  const currentHeroId =
    tab === "trees" ? treeId : tab === "flowers" ? flowerId : charId;

  const currentItem = useMemo(() => getCatalogItemById(currentHeroId), [currentHeroId]);

  const setCurrentHeroId = (id: string) => {
    setFinisherSignal(null);
    if (tab === "trees") setTreeId(id);
    else if (tab === "flowers") setFlowerId(id);
    else setCharId(id);
  };

  const stepHero = (delta: number) => {
    const list = activeCategoryItems;
    if (list.length === 0) return;
    const idx = list.findIndex((i) => i.id === currentHeroId);
    const nextIdx = (Math.max(0, idx) + delta + list.length) % list.length;
    setCurrentHeroId(list[nextIdx].id);
  };

  const stageInfo = useMemo(() => {
    const thresholds = getStageThresholds(currentItem.xpRequired);
    const xpAtLevel =
      level >= 5
        ? currentItem.xpRequired
        : thresholds[Math.max(0, Math.min(4, level - 1))];
    return getCompanionStageInfo(
      currentItem,
      xpAtLevel,
      currentItem.id === "charizard" ? charizardBranch : null
    );
  }, [currentItem, level, charizardBranch]);

  const syntheticCompanion: SerializedCollectionItem = useMemo(
    () => ({
      id: `showcase-${currentItem.id}`,
      itemId: currentItem.id,
      category: currentItem.category,
      stars: 1,
      xp: level >= 5 ? currentItem.xpRequired : stageInfo.currentThreshold,
      xpRequired: currentItem.xpRequired,
      level,
      stageName: stageInfo.stageName,
      currentThreshold: stageInfo.currentThreshold,
      nextThreshold: stageInfo.nextThreshold,
      progressPercent: stageInfo.progressPercent,
      isMax: level >= 5,
      evolutionBranch: currentItem.id === "charizard" && level >= 5 ? charizardBranch : null,
      finisherCount: 0,
      unlockedAt: "2026-01-01T00:00:00.000Z",
      lastLeveledAt: null,
      item: currentItem,
    }),
    [currentItem, level, stageInfo, charizardBranch]
  );

  const ensembleCollection: SerializedCollectionItem[] | undefined = useMemo(() => {
    if (!ensembleMode) return undefined;
    return ANIME_CHARACTERS.map((charItem) => {
      const branch = charItem.id === "charizard" && level >= 5 ? charizardBranch : null;
      const thresholds = getStageThresholds(charItem.xpRequired);
      const xp =
        level >= 5
          ? charItem.xpRequired
          : thresholds[Math.max(0, Math.min(4, level - 1))];
      const info = getCompanionStageInfo(charItem, xp, branch);
      return {
        id: `ensemble-${charItem.id}`,
        itemId: charItem.id,
        category: charItem.category,
        stars: 1,
        xp,
        xpRequired: charItem.xpRequired,
        level,
        stageName: info.stageName,
        currentThreshold: info.currentThreshold,
        nextThreshold: info.nextThreshold,
        progressPercent: info.progressPercent,
        isMax: level >= 5,
        evolutionBranch: branch,
        finisherCount: 0,
        unlockedAt: "2026-01-01T00:00:00.000Z",
        lastLeveledAt: null,
        item: charItem,
      };
    });
  }, [ensembleMode, level, charizardBranch]);

  const flyingCountInEnsemble = useMemo(
    () =>
      ANIME_CHARACTERS.filter(
        (c) =>
          getEffectiveFlightProfile(
            c,
            level,
            c.id === "charizard" && level >= 5 ? charizardBranch : null
          ) !== null
      ).length,
    [level, charizardBranch]
  );

  const handleTriggerFinisher = () => {
    if (currentItem.category !== "character") return;
    setSilhouette(false);
    setFinisherSignal({
      key: Date.now(),
      event: {
        itemId: currentItem.id,
        category: "character",
        name: currentItem.name,
        finisherName: currentItem.finisherName ?? "Tuyệt Chiêu 3D",
        evolutionBranch: currentItem.id === "charizard" && level >= 5 ? charizardBranch : null,
      },
    });
  };

  const selectedStageDef = currentItem.stages[Math.max(0, Math.min(4, level - 1))];
  const currentBiome = BIOME_CATALOG.find((b) => b.id === biomeId) ?? BIOME_CATALOG[0];

  return (
    <div
      data-testid="showcase-3d-studio"
      className="relative h-[100dvh] w-screen overflow-hidden bg-[#0F172A] select-none"
    >
      {/* Full-screen live 3D Canvas */}
      <div className={inspect && tab === "characters" && !ensembleMode && !panelCollapsed && !finisherSignal
        ? "absolute inset-0 min-[1000px]:left-[414px]" : "absolute inset-0"}>
      <GardenScene3D
        viewMode="nursery"
        timeOfDay={timeOfDay}
        weather={weather}
        activeBiomeId={biomeId}
        graphicsQuality={graphicsQuality}
        activeCompanion={syntheticCompanion}
        collection={ensembleCollection}
        ensembleMode={ensembleMode}
        inspectModel={inspect && !ensembleMode && tab === "characters"}
        activePlant={null}
        maturePlants={[]}
        isStudying={false}
        goldenChancePct={goldenFruits ? 100 : 0}
        forceSilhouette={silhouette}
        finisherSignal={finisherSignal}
        onFinisherFinished={() => setFinisherSignal(null)}
        onSelectMaturePlant={() => {}}
        onSelectCompanion={(itemId) => {
          setTab("characters");
          setCharId(itemId);
        }}
        onGpuDetected={(info) => setGpuInfo(info)}
      />
      </div>

      {/* Cinematic Finisher Banner */}
      {finisherSignal && (
        <div className="pointer-events-none fixed inset-x-0 top-20 z-30 flex justify-center px-4">
          <div className="rounded-3xl border border-[#F59E0B]/70 bg-black/80 px-6 py-3 text-center text-white shadow-2xl backdrop-blur-md">
            <div className="text-[11px] font-bold tracking-widest text-[#FACC15] uppercase">
              Mô phỏng Tuyệt chiêu Trả thưởng 3D
            </div>
            <div className="font-serif-botanical text-xl font-bold">
              {finisherSignal.event.name} — {finisherSignal.event.finisherName}
            </div>
          </div>
        </div>
      )}

      {/* Top HUD Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 p-3 sm:p-5">
        <div className="pointer-events-auto game-hud-glass flex items-center gap-3 rounded-2xl px-3.5 py-2 shadow-lg">
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#15251D] px-3 text-xs font-bold text-white transition hover:bg-[#1E3B2B]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại Vườn</span>
            </button>
          ) : (
            <Link
              href="/"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#15251D] px-3 text-xs font-bold text-white transition hover:bg-[#1E3B2B]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại Vườn</span>
            </Link>
          )}
          <div>
            <h1 className="font-serif-botanical text-sm font-bold sm:text-base">
              Phòng Mô Phỏng 3D &amp; Hiệu Ứng
            </h1>
            <p className="game-hud-muted text-[11px]">
              Xoay 360° &amp; cuộn zoom tự do · Chỉ xem thử (không ảnh hưởng lưu trữ)
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTab("characters");
              setEnsembleMode((v) => !v);
            }}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl px-3 text-xs font-extrabold shadow-md transition ${
              ensembleMode
                ? "bg-[#1E7A4C] text-white"
                : "game-btn-surface text-[#15251D]"
            }`}
          >
            <Layers className="h-4 w-4" aria-hidden="true" />
            <span>
              {ensembleMode
                ? `Đang hiện tất cả ${ANIME_CHARACTERS.length} (${flyingCountInEnsemble} bay)`
                : `Toàn cảnh ${ANIME_CHARACTERS.length} Nhân vật (Đất + Bay)`}
            </span>
          </button>
          {gpuInfo && (
            <div className="game-hud-glass hidden rounded-2xl px-3 py-2 text-[11px] font-semibold md:block">
              GPU: <span className="font-bold text-[#1E7A4C] uppercase">{gpuInfo.tier}</span> ·{" "}
              <span className="game-hud-muted max-w-[180px] truncate align-bottom inline-block">
                {gpuInfo.gpuName}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setPanelCollapsed((v) => !v)}
            className="game-btn-surface inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl px-3 text-xs font-bold shadow-md"
          >
            {panelCollapsed ? (
              <>
                <PanelLeftOpen className="h-4 w-4 text-[#1E7A4C]" aria-hidden="true" />
                <span>Mở bảng điều khiển</span>
              </>
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 text-[#1E7A4C]" aria-hidden="true" />
                <span>Thu gọn bảng</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Left/Bottom Sandbox Controls Panel */}
      {!panelCollapsed && (
        <aside className="pointer-events-auto game-hud-glass fixed bottom-3 left-3 z-20 flex max-h-[74dvh] w-[min(390px,calc(100vw-1.5rem))] flex-col gap-3 overflow-y-auto rounded-3xl p-4 shadow-2xl sm:top-20 sm:bottom-5">
          {/* Category Tabs */}
          <div className="grid grid-cols-4 gap-1 rounded-2xl bg-black/8 p-1 text-[11px] font-bold">
            {(
              [
                { id: "characters", label: `Nhân vật (${ANIME_CHARACTERS.length})`, Icon: Sparkles },
                { id: "trees", label: `Cây (${TREE_ITEMS.length})`, Icon: Trees },
                { id: "flowers", label: `Hoa (${FLOWER_ITEMS.length})`, Icon: Flower2 },
                { id: "environment", label: "Hiệu ứng", Icon: Layers },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setFinisherSignal(null);
                }}
                className={`flex min-h-[38px] flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1 transition ${
                  tab === id ? "bg-[#15251D] text-white shadow-sm" : "hover:bg-black/5"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>

          {tab !== "environment" ? (
            <>
              {/* Hero summary + Prev / Next */}
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-black/10 bg-white/55 px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => stepHero(-1)}
                  aria-label="Mô hình trước"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/8 hover:bg-black/15"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="min-w-0 text-center">
                  <div className="flex items-center justify-center gap-1.5">
                    <span className="rounded-md bg-[#1E7A4C] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                      {currentItem.rarity}
                    </span>
                    <span className="font-serif-botanical truncate text-sm font-bold text-[#15251D]">
                      {currentItem.name}
                    </span>
                  </div>
                  <div className="truncate text-[11px] font-semibold text-[#475D51]">
                    Cấp {level}: {stageInfo.stageName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => stepHero(1)}
                  aria-label="Mô hình tiếp theo"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/8 hover:bg-black/15"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Item Selector Grid */}
              <div>
                <div className="game-hud-muted mb-1.5 text-[11px] font-bold uppercase">
                  Chọn mô hình 3D ({activeCategoryItems.length})
                </div>
                {tab === "characters" && (
                  <div className="mb-1.5 grid grid-cols-4 gap-1 rounded-xl bg-black/6 p-0.5 text-[10px] font-bold">
                    {(
                      [
                        { id: "all", label: `Tất cả (${ANIME_CHARACTERS.length})` },
                        { id: "anime", label: "Anime" },
                        { id: "pokemon", label: "Pokémon" },
                        { id: "original", label: "Originals" },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setCharFilter(f.id)}
                        className={`rounded-lg px-1.5 py-1 transition ${
                          charFilter === f.id
                            ? "bg-[#15251D] text-white shadow-sm"
                            : "text-[#475D51] hover:bg-black/5"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                )}
                <div className="grid max-h-36 grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                  {activeCategoryItems.map((item) => {
                    const selected = item.id === currentHeroId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setCurrentHeroId(item.id)}
                        className={`flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition ${
                          selected
                            ? "bg-[#1E7A4C] text-white shadow-sm"
                            : "bg-white/60 text-[#15251D] hover:bg-white/90"
                        }`}
                      >
                        <span className="truncate">{item.name}</span>
                        <span
                          className={`shrink-0 rounded px-1 text-[10px] font-extrabold ${
                            selected ? "bg-white/25 text-white" : "bg-black/10 text-[#475D51]"
                          }`}
                        >
                          {item.rarity}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {tab === "characters" && !ensembleMode && (
                <button type="button" aria-pressed={inspect}
                  className="game-btn-surface min-h-10 rounded-xl px-3 text-sm font-bold"
                  onClick={() => setInspect(v => !v)}>
                  {inspect ? "Trở về sảnh mô phỏng" : "Xem toàn thân"}
                </button>
              )}
              {/* Stage / Level 1..5 Selector */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="game-hud-muted font-bold uppercase">Cấp tiến hóa (1 → 5)</span>
                  <span className="font-bold text-[#1E7A4C]">Lv.{level}/5</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((lv) => (
                    <button
                      key={lv}
                      type="button"
                      onClick={() => setLevel(lv)}
                      className={`min-h-[36px] rounded-xl text-xs font-extrabold transition ${
                        level === lv
                          ? "bg-[#E39B12] text-[#1F1503] shadow-sm"
                          : "bg-white/60 text-[#15251D] hover:bg-white"
                      }`}
                    >
                      Lv.{lv}
                    </button>
                  ))}
                </div>
                {selectedStageDef && (
                  <p className="mt-1.5 rounded-xl bg-black/5 px-2.5 py-1.5 text-[11px] leading-snug text-[#2F4438]">
                    <strong>{stageInfo.stageName}:</strong> {selectedStageDef.description}
                  </p>
                )}
              </div>

              {/* Charizard Lv5 Branch Picker */}
              {currentItem.id === "charizard" && currentItem.level5Branches && (
                <div className="rounded-2xl border border-[#EA580C]/30 bg-[#FFF7ED]/80 p-2.5">
                  <div className="mb-1.5 text-[11px] font-extrabold text-[#9A3412] uppercase">
                    Nhánh tiến hóa Cấp 5 (Charizard)
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {currentItem.level5Branches.map((branch) => (
                      <button
                        key={branch.id}
                        type="button"
                        onClick={() => {
                          setLevel(5);
                          setCharizardBranch(branch.id);
                        }}
                        className={`rounded-xl px-2 py-1.5 text-[11px] font-bold transition ${
                          charizardBranch === branch.id && level === 5
                            ? "bg-[#EA580C] text-white shadow-sm"
                            : "bg-white text-[#7C2D12] hover:bg-orange-100"
                        }`}
                      >
                        {branch.name.replace("Charizard ", "")}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Visual Mode Toggles: Silhouette & Golden Fruits */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSilhouette((v) => !v)}
                  className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold transition ${
                    silhouette
                      ? "bg-[#111827] text-white"
                      : "bg-white/70 text-[#15251D] hover:bg-white"
                  }`}
                >
                  {silhouette ? (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{silhouette ? "Đang bật Bóng Khóa" : "Xem Bóng Khóa"}</span>
                </button>

                {currentItem.category !== "character" && (
                  <button
                    type="button"
                    onClick={() => setGoldenFruits((v) => !v)}
                    className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold transition ${
                      goldenFruits
                        ? "bg-[#F59E0B] text-[#1F1503]"
                        : "bg-white/70 text-[#15251D] hover:bg-white"
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{goldenFruits ? "Quả Vàng: Bật" : "Quả Vàng: Tắt"}</span>
                  </button>
                )}
              </div>

              {/* Finisher Cutscene CTA for Anime Characters */}
              {currentItem.category === "character" && (
                <button
                  type="button"
                  onClick={handleTriggerFinisher}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#F59E0B] via-[#EA580C] to-[#DC2626] px-4 text-xs font-extrabold text-white shadow-lg transition hover:brightness-110"
                >
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Kích hoạt Tuyệt chiêu 3D: {currentItem.finisherName ?? "Chiêu thức đặc biệt"}
                  </span>
                </button>
              )}
            </>
          ) : (
            /* Environment & Weather & GPU Effects Tab */
            <div className="space-y-3">
              {/* 5 Biomes */}
              <div>
                <div className="game-hud-muted mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase">
                  <Mountain className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>5 Cảnh quan 3D (Biomes)</span>
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {BIOME_CATALOG.map((biome) => (
                    <button
                      key={biome.id}
                      type="button"
                      onClick={() => setBiomeId(biome.id)}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                        biomeId === biome.id
                          ? "bg-[#1E7A4C] text-white shadow-sm"
                          : "bg-white/65 text-[#15251D] hover:bg-white"
                      }`}
                    >
                      <span>{biome.name}</span>
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/60"
                        style={{ backgroundColor: biome.palette.primary }}
                      />
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-[#475D51]">{currentBiome.description}</p>
              </div>

              {/* Time of Day (Sun / Moon) */}
              <div>
                <div className="game-hud-muted mb-1.5 text-[11px] font-bold uppercase">
                  Thời điểm (Mặt Trời 3D / Mặt Trăng 3D)
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs font-bold">
                  {(
                    [
                      { id: "dawn", label: "Bình minh", Icon: Sun },
                      { id: "day", label: "Ban ngày (Mặt Trời)", Icon: Sun },
                      { id: "sunset", label: "Hoàng hôn", Icon: Sunset },
                      { id: "night", label: "Đêm (Mặt Trăng)", Icon: Moon },
                    ] as const
                  ).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTimeOfDay(id)}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-2.5 transition ${
                        timeOfDay === id
                          ? "bg-[#15251D] text-white"
                          : "bg-white/65 text-[#15251D] hover:bg-white"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Weather (Clouds, Rain, Dark Storm & Lightning) */}
              <div>
                <div className="game-hud-muted mb-1.5 text-[11px] font-bold uppercase">
                  Thời tiết (Mây kéo &amp; Sấm sét 3D)
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs font-bold">
                  {(
                    [
                      { id: "clear", label: "Trời trong", Icon: Sun },
                      { id: "drizzle", label: "Mưa phùn", Icon: CloudRain },
                      { id: "rain", label: "Mây kín & Mưa", Icon: CloudRain },
                      { id: "heavy_rain", label: "Mây đen & Sấm sét", Icon: CloudLightning },
                    ] as const
                  ).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setWeather(id)}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-2.5 transition ${
                        weather === id
                          ? "bg-[#2563EB] text-white"
                          : "bg-white/65 text-[#15251D] hover:bg-white"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* GPU Quality Tier */}
              <div>
                <div className="game-hud-muted mb-1.5 text-[11px] font-bold uppercase">
                  Mức đồ họa GPU
                </div>
                <div className="grid grid-cols-5 gap-1 text-[11px] font-extrabold">
                  {(["auto", "low", "medium", "high", "ultra"] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setGraphicsQuality(tier)}
                      className={`min-h-[34px] rounded-xl uppercase transition ${
                        graphicsQuality === tier
                          ? "bg-[#E39B12] text-[#1F1503]"
                          : "bg-white/65 text-[#15251D] hover:bg-white"
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
