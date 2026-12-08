import { describe, it, expect } from "vitest";
import {
  applyXpToPlant,
  calculateBaseXp,
  calculateGoldenFruitChance,
  calculateSessionRewards,
  calculateSubjectBonus,
  computeStreakWeather,
  computeUpdatedStreak,
} from "@/lib/xp-engine";
import { PLANT_CATALOG, pickSeedPackChoices } from "@/lib/plants";

describe("xp-engine", () => {
  it("calculates minute-accurate XP with 15m min and 10h cap", () => {
    expect(calculateBaseXp(0)).toBe(0);
    expect(calculateBaseXp(14)).toBe(0);
    expect(calculateBaseXp(15)).toBe(25);
    expect(calculateBaseXp(60)).toBe(100);
    expect(calculateBaseXp(90)).toBe(150);
    expect(calculateBaseXp(600)).toBe(1000);
    expect(calculateBaseXp(900)).toBe(1000);
  });

  it("awards optional subject quest bonuses capped at 3+ subjects", () => {
    expect(calculateSubjectBonus(1).xp).toBe(0);
    expect(calculateSubjectBonus(2).xp).toBe(40);
    expect(calculateSubjectBonus(3).xp).toBe(90);
    expect(calculateSubjectBonus(6).xp).toBe(90);
  });

  it("computes golden fruit odds: 0% < 3h, 20% at 3h, +10%/hr cap 80%, +15% pity", () => {
    expect(calculateGoldenFruitChance(179, 0)).toEqual({
      eligible: false,
      baseChance: 0,
      pityBonus: 0,
      totalChance: 0,
    });

    expect(calculateGoldenFruitChance(180, 0).totalChance).toBe(0.2);
    expect(calculateGoldenFruitChance(239, 0).totalChance).toBe(0.2);
    expect(calculateGoldenFruitChance(240, 0).totalChance).toBe(0.3);
    expect(calculateGoldenFruitChance(540, 0).baseChance).toBe(0.8);
    expect(calculateGoldenFruitChance(600, 0).baseChance).toBe(0.8);
    expect(calculateGoldenFruitChance(180, 2).totalChance).toBe(0.35);
    expect(calculateGoldenFruitChance(540, 2).totalChance).toBe(0.95);
  });

  it("doubles base + subject XP when Golden Fruit triggers", () => {
    const triggered = calculateSessionRewards(
      {
        effectiveMinutes: 180,
        uniqueSubjectCount: 2,
        lastStudyDate: null,
        todayDate: "2026-12-07",
        currentStreak: 0,
        freezesRemaining: 1,
        lastFreezeResetWeek: null,
        goldenPityMisses: 0,
      },
      () => 0.05 // < 0.20 => triggers
    );
    expect(triggered.goldenTriggered).toBe(true);
    expect(triggered.baseXp).toBe(300);
    expect(triggered.subjectBonusXp).toBe(40);
    expect(triggered.totalXp).toBe((300 + 40) * 2);
    expect(triggered.nextPityMisses).toBe(0);

    const missed = calculateSessionRewards(
      {
        effectiveMinutes: 180,
        uniqueSubjectCount: 2,
        lastStudyDate: null,
        todayDate: "2026-12-07",
        currentStreak: 0,
        freezesRemaining: 1,
        lastFreezeResetWeek: null,
        goldenPityMisses: 1,
      },
      () => 0.99
    );
    expect(missed.goldenTriggered).toBe(false);
    expect(missed.totalXp).toBe(340);
    expect(missed.nextPityMisses).toBe(2);
  });

  it("handles gentle streak with weekly freeze and overflow XP across max level", () => {
    const streakUsedFreeze = computeUpdatedStreak("2026-12-05", "2026-12-07", 4, 1, "2026-W49");
    expect(streakUsedFreeze.nextStreak).toBe(5);
    expect(streakUsedFreeze.usedFreeze).toBe(true);
    expect(streakUsedFreeze.freezesRemaining).toBe(0);

    const applied = applyXpToPlant("thong-xanh", 850, 300);
    expect(applied.reachedMax).toBe(true);
    expect(applied.newXp).toBe(1000);
    expect(applied.level).toBe(5);
    expect(applied.overflowXp).toBe(150);
  });

  it("filters seed pack choices according to garden mode and provides >= 10 distinct species", () => {
    expect(PLANT_CATALOG.length).toBeGreaterThanOrEqual(10);

    const onlyTrees = pickSeedPackChoices("trees", [], false, () => 0.2);
    expect(onlyTrees).toHaveLength(3);
    expect(onlyTrees.every((p) => p.kind === "tree")).toBe(true);

    const onlyFlowers = pickSeedPackChoices("flowers", [], false, () => 0.2);
    expect(onlyFlowers).toHaveLength(3);
    expect(onlyFlowers.every((p) => p.kind === "flower")).toBe(true);
  });

  it("derives streak weather cleanly: clear when active, escalating drizzle/rain/heavy_rain on missed days", () => {
    expect(computeStreakWeather(null, "2026-12-07")).toEqual({ missedDays: 0, weather: "clear" });
    expect(computeStreakWeather("2026-12-07", "2026-12-07")).toEqual({ missedDays: 0, weather: "clear" });
    expect(computeStreakWeather("2026-12-06", "2026-12-07")).toEqual({ missedDays: 0, weather: "clear" });
    expect(computeStreakWeather("2026-12-05", "2026-12-07")).toEqual({ missedDays: 1, weather: "drizzle" });
    expect(computeStreakWeather("2026-12-04", "2026-12-07")).toEqual({ missedDays: 2, weather: "rain" });
    expect(computeStreakWeather("2026-12-03", "2026-12-07")).toEqual({ missedDays: 3, weather: "rain" });
    expect(computeStreakWeather("2026-12-02", "2026-12-07")).toEqual({ missedDays: 4, weather: "heavy_rain" });
  });
});
