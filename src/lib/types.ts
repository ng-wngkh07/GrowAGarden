import type { CatalogCategory, CatalogItem, CharizardBranch, GachaRarity } from "@/lib/catalog";
import type { GardenMode, PlantSpecies } from "@/lib/plants";
import type { SessionRewardResult, WeatherState } from "@/lib/xp-engine";
import type { GraphicsQuality, XpAllocationMode } from "@/lib/db";

export interface SerializedPlant {
  id: string;
  speciesId: string;
  status: "active" | "mature";
  xp: number;
  xpRequired: number;
  level: number;
  stageName: string;
  currentThreshold: number;
  nextThreshold: number;
  progressPercent: number;
  isMax: boolean;
  plantedAt: string;
  maturedAt: string | null;
  totalMinutes: number;
  goldenCount: number;
  species: PlantSpecies;
}

export interface SerializedCollectionItem {
  id: string;
  itemId: string;
  category: CatalogCategory;
  stars: number;
  xp: number;
  xpRequired: number;
  level: number;
  stageName: string;
  currentThreshold: number;
  nextThreshold: number;
  progressPercent: number;
  isMax: boolean;
  evolutionBranch: CharizardBranch | null;
  finisherCount: number;
  unlockedAt: string;
  lastLeveledAt: string | null;
  item: CatalogItem;
}

export interface GachaHistoryItem {
  id: string;
  itemId: string;
  category: CatalogCategory;
  rarity: GachaRarity;
  isDuplicate: boolean;
  isTutorial: boolean;
  createdAt: string;
  itemName: string;
}

export interface FinisherEvent {
  itemId: string;
  category: CatalogCategory;
  name: string;
  finisherName: string;
  evolutionBranch: CharizardBranch | null;
  needsBranchChoice?: boolean;
}

export interface EvidenceFileItem {
  id: string;
  session_id: string;
  session_subject_id: string;
  plant_id: string | null;
  normalized_subject: string;
  topic: string;
  original_name: string;
  stored_name: string;
  relative_path: string;
  mime_type: string;
  file_size: number;
  validation_method: string;
  char_count: number;
  created_at: string;
}

export interface MaturePlant extends SerializedPlant {
  subjects: string[];
  evidenceCount: number;
  evidenceFiles: EvidenceFileItem[];
}

export interface ActiveSession {
  id: string;
  status: "active" | "paused";
  startedAt: string;
  pausedAt: string | null;
  pausedMs: number;
}

export interface RecentSession {
  id: string;
  startedAt: string;
  endedAt: string | null;
  effectiveMinutes: number;
  baseXp: number;
  subjectBonusXp: number;
  streakBonusXp: number;
  goldenChance: number;
  goldenTriggered: boolean;
  totalXp: number;
  subjects: string[];
  evidenceCount: number;
}

export interface SubjectSummary {
  name: string;
  fileCount: number;
  lastUpdated: string;
}

export interface AppState {
  profile: {
    gardenMode: GardenMode;
    streakDays: number;
    missedDays: number;
    weather: WeatherState;
    lastStudyDate: string | null;
    freezesRemaining: number;
    goldenPityMisses: number;
    pendingOverflowXp: number;
    pendingSeedChoices: PlantSpecies[];
    totalXp: number;
    totalMinutes: number;
    goldenFruitsEarned: number;
    gachaOrbs: number;
    studyOrbMilestones: number;
    minutesToNextOrb: number;
    gachaPitySr: number;
    gachaPitySsr: number;
    tutorialCompleted: boolean;
    activeBiomeId: string;
    graphicsQuality: GraphicsQuality;
    xpAllocationMode: XpAllocationMode;
    activeCompanionId: string | null;
  };
  activePlant: (SerializedPlant & { evidenceCount: number }) | null;
  activeCompanion: SerializedCollectionItem | null;
  activeSession: ActiveSession | null;
  maturePlants: MaturePlant[];
  recentSessions: RecentSession[];
  subjects: SubjectSummary[];
  evidenceFiles: EvidenceFileItem[];
  catalog: PlantSpecies[];
  collection: SerializedCollectionItem[];
  fullCatalog: CatalogItem[];
  gachaHistory: GachaHistoryItem[];
  storage: {
    evidenceDir: string;
    dbPath: string;
    schemaVersion: number;
    appVersion: string;
    ocrEngine: string;
    aiGatewayStatus: "configured" | "offline-fallback";
    platform: string;
  };
}

export interface XpAllocationItem {
  itemId: string;
  name: string;
  category: CatalogCategory;
  xpAdded: number;
  prevLevel: number;
  newLevel: number;
  reachedMax: boolean;
}

export interface SessionCompleteResponse {
  ok: boolean;
  belowMinimumMinutes: boolean;
  rewards: SessionRewardResult;
  xpAllocationMode?: XpAllocationMode;
  xpAllocations?: XpAllocationItem[];
  orbsEarned: number;
  orbsFromLevelMax: number;
  orbsFromStudyHours: number;
  finisherEvent: FinisherEvent | null;
  savedFiles: Array<{
    id: string;
    subject: string;
    topic: string;
    storedName: string;
    relativePath: string;
    folderCreated: boolean;
    method: string;
  }>;
  plantUpdate: {
    reachedMax: boolean;
    overflowXp: number;
    maturedPlant: SerializedPlant | null;
    activePlant: SerializedPlant | null;
  };
  state: AppState;
}

export interface CloudGardenDesktopBridge {
  isDesktop: boolean;
  platform: string;
  openEvidenceFolder: () => Promise<{ ok: boolean; error?: string }>;
  openExternal?: (url: string) => Promise<{ ok: boolean; error?: string }>;
}

declare global {
  interface Window {
    cloudGardenDesktop?: CloudGardenDesktopBridge;
  }
}
