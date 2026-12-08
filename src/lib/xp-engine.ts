import { getPlantStageInfo, getSpeciesById } from "./plants";

export const XP_PER_HOUR = 100;
export const MIN_SESSION_MINUTES = 15;
export const WARNING_SESSION_MINUTES = 480;
export const MAX_SESSION_MINUTES = 600;

export type WeatherState = "clear" | "drizzle" | "rain" | "heavy_rain";

export interface StreakWeatherResult {
  missedDays: number;
  weather: WeatherState;
}

export interface GoldenFruitOdds {
  eligible: boolean;
  baseChance: number;
  pityBonus: number;
  totalChance: number;
}

export interface SessionRewardInput {
  effectiveMinutes: number;
  uniqueSubjectCount: number;
  lastStudyDate: string | null;
  todayDate: string;
  currentStreak: number;
  freezesRemaining: number;
  lastFreezeResetWeek: string | null;
  goldenPityMisses: number;
}

export interface SessionRewardResult {
  effectiveMinutes: number;
  baseXp: number;
  subjectBonusXp: number;
  subjectQuestLabel: string;
  streakDays: number;
  streakPercent: number;
  streakBonusXp: number;
  freezesRemaining: number;
  lastFreezeResetWeek: string;
  usedFreeze: boolean;
  goldenChance: number;
  goldenBaseChance: number;
  goldenPityBonus: number;
  goldenTriggered: boolean;
  nextPityMisses: number;
  totalXp: number;
}

export function calculateBaseXp(effectiveMinutes: number): number {
  if (!Number.isFinite(effectiveMinutes) || effectiveMinutes < MIN_SESSION_MINUTES) {
    return 0;
  }
  const capped = Math.min(effectiveMinutes, MAX_SESSION_MINUTES);
  return Math.round((capped / 60) * XP_PER_HOUR);
}

export function calculateSubjectBonus(uniqueSubjectCount: number): {
  xp: number;
  label: string;
} {
  if (uniqueSubjectCount >= 3) {
    return { xp: 90, label: "Nhiệm vụ Đa ngành (3+ môn)" };
  }
  if (uniqueSubjectCount === 2) {
    return { xp: 40, label: "Nhiệm vụ Song hành (2 môn)" };
  }
  return { xp: 0, label: "Hoàn thành buổi học" };
}

export function calculateGoldenFruitChance(
  effectiveMinutes: number,
  consecutiveMisses: number
): GoldenFruitOdds {
  if (!Number.isFinite(effectiveMinutes) || effectiveMinutes < 180) {
    return { eligible: false, baseChance: 0, pityBonus: 0, totalChance: 0 };
  }
  const capped = Math.min(effectiveMinutes, MAX_SESSION_MINUTES);
  const extraFullHours = Math.floor((capped - 180) / 60);
  const baseChance = Math.min(0.8, Number((0.2 + 0.1 * extraFullHours).toFixed(2)));
  const pityBonus = consecutiveMisses >= 2 ? 0.15 : 0;
  const totalChance = Math.min(0.95, Number((baseChance + pityBonus).toFixed(2)));

  return {
    eligible: true,
    baseChance,
    pityBonus,
    totalChance,
  };
}

export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getIsoWeekKey(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function diffDays(prevDateKey: string, nextDateKey: string): number {
  const [y1, m1, d1] = prevDateKey.split("-").map(Number);
  const [y2, m2, d2] = nextDateKey.split("-").map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

export function computeStreakWeather(
  lastStudyDate: string | null,
  todayDate: string
): StreakWeatherResult {
  if (!lastStudyDate) {
    return { missedDays: 0, weather: "clear" };
  }
  const delta = diffDays(lastStudyDate, todayDate);
  if (delta <= 1) {
    return { missedDays: 0, weather: "clear" };
  }
  const missedDays = delta - 1;
  if (missedDays === 1) {
    return { missedDays: 1, weather: "drizzle" };
  }
  if (missedDays <= 3) {
    return { missedDays, weather: "rain" };
  }
  return { missedDays, weather: "heavy_rain" };
}

export function computeUpdatedStreak(
  lastStudyDate: string | null,
  todayDate: string,
  currentStreak: number,
  freezesRemaining: number,
  lastFreezeResetWeek: string | null
): {
  nextStreak: number;
  freezesRemaining: number;
  lastFreezeResetWeek: string;
  usedFreeze: boolean;
} {
  const currentWeek = getIsoWeekKey(todayDate);
  let freezes = lastFreezeResetWeek === currentWeek ? freezesRemaining : 1;

  if (!lastStudyDate) {
    return {
      nextStreak: 1,
      freezesRemaining: freezes,
      lastFreezeResetWeek: currentWeek,
      usedFreeze: false,
    };
  }

  const delta = diffDays(lastStudyDate, todayDate);
  if (delta <= 0) {
    return {
      nextStreak: Math.max(1, currentStreak),
      freezesRemaining: freezes,
      lastFreezeResetWeek: currentWeek,
      usedFreeze: false,
    };
  }

  if (delta === 1) {
    return {
      nextStreak: currentStreak + 1,
      freezesRemaining: freezes,
      lastFreezeResetWeek: currentWeek,
      usedFreeze: false,
    };
  }

  if (delta === 2 && freezes > 0) {
    freezes -= 1;
    return {
      nextStreak: currentStreak + 1,
      freezesRemaining: freezes,
      lastFreezeResetWeek: currentWeek,
      usedFreeze: true,
    };
  }

  return {
    nextStreak: 1,
    freezesRemaining: freezes,
    lastFreezeResetWeek: currentWeek,
    usedFreeze: false,
  };
}

export function calculateStreakBonus(baseXp: number, streakDays: number): {
  percent: number;
  xp: number;
} {
  if (baseXp <= 0 || streakDays <= 1) {
    return { percent: 0, xp: 0 };
  }
  const percent = Math.min(25, (streakDays - 1) * 5);
  return {
    percent,
    xp: Math.round((baseXp * percent) / 100),
  };
}

export function calculateSessionRewards(
  input: SessionRewardInput,
  rng: () => number = Math.random
): SessionRewardResult {
  const baseXp = calculateBaseXp(input.effectiveMinutes);
  const subjectBonus =
    baseXp > 0
      ? calculateSubjectBonus(input.uniqueSubjectCount)
      : { xp: 0, label: "Chưa đạt tối thiểu 15 phút" };

  const streakUpdate =
    baseXp > 0
      ? computeUpdatedStreak(
          input.lastStudyDate,
          input.todayDate,
          input.currentStreak,
          input.freezesRemaining,
          input.lastFreezeResetWeek
        )
      : {
          nextStreak: input.currentStreak,
          freezesRemaining: input.freezesRemaining,
          lastFreezeResetWeek: input.lastFreezeResetWeek ?? getIsoWeekKey(input.todayDate),
          usedFreeze: false,
        };

  const streakBonus = calculateStreakBonus(baseXp, streakUpdate.nextStreak);
  const goldenOdds =
    baseXp > 0
      ? calculateGoldenFruitChance(input.effectiveMinutes, input.goldenPityMisses)
      : { eligible: false, baseChance: 0, pityBonus: 0, totalChance: 0 };

  let goldenTriggered = false;
  let nextPityMisses = input.goldenPityMisses;

  if (goldenOdds.eligible) {
    goldenTriggered = rng() < goldenOdds.totalChance;
    nextPityMisses = goldenTriggered ? 0 : input.goldenPityMisses + 1;
  }

  const multiplier = goldenTriggered ? 2 : 1;
  const totalXp = (baseXp + subjectBonus.xp) * multiplier + streakBonus.xp;

  return {
    effectiveMinutes: input.effectiveMinutes,
    baseXp,
    subjectBonusXp: subjectBonus.xp,
    subjectQuestLabel: subjectBonus.label,
    streakDays: streakUpdate.nextStreak,
    streakPercent: streakBonus.percent,
    streakBonusXp: streakBonus.xp,
    freezesRemaining: streakUpdate.freezesRemaining,
    lastFreezeResetWeek: streakUpdate.lastFreezeResetWeek,
    usedFreeze: streakUpdate.usedFreeze,
    goldenChance: goldenOdds.totalChance,
    goldenBaseChance: goldenOdds.baseChance,
    goldenPityBonus: goldenOdds.pityBonus,
    goldenTriggered,
    nextPityMisses,
    totalXp,
  };
}

export function applyXpToPlant(
  speciesId: string,
  currentXp: number,
  earnedXp: number
): {
  newXp: number;
  level: number;
  stageName: string;
  reachedMax: boolean;
  overflowXp: number;
} {
  const species = getSpeciesById(speciesId);
  const rawTotal = Math.max(0, currentXp) + Math.max(0, earnedXp);
  const reachedMax = rawTotal >= species.xpRequired;
  const newXp = reachedMax ? species.xpRequired : rawTotal;
  const overflowXp = reachedMax ? rawTotal - species.xpRequired : 0;
  const stage = getPlantStageInfo(species, newXp);

  return {
    newXp,
    level: stage.level,
    stageName: stage.stageName,
    reachedMax,
    overflowXp,
  };
}
