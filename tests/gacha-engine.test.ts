import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  ANIME_CHARACTERS,
  BIOME_CATALOG,
  getCatalogItemById,
  getCompanionStageInfo,
  getEffectiveFlightProfile,
} from "@/lib/catalog";
import {
  GACHA_PITY_SR_LIMIT,
  GACHA_PITY_SSR_HARD,
  calculateStudyHourOrbs,
  computeXpDistribution,
  rollGacha,
} from "@/lib/gacha-engine";
import { PLANT_CATALOG } from "@/lib/plants";
import { resolveCharacterGlb } from "@/lib/scene3d/animeCharacterFactory";
import {
  computeGroundCompanionSlots,
  isReservedGardenLandmark,
} from "@/lib/scene3d/worldLayout";

describe("gacha-engine & anime catalog", () => {
  it("always guarantees starter tree on tutorial pull", () => {
    const out = rollGacha({
      isTutorial: true,
      ownedIds: ["cloud-meadow"],
      pitySr: 0,
      pitySsr: 0,
      rng: () => 0.99,
    });
    expect(out.item.id).toBe("thong-xanh");
    expect(out.item.category).toBe("tree");
    expect(out.isNew).toBe(true);
  });

  it("enforces SR hard pity at 5 and SSR hard pity at 20", () => {
    const srPity = rollGacha({
      isTutorial: false,
      ownedIds: ["cloud-meadow", "thong-xanh"],
      pitySr: GACHA_PITY_SR_LIMIT - 1,
      pitySsr: 2,
      rng: () => 0.99,
    });
    expect(["SR", "SSR"]).toContain(srPity.rarity);
    expect(srPity.nextPitySr).toBe(0);

    const ssrPity = rollGacha({
      isTutorial: false,
      ownedIds: ["cloud-meadow", "thong-xanh"],
      pitySr: 1,
      pitySsr: GACHA_PITY_SSR_HARD - 1,
      rng: () => 0.99,
    });
    expect(ssrPity.rarity).toBe("SSR");
    expect(ssrPity.nextPitySsr).toBe(0);
  });

  it("awards 1 bonus Gacha Orb per 5 hours (300 minutes) of study", () => {
    expect(calculateStudyHourOrbs(299, 0)).toEqual({ earnedOrbs: 0, nextMilestones: 0 });
    expect(calculateStudyHourOrbs(300, 0)).toEqual({ earnedOrbs: 1, nextMilestones: 1 });
    expect(calculateStudyHourOrbs(650, 1)).toEqual({ earnedOrbs: 1, nextMilestones: 2 });
    expect(calculateStudyHourOrbs(905, 1)).toEqual({ earnedOrbs: 2, nextMilestones: 3 });
  });

  it("includes all 10 articulated anime characters, 5 stages each, and Charizard Lv5 branches", () => {
    const ids = new Set(ANIME_CHARACTERS.map((c) => c.id));
    for (const required of [
      "goku",
      "luffy",
      "doraemon",
      "pikachu",
      "charizard",
      "ichigo",
      "asta",
      "naruto",
      "gojo",
      "tanjiro",
    ]) {
      expect(ids.has(required)).toBe(true);
      const item = getCatalogItemById(required);
      expect(item.stages).toHaveLength(5);
      expect(item.finisherName).toBeTruthy();
    }

    const goku = getCatalogItemById("goku");
    expect(goku.stages.map((s) => s.name)).toEqual([
      "Super Saiyan 1",
      "Super Saiyan 3",
      "Super Saiyan God",
      "Super Saiyan Blue",
      "Ultra Instinct",
    ]);

    const charizard = getCatalogItemById("charizard");
    expect(charizard.hasLevel5Branch).toBe(true);
    expect(charizard.level5Branches?.map((b) => b.id)).toEqual([
      "mega-x",
      "mega-y",
      "gigantamax",
    ]);
    const megaXStage = getCompanionStageInfo(charizard, charizard.xpRequired, "mega-x");
    expect(megaXStage.level).toBe(5);
    expect(megaXStage.stageName).toBe("Mega Charizard X");

    expect(BIOME_CATALOG.length).toBe(5);
  });

  it("uses only valid @dgreenheck/ez-tree presets for every ez-tree species", () => {
    const presetsFile = path.join(
      process.cwd(),
      "node_modules",
      "@dgreenheck",
      "ez-tree",
      "src",
      "lib",
      "presets",
      "index.js"
    );
    const source = fs.readFileSync(presetsFile, "utf8");
    const validPresets = new Set<string>();
    const keyRegex = /'([^']+)':/g;
    for (const match of source.matchAll(keyRegex)) {
      validPresets.add(match[1]);
    }
    expect(validPresets.size).toBeGreaterThan(10);

    for (const species of PLANT_CATALOG) {
      if (species.modelSource.engine === "ez-tree") {
        expect(validPresets.has(species.modelSource.preset)).toBe(true);
      }
    }
  });

  it("bundles offline Draco decoders and valid GLB files for all 10 anime characters & stages", () => {
    const dracoDir = path.join(process.cwd(), "public", "draco");
    for (const file of ["draco_decoder.js", "draco_decoder.wasm", "draco_wasm_wrapper.js"]) {
      const p = path.join(dracoDir, file);
      expect(fs.existsSync(p)).toBe(true);
      expect(fs.statSync(p).size).toBeGreaterThan(10_000);
    }

    for (const char of ANIME_CHARACTERS) {
      for (const lv of [1, 2, 3, 4, 5]) {
        const branches =
          char.id === "charizard" && lv === 5
            ? (["mega-x", "mega-y", "gigantamax"] as const)
            : ([null] as const);
        for (const branch of branches) {
          const spec = resolveCharacterGlb(char.id, lv, branch);
          const absGlb = path.join(process.cwd(), "public", spec.url.replace(/^\//, ""));
          expect(fs.existsSync(absGlb), `Missing GLB ${absGlb}`).toBe(true);
          const head = fs.readFileSync(absGlb).subarray(0, 4).toString("ascii");
          expect(head).toBe("glTF");
        }
      }
    }
  });

  it("assigns accurate sky flight profiles per character, evolution level, and Charizard branch", () => {
    const goku = getCatalogItemById("goku");
    const doraemon = getCatalogItemById("doraemon");
    const charizard = getCatalogItemById("charizard");
    const luffy = getCatalogItemById("luffy");
    const pikachu = getCatalogItemById("pikachu");

    expect(getEffectiveFlightProfile(goku, 1)?.mode).toBe("sky-orbit");
    expect(getEffectiveFlightProfile(doraemon, 1)?.mode).toBe("sky-orbit");
    expect(getEffectiveFlightProfile(pikachu, 5)).toBeNull();

    // Charizard: Lv1-3 grounded, Lv4/Mega X/Mega Y flying, Gigantamax grounded
    expect(getEffectiveFlightProfile(charizard, 2)).toBeNull();
    expect(getEffectiveFlightProfile(charizard, 4)?.mode).toBe("sky-orbit");
    expect(getEffectiveFlightProfile(charizard, 5, "mega-x")?.mode).toBe("sky-orbit");
    expect(getEffectiveFlightProfile(charizard, 5, "mega-y")?.mode).toBe("sky-orbit");
    expect(getEffectiveFlightProfile(charizard, 5, "gigantamax")).toBeNull();

    // Luffy flies only at Gear 5
    expect(getEffectiveFlightProfile(luffy, 4)).toBeNull();
    expect(getEffectiveFlightProfile(luffy, 5)?.mode).toBe("sky-hover");
  });

  it("distributes XP in both focus mode and split mode across non-max unlocked models", () => {
    const items = [
      {
        itemId: "goku",
        category: "character" as const,
        stars: 1,
        xp: 100,
        xpRequired: 2000,
        level: 1,
        evolutionBranch: null,
      },
      {
        itemId: "luffy",
        category: "character" as const,
        stars: 3, // +10% Resonance bonus
        xp: 0,
        xpRequired: 2000,
        level: 1,
        evolutionBranch: null,
      },
      {
        itemId: "thong-xanh",
        category: "tree" as const,
        stars: 1,
        xp: 1000,
        xpRequired: 1000, // already maxed, skipped in split when others are non-max
        level: 5,
        evolutionBranch: null,
      },
      {
        itemId: "cloud-meadow",
        category: "biome" as const,
        stars: 1,
        xp: 0,
        xpRequired: 0,
        level: 1,
        evolutionBranch: null,
      },
    ];

    const focusRes = computeXpDistribution(items, 100, "focus", "luffy", "goku");
    expect(focusRes).toHaveLength(1);
    expect(focusRes[0].itemId).toBe("luffy");
    expect(focusRes[0].xpAdded).toBe(110); // 100 * 1.10 (3 stars)

    const splitRes = computeXpDistribution(items, 101, "split", null, "goku");
    expect(splitRes.map((r) => r.itemId)).toEqual(["goku", "luffy"]);
    expect(splitRes[0].xpAdded).toBe(51); // active companion gets remainder +1
    expect(splitRes[1].xpAdded).toBe(55); // 50 * 1.10 = 55
  });

  it("places ground companions in unobstructed foreground clearing slots away from pond, bench, and lanterns", () => {
    const slots = computeGroundCompanionSlots(6);
    expect(slots).toHaveLength(6);
    expect(slots[0].x).toBeGreaterThan(2.5);
    expect(slots[1].x).toBeLessThan(-2.5);
    for (const s of slots) {
      expect(isReservedGardenLandmark(s.x, s.z)).toBe(false);
    }
  });
});
