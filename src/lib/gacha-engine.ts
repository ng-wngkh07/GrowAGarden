import {
  FULL_CATALOG,
  getCatalogItemById,
  type CatalogItem,
  type GachaRarity,
} from "./catalog";

export const MINUTES_PER_BONUS_ORB = 300; // 5 hours = 300 minutes
export const GACHA_PITY_SR_LIMIT = 5;
export const GACHA_PITY_SSR_SOFT = 15;
export const GACHA_PITY_SSR_HARD = 20;

export interface GachaPullInput {
  isTutorial: boolean;
  ownedIds: string[];
  pitySr: number;
  pitySsr: number;
  rng?: () => number;
}

export interface GachaPullOutcome {
  item: CatalogItem;
  rarity: GachaRarity;
  isNew: boolean;
  isDuplicate: boolean;
  duplicateBonusXp: number;
  nextPitySr: number;
  nextPitySsr: number;
}

export function calculateStudyHourOrbs(
  newTotalMinutes: number,
  previousMilestones: number
): { earnedOrbs: number; nextMilestones: number } {
  const targetMilestones = Math.floor(Math.max(0, newTotalMinutes) / MINUTES_PER_BONUS_ORB);
  const earnedOrbs = Math.max(0, targetMilestones - Math.max(0, previousMilestones));
  return {
    earnedOrbs,
    nextMilestones: Math.max(previousMilestones, targetMilestones),
  };
}

export function getDuplicateBonusXp(rarity: GachaRarity): number {
  switch (rarity) {
    case "SSR":
      return 400;
    case "SR":
      return 250;
    default:
      return 150;
  }
}

function pickWeightedItem(
  pool: CatalogItem[],
  ownedSet: Set<string>,
  rng: () => number
): CatalogItem {
  const weights = pool.map((item) => (ownedSet.has(item.id) ? 1 : 4));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  let roll = rng() * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      return pool[i];
    }
  }
  return pool[pool.length - 1];
}

export function rollGacha(input: GachaPullInput): GachaPullOutcome {
  const rng = input.rng ?? Math.random;
  const ownedSet = new Set(input.ownedIds);

  if (input.isTutorial) {
    const starterTree = getCatalogItemById("thong-xanh");
    const isDup = ownedSet.has(starterTree.id);
    return {
      item: starterTree,
      rarity: starterTree.rarity,
      isNew: !isDup,
      isDuplicate: isDup,
      duplicateBonusXp: isDup ? getDuplicateBonusXp(starterTree.rarity) : 0,
      nextPitySr: input.pitySr,
      nextPitySsr: input.pitySsr,
    };
  }

  const nextSrAttempt = input.pitySr + 1;
  const nextSsrAttempt = input.pitySsr + 1;

  // Compute SSR probability with soft pity from 15 and hard pity at 20
  let ssrRate = 0.1;
  if (nextSsrAttempt >= GACHA_PITY_SSR_HARD) {
    ssrRate = 1.0;
  } else if (nextSsrAttempt >= GACHA_PITY_SSR_SOFT) {
    ssrRate = Math.min(0.95, 0.1 + (nextSsrAttempt - GACHA_PITY_SSR_SOFT + 1) * 0.15);
  }

  let srRate = 0.3;
  if (nextSrAttempt >= GACHA_PITY_SR_LIMIT) {
    srRate = Math.max(srRate, 1.0 - ssrRate);
  }

  const roll = rng();
  let rolledRarity: GachaRarity = "R";
  if (roll < ssrRate) {
    rolledRarity = "SSR";
  } else if (roll < ssrRate + srRate) {
    rolledRarity = "SR";
  }

  // Exclude default unlocked cloud-meadow from gacha noise once owned
  const candidates = FULL_CATALOG.filter((item) => {
    if (item.id === "cloud-meadow" && ownedSet.has("cloud-meadow")) {
      return false;
    }
    return item.rarity === rolledRarity;
  });

  const pool =
    candidates.length > 0
      ? candidates
      : FULL_CATALOG.filter((item) => item.id !== "cloud-meadow");

  const chosen = pickWeightedItem(pool, ownedSet, rng);
  const isDuplicate = ownedSet.has(chosen.id);

  return {
    item: chosen,
    rarity: chosen.rarity,
    isNew: !isDuplicate,
    isDuplicate,
    duplicateBonusXp: isDuplicate ? getDuplicateBonusXp(chosen.rarity) : 0,
    nextPitySr: chosen.rarity === "SR" || chosen.rarity === "SSR" ? 0 : nextSrAttempt,
    nextPitySsr: chosen.rarity === "SSR" ? 0 : nextSsrAttempt,
  };
}
