export type PlantKind = "tree" | "flower";
export type PlantRarity = "common" | "rare" | "legendary";
export type GardenMode = "trees" | "flowers" | "mixed";

export type PlantModelSource =
  | {
      engine: "ez-tree";
      preset: string;
      leafTint: number;
      barkTint?: number;
      seedOffset: number;
    }
  | {
      engine: "gltf";
      url: string;
      baseScale: number;
    }
  | {
      engine: "procedural-flower";
      flowerStyle: "rose" | "lotus" | "sunflower" | "lavender";
    };

export interface PlantSpecies {
  id: string;
  name: string;
  latinName: string;
  kind: PlantKind;
  rarity: PlantRarity;
  xpRequired: number;
  description: string;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    trunk: string;
  };
  modelSource: PlantModelSource;
}

export const PLANT_CATALOG: PlantSpecies[] = [
  {
    id: "thong-xanh",
    name: "Thông Xanh",
    latinName: "Pinus sylvestris",
    kind: "tree",
    rarity: "common",
    xpRequired: 1000,
    description: "Tán kim xanh bền bỉ qua bốn mùa, tượng trưng cho kỷ luật học tập mỗi ngày.",
    palette: { primary: "#1E6B45", secondary: "#2E8B57", accent: "#74C69D", trunk: "#6B4423" },
    modelSource: {
      engine: "ez-tree",
      preset: "Pine Medium",
      leafTint: 0x5c9e52,
      seedOffset: 101,
    },
  },
  {
    id: "soi-co-thu",
    name: "Sồi Cổ Thụ",
    latinName: "Quercus robur",
    kind: "tree",
    rarity: "common",
    xpRequired: 1000,
    description: "Thân gỗ vững chãi với tán lá rộng, lưu giữ nền tảng kiến thức sâu rộng.",
    palette: { primary: "#2D6A4F", secondary: "#40916C", accent: "#95D5B2", trunk: "#5C3A21" },
    modelSource: {
      engine: "ez-tree",
      preset: "Oak Medium",
      leafTint: 0x67a84f,
      seedOffset: 202,
    },
  },
  {
    id: "phong-do",
    name: "Phong Đỏ",
    latinName: "Acer palmatum",
    kind: "tree",
    rarity: "common",
    xpRequired: 1000,
    description: "Lá phong chuyển sắc ấm áp khi bạn tích lũy đủ từng trang ghi chép.",
    palette: { primary: "#C84B31", secondary: "#E07A5F", accent: "#F2CC8F", trunk: "#5B3B2A" },
    modelSource: {
      engine: "ez-tree",
      preset: "Ash Medium",
      leafTint: 0xd95a38,
      seedOffset: 303,
    },
  },
  {
    id: "tan-bi-xanh",
    name: "Tần Bì Xanh",
    latinName: "Fraxinus excelsior",
    kind: "tree",
    rarity: "common",
    xpRequired: 1000,
    description: "Tán lá thanh cao vươn thẳng đón nắng sớm trong khu vườn tĩnh lặng.",
    palette: { primary: "#2E7D4F", secondary: "#4E9F6E", accent: "#A7DFB9", trunk: "#6B4E37" },
    modelSource: {
      engine: "ez-tree",
      preset: "Ash Large",
      leafTint: 0x4b9954,
      seedOffset: 404,
    },
  },
  {
    id: "bach-duong",
    name: "Bạch Dương Trắng",
    latinName: "Populus tremula",
    kind: "tree",
    rarity: "common",
    xpRequired: 1000,
    description: "Thân vỏ trắng bạc nổi bật cùng những tán lá rung rinh trước từng cơn gió.",
    palette: { primary: "#58A85C", secondary: "#7FC97F", accent: "#D5EFC8", trunk: "#D2CDC2" },
    modelSource: {
      engine: "ez-tree",
      preset: "Aspen Medium",
      leafTint: 0x77b855,
      seedOffset: 505,
    },
  },
  {
    id: "anh-dao-nui",
    name: "Anh Đào Núi",
    latinName: "Prunus serrulata",
    kind: "tree",
    rarity: "rare",
    xpRequired: 1400,
    description: "Nở hoa hồng phấn rực rỡ khi vượt qua các buổi ôn tập dài bền bỉ.",
    palette: { primary: "#D96B8A", secondary: "#F29CB8", accent: "#FDE2EC", trunk: "#5E433B" },
    modelSource: {
      engine: "ez-tree",
      preset: "Oak Small",
      leafTint: 0xf4a0b8,
      seedOffset: 606,
    },
  },
  {
    id: "bach-qua-vang",
    name: "Bạch Quả Vàng",
    latinName: "Ginkgo biloba",
    kind: "tree",
    rarity: "rare",
    xpRequired: 1400,
    description: "Tán lá ánh vàng rực rỡ, biểu tượng của trí nhớ bền lâu qua năm tháng.",
    palette: { primary: "#D49B1A", secondary: "#F0B93A", accent: "#FCE588", trunk: "#6E5233" },
    modelSource: {
      engine: "ez-tree",
      preset: "Aspen Large",
      leafTint: 0xe8b923,
      seedOffset: 707,
    },
  },
  {
    id: "cay-may-co-thu",
    name: "Cây Mây Cổ Thụ",
    latinName: "Nubila arboris",
    kind: "tree",
    rarity: "legendary",
    xpRequired: 2000,
    description: "Loài cây huyền thoại mang tán ngọc lục bảo phát sáng cùng trái vàng.",
    palette: { primary: "#145A4A", secondary: "#289672", accent: "#F5B731", trunk: "#4A3525" },
    modelSource: {
      engine: "ez-tree",
      preset: "Oak Large",
      leafTint: 0x269c76,
      seedOffset: 808,
    },
  },
  {
    id: "huong-duong",
    name: "Cúc Hướng Dương",
    latinName: "Gazania rigens",
    kind: "flower",
    rarity: "common",
    xpRequired: 1000,
    description: "Cánh hoa rực rỡ luôn hướng nắng, tiếp năng lượng cho mỗi buổi học sáng sớm.",
    palette: { primary: "#E5A100", secondary: "#F7C531", accent: "#5C3D1E", trunk: "#2D7A47" },
    modelSource: {
      engine: "gltf",
      url: "/models/flower_gazania/flower_gazania_1k.gltf",
      baseScale: 3.4,
    },
  },
  {
    id: "oai-huong",
    name: "Dừa Cạn Tím",
    latinName: "Vinca major",
    kind: "flower",
    rarity: "common",
    xpRequired: 1000,
    description: "Sắc tím dịu nhẹ giúp giữ sự tập trung tĩnh lặng trong từng giờ tự học.",
    palette: { primary: "#7454A6", secondary: "#9B7EDE", accent: "#D5C6FA", trunk: "#357A52" },
    modelSource: {
      engine: "gltf",
      url: "/models/periwinkle_plant/periwinkle_plant_1k.gltf",
      baseScale: 3.2,
    },
  },
  {
    id: "cuc-hoa-mi",
    name: "Cúc Vàng Thảo Nguyên",
    latinName: "Ursinia anthemoides",
    kind: "flower",
    rarity: "common",
    xpRequired: 1000,
    description: "Khóm hoa thảo nguyên nở rộ, hợp cho nhịp học đều đặn mỗi ngày.",
    palette: { primary: "#5B8E7D", secondary: "#F8FAF8", accent: "#F4B41A", trunk: "#2E7D4F" },
    modelSource: {
      engine: "gltf",
      url: "/models/flower_ursinia/flower_ursinia_1k.gltf",
      baseScale: 3.4,
    },
  },
  {
    id: "sen-trang",
    name: "Hồng Môn Ngọc",
    latinName: "Anthurium andraeanum",
    kind: "flower",
    rarity: "rare",
    xpRequired: 1400,
    description: "Thanh khiết và điềm tĩnh, nở hoa khi bạn giữ vững sự tập trung sâu.",
    palette: { primary: "#D87A9E", secondary: "#F9ECF1", accent: "#F2C14E", trunk: "#256D4B" },
    modelSource: {
      engine: "gltf",
      url: "/models/anthurium_botany_01/anthurium_botany_01_1k.gltf",
      baseScale: 3.0,
    },
  },
  {
    id: "phong-lan-may",
    name: "Bồ Công Anh Mây",
    latinName: "Taraxacum officinale",
    kind: "flower",
    rarity: "rare",
    xpRequired: 1400,
    description: "Cánh hoa mềm mại nhẹ tựa mây, phần thưởng xứng đáng cho chuỗi ngày kiên trì.",
    palette: { primary: "#8B5FBF", secondary: "#E3CEF8", accent: "#F4A261", trunk: "#2B6F4A" },
    modelSource: {
      engine: "gltf",
      url: "/models/dandelion_01/dandelion_01_1k.gltf",
      baseScale: 3.6,
    },
  },
  {
    id: "luu-ly-tinh-tu",
    name: "Lưu Ly Tinh Tú",
    latinName: "Heliophila coronopifolia",
    kind: "flower",
    rarity: "legendary",
    xpRequired: 2000,
    description: "Đóa hoa huyền thoại sắc lam thanh thoát, biểu trưng cho người học bền bỉ.",
    palette: { primary: "#1D5B9B", secondary: "#5FA8E8", accent: "#F5B731", trunk: "#1E6B45" },
    modelSource: {
      engine: "gltf",
      url: "/models/flower_heliophila/flower_heliophila_1k.gltf",
      baseScale: 3.4,
    },
  },
  {
    id: "tu-dang-tim",
    name: "Tử Đằng Tím",
    latinName: "Wisteria sinensis",
    kind: "tree",
    rarity: "rare",
    xpRequired: 1400,
    description: "Chuỗi hoa tím rủ xuống như thác mây, tỏa hương dịu cho giờ học đêm khuya.",
    palette: { primary: "#7E57C2", secondary: "#B39DDB", accent: "#EDE7F6", trunk: "#5D4037" },
    modelSource: {
      engine: "ez-tree",
      preset: "Ash Medium",
      leafTint: 0x9575cd,
      barkTint: 0x5d4037,
      seedOffset: 909,
    },
  },
  {
    id: "bao-thu-baobab",
    name: "Bảo Thụ Baobab",
    latinName: "Adansonia digitata",
    kind: "tree",
    rarity: "rare",
    xpRequired: 1400,
    description: "Thân cổ thụ khổng lồ tích trữ tri thức bền bỉ qua mọi mùa nắng mưa.",
    palette: { primary: "#3E7B4F", secondary: "#7BB661", accent: "#E9C46A", trunk: "#7D5A44" },
    modelSource: {
      engine: "ez-tree",
      preset: "Oak Large",
      leafTint: 0x6ba349,
      barkTint: 0x8a694e,
      seedOffset: 1010,
    },
  },
  {
    id: "pha-le-tuyet",
    name: "Cây Pha Lê Tuyết",
    latinName: "Crystallum borealis",
    kind: "tree",
    rarity: "legendary",
    xpRequired: 2000,
    description: "Tán băng ngọc phản chiếu ánh cực quang, dành cho người đạt kỷ luật thép.",
    palette: { primary: "#228BE6", secondary: "#74C0FC", accent: "#E7F5FF", trunk: "#4C6EF5" },
    modelSource: {
      engine: "ez-tree",
      preset: "Pine Large",
      leafTint: 0x74c0fc,
      barkTint: 0x5c7cfa,
      seedOffset: 1111,
    },
  },
  {
    id: "den-long-ma-thuat",
    name: "Cây Đèn Lồng Ma Thuật",
    latinName: "Physalis arboris",
    kind: "tree",
    rarity: "legendary",
    xpRequired: 2000,
    description: "Mỗi nhành cây tỏa sáng như ngọn đèn lồng dẫn lối giữa khu rừng đêm.",
    palette: { primary: "#E67700", secondary: "#FFA94D", accent: "#FFE066", trunk: "#4E342E" },
    modelSource: {
      engine: "ez-tree",
      preset: "Ash Large",
      leafTint: 0xffa94d,
      seedOffset: 1212,
    },
  },
  {
    id: "hoa-hong-do",
    name: "Hoa Hồng Nhung",
    latinName: "Rosa gallica",
    kind: "flower",
    rarity: "rare",
    xpRequired: 1400,
    description: "Nhiều lớp cánh đỏ nhung 3D xoắn ốc, biểu tượng của đam mê học hỏi.",
    palette: { primary: "#C92A2A", secondary: "#F06595", accent: "#FFE3E3", trunk: "#2B8A3E" },
    modelSource: {
      engine: "procedural-flower",
      flowerStyle: "rose",
    },
  },
  {
    id: "hoa-sen-ho",
    name: "Hoa Sen Ngọc",
    latinName: "Nelumbo nucifera",
    kind: "flower",
    rarity: "legendary",
    xpRequired: 2000,
    description: "Đài sen thanh cao nở từng lớp cánh hồng phấn và nhụy vàng rực sáng.",
    palette: { primary: "#E64980", secondary: "#FCC2D7", accent: "#FFD43B", trunk: "#2F9E44" },
    modelSource: {
      engine: "procedural-flower",
      flowerStyle: "lotus",
    },
  },
  {
    id: "hoa-huong-duong",
    name: "Hoa Hướng Dương Mặt Trời",
    latinName: "Helianthus annuus",
    kind: "flower",
    rarity: "common",
    xpRequired: 1000,
    description: "Đóa hoa vàng rực vươn cao đón nắng mai suốt từng phiên học tập.",
    palette: { primary: "#F59F00", secondary: "#FFE066", accent: "#5C3D2E", trunk: "#37B24D" },
    modelSource: {
      engine: "procedural-flower",
      flowerStyle: "sunflower",
    },
  },
  {
    id: "hoa-oai-huong",
    name: "Hoa Oải Hương Tím",
    latinName: "Lavandula angustifolia",
    kind: "flower",
    rarity: "rare",
    xpRequired: 1400,
    description: "Bụi hoa tím biếc đung đưa trong gió giúp tâm trí an yên sâu sắc.",
    palette: { primary: "#7048E8", secondary: "#B197FC", accent: "#E5DBFF", trunk: "#2B8A3E" },
    modelSource: {
      engine: "procedural-flower",
      flowerStyle: "lavender",
    },
  },
];

export const SPECIES_BY_ID = new Map<string, PlantSpecies>(
  PLANT_CATALOG.map((species) => [species.id, species])
);

export function getSpeciesById(id: string): PlantSpecies {
  return SPECIES_BY_ID.get(id) ?? PLANT_CATALOG[0];
}

export function getStageThresholds(xpRequired: number): [number, number, number, number, number] {
  return [
    0,
    Math.round(xpRequired * 0.1),
    Math.round(xpRequired * 0.25),
    Math.round(xpRequired * 0.45),
    Math.round(xpRequired * 0.7),
  ];
}

export function getPlantStageInfo(species: PlantSpecies, xp: number): {
  level: number;
  stageName: string;
  currentThreshold: number;
  nextThreshold: number;
  progressPercent: number;
  isMax: boolean;
} {
  const thresholds = getStageThresholds(species.xpRequired);
  const clampedXp = Math.max(0, Math.min(xp, species.xpRequired));

  if (clampedXp >= species.xpRequired) {
    return {
      level: 5,
      stageName: species.kind === "flower" ? "Nở hoa rực rỡ" : "Tán rộng tối đa",
      currentThreshold: thresholds[4],
      nextThreshold: species.xpRequired,
      progressPercent: 100,
      isMax: true,
    };
  }

  let level = 1;
  for (let i = 1; i < thresholds.length; i++) {
    if (clampedXp >= thresholds[i]) {
      level = i + 1;
    }
  }

  const stageNames =
    species.kind === "flower"
      ? ["Hạt giống", "Mầm xanh", "Ra nụ", "Chớm nở", "Nở hoa rực rỡ"]
      : ["Hạt mầm", "Chồi non", "Cây con", "Trưởng thành", "Tán rộng tối đa"];

  const currentThreshold = thresholds[level - 1];
  const nextThreshold = level === 5 ? species.xpRequired : thresholds[level];
  const progressPercent = Math.min(100, Math.round((clampedXp / species.xpRequired) * 100));

  return {
    level,
    stageName: stageNames[level - 1],
    currentThreshold,
    nextThreshold,
    progressPercent,
    isMax: false,
  };
}

export function pickSeedPackChoices(
  mode: GardenMode,
  ownedSpeciesIds: string[],
  hasGoldenBoost: boolean,
  rng: () => number = Math.random
): PlantSpecies[] {
  const poolByMode = PLANT_CATALOG.filter((s) => {
    if (mode === "trees") return s.kind === "tree";
    if (mode === "flowers") return s.kind === "flower";
    return true;
  });

  const matureCount = ownedSpeciesIds.length;
  const eligible = poolByMode.filter((s) => {
    if (s.rarity === "common") return true;
    if (s.rarity === "rare") return matureCount >= 1 || hasGoldenBoost;
    return matureCount >= 3 || hasGoldenBoost;
  });

  const sourcePool = eligible.length >= 3 ? eligible : poolByMode;
  const ownedSet = new Set(ownedSpeciesIds);
  const unowned = sourcePool.filter((s) => !ownedSet.has(s.id));
  const owned = sourcePool.filter((s) => ownedSet.has(s.id));

  const shuffle = <T>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const ordered = [...shuffle(unowned), ...shuffle(owned)];
  const picks: PlantSpecies[] = [];
  const seen = new Set<string>();
  for (const candidate of ordered) {
    if (!seen.has(candidate.id)) {
      seen.add(candidate.id);
      picks.push(candidate);
      if (picks.length === 3) break;
    }
  }
  return picks;
}
