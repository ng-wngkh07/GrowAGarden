import {
  PLANT_CATALOG,
  type PlantSpecies,
  getPlantStageInfo,
  getStageThresholds,
} from "./plants";

export type CatalogCategory = "character" | "tree" | "flower" | "biome";
export type GachaRarity = "R" | "SR" | "SSR";
export type CharizardBranch = "mega-x" | "mega-y" | "gigantamax";
export type FlightMode = "ground" | "sky-orbit" | "sky-hover";

export interface FlightProfile {
  mode: FlightMode;
  minLevel: number;
  altitude: number;
  orbitRadius: number;
  speed: number;
  bankFactor: number;
}

export interface CatalogStageDef {
  level: 1 | 2 | 3 | 4 | 5;
  name: string;
  description: string;
}

export interface CatalogItem {
  id: string;
  category: CatalogCategory;
  name: string;
  subtitle: string;
  seriesOrOrigin: string;
  rarity: GachaRarity;
  xpRequired: number;
  description: string;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    aura: string;
  };
  stages: CatalogStageDef[];
  finisherName?: string;
  finisherDescription?: string;
  flightProfile?: FlightProfile;
  hasLevel5Branch?: boolean;
  level5Branches?: Array<{
    id: CharizardBranch;
    name: string;
    subtitle: string;
    accent: string;
  }>;
  plantSpecies?: PlantSpecies;
}

export const ANIME_CHARACTERS: CatalogItem[] = [
  {
    id: "goku",
    category: "character",
    name: "Son Goku",
    subtitle: "Chiến Binh Saiyan",
    seriesOrOrigin: "Dragon Ball",
    rarity: "SSR",
    xpRequired: 2000,
    description:
      "Vượt giới hạn bản thân qua từng giờ tập trung để mở khóa các tầng biến hình Saiyan.",
    palette: { primary: "#FF6B00", secondary: "#1D4ED8", accent: "#FACC15", aura: "#38BDF8" },
    finisherName: "Kamehameha 3D",
    finisherDescription:
      "Tụ cầu năng lượng lam rực sáng giữa hai lòng bàn tay và phóng chùm tia xoắn ốc 3D xuyên không gian.",
    flightProfile: {
      mode: "sky-orbit",
      minLevel: 1,
      altitude: 4.1,
      orbitRadius: 7.4,
      speed: 0.22,
      bankFactor: 0.42,
    },
    stages: [
      { level: 1, name: "Super Saiyan 1", description: "Tóc vàng dựng đứng, hào quang ki vàng rực." },
      { level: 2, name: "Super Saiyan 3", description: "Mái tóc vàng dài quá lưng, vòng điện tử khí bao quanh." },
      { level: 3, name: "Super Saiyan 4", description: "Hình thái khỉ vĩ đại nguyên thủy với lông đỏ rực và tóc đen hoang dã." },
      { level: 4, name: "Super Saiyan Blue", description: "Tóc xanh lam phát sáng, kiểm soát khí thần tuyệt đối." },
      { level: 5, name: "Ultra Instinct", description: "Tóc bạc ánh kim cùng hào quang ngân hà vô cực." },
    ],
  },
  {
    id: "luffy",
    category: "character",
    name: "Monkey D. Luffy",
    subtitle: "Vua Hải Tặc Tương Lai",
    seriesOrOrigin: "One Piece",
    rarity: "SSR",
    xpRequired: 2000,
    description:
      "Ý chí tự do bất khuất, khai mở từng Gear cho tới nhịp trống giải phóng Nika.",
    palette: { primary: "#DC2626", secondary: "#FACC15", accent: "#F8FAFC", aura: "#A855F7" },
    finisherName: "Bajrang Gun 3D",
    finisherDescription:
      "Biến hóa Gear 5 Nika, phóng nắm đấm khổng lồ bọc Haki Bá Vương sấm sét đỏ đen giáng xuống 3D.",
    flightProfile: {
      mode: "sky-hover",
      minLevel: 5,
      altitude: 3.4,
      orbitRadius: 5.8,
      speed: 0.18,
      bankFactor: 0.26,
    },
    stages: [
      { level: 1, name: "Gear 1", description: "Trang phục đỏ kinh điển, mũ rơm đặc trưng." },
      { level: 2, name: "Gear 2", description: "Hơi nước hồng bốc lên nóng rực quanh cơ thể." },
      { level: 3, name: "Gear 3", description: "Cánh tay khổng lồ hóa khí thế áp đảo." },
      { level: 4, name: "Gear 4", description: "Thân hình cơ bắp bọc Haki đen đỏ cùng vòng khói." },
      { level: 5, name: "Gear 5 - Nika Mode", description: "Tóc mây trắng rực rỡ, dải mây thần bao quanh vai." },
    ],
  },
  {
    id: "doraemon",
    category: "character",
    name: "Doraemon",
    subtitle: "Mèo Máy Thế Kỷ 22",
    seriesOrOrigin: "Doraemon",
    rarity: "SR",
    xpRequired: 1400,
    description:
      "Đồng hành học tập với kho bảo bối thần kỳ biến mỗi bài học khó thành hành trình thú vị.",
    palette: { primary: "#0284C7", secondary: "#FFFFFF", accent: "#EF4444", aura: "#38BDF8" },
    finisherName: "Đại Bác Không Khí & Cánh Cửa Thần Kỳ 3D",
    finisherDescription:
      "Mở Cánh Cửa Thần Kỳ 3D rực sáng và phóng vòng xung kích Đại Bác Không Khí kết hợp mưa bảo bối vàng.",
    flightProfile: {
      mode: "sky-orbit",
      minLevel: 1,
      altitude: 3.5,
      orbitRadius: 6.1,
      speed: 0.19,
      bankFactor: 0.28,
    },
    stages: [
      { level: 1, name: "Chong Chóng Tre", description: "Bay lượn nhẹ nhàng với chong chóng tre trên đỉnh đầu." },
      { level: 2, name: "Đèn Pin Phóng To / Thu Nhỏ", description: "Trang bị đèn pin bảo bối phát tia sáng lục lam." },
      { level: 3, name: "Cánh Cửa Thần Kỳ", description: "Cánh cửa hồng không gian đứng sẵn phía sau lưng." },
      { level: 4, name: "Đại Bác Không Khí", description: "Đeo đại bác không khí ở cánh tay, nạp năng lượng xanh." },
      { level: 5, name: "Vòng Bảo Bối Tương Lai", description: "Vòng tròn bảo bối quay 360° với ánh sáng vàng công nghệ." },
    ],
  },
  {
    id: "pikachu",
    category: "character",
    name: "Pikachu",
    subtitle: "Chuột Điện Huyền Thoại",
    seriesOrOrigin: "Pokémon",
    rarity: "SR",
    xpRequired: 1400,
    description:
      "Tích tụ điện năng từ từng phút tập trung, bùng nổ tia sét vàng rực khi đủ cấp.",
    palette: { primary: "#FACC15", secondary: "#92400E", accent: "#EF4444", aura: "#FEF08A" },
    finisherName: "Điện 100.000V (100kV) 3D",
    finisherDescription:
      "Tích cầu sét vàng rực quanh má và phóng loạt cột sét 3D phân nhánh đánh xuống kèm sóng điện từ.",
    flightProfile: {
      mode: "ground",
      minLevel: 99,
      altitude: 0,
      orbitRadius: 0,
      speed: 0,
      bankFactor: 0,
    },
    stages: [
      { level: 1, name: "Pichu Khởi Nguyên", description: "Hình dáng nhỏ nhắn với tia điện tí tách quanh má." },
      { level: 2, name: "Pikachu Chiến Đấu", description: "Đuôi tia sét sắc nét, sẵn sàng bật nhảy." },
      { level: 3, name: "Raichu Điện Quang", description: "Tiến hóa Raichu uy lực với đuôi sét dài phóng điện." },
      { level: 4, name: "Alolan Raichu (Lướt Sét)", description: "Biến thể Alola lướt sóng điện tâm linh bằng đuôi vàng." },
      { level: 5, name: "Gigantamax Pikachu", description: "Phóng đại uy nghi cùng 3 vòng mây bão đỏ quanh đuôi sét." },
    ],
  },
  {
    id: "charizard",
    category: "character",
    name: "Charizard",
    subtitle: "Rồng Lửa Tiến Hóa Nhánh",
    seriesOrOrigin: "Pokémon",
    rarity: "SSR",
    xpRequired: 2000,
    description:
      "Tiến hóa từ Charmander với ngọn lửa đuôi lớn dần; đạt cấp 5 chọn tự do Mega X, Mega Y hoặc Gigantamax.",
    palette: { primary: "#EA580C", secondary: "#FDE047", accent: "#0EA5E9", aura: "#FB923C" },
    finisherName: "Blast Burn / G-Max Wildfire 3D",
    finisherDescription:
      "Phóng xoáy rồng lửa 3D khổng lồ biến sắc xanh lam (Mega X), vàng cam (Mega Y) hoặc bão lửa (Gigantamax).",
    flightProfile: {
      mode: "sky-orbit",
      minLevel: 4,
      altitude: 5.2,
      orbitRadius: 8.8,
      speed: 0.24,
      bankFactor: 0.48,
    },
    hasLevel5Branch: true,
    level5Branches: [
      { id: "mega-x", name: "Mega Charizard X", subtitle: "Thân đen · Lửa xanh lam", accent: "#38BDF8" },
      { id: "mega-y", name: "Mega Charizard Y", subtitle: "Cánh xé gió · Nắng rực", accent: "#F59E0B" },
      { id: "gigantamax", name: "Gigantamax Charizard", subtitle: "Cánh lửa khổng lồ · Bão đỏ", accent: "#EF4444" },
    ],
    stages: [
      { level: 1, name: "Charmander (Lửa Nhỏ)", description: "Thằn lằn lửa nhỏ với ngọn lửa đuôi nhỏ ấm áp." },
      { level: 2, name: "Charmander Ánh Kim (Lửa Lớn)", description: "Sắc vàng ánh kim hiếm có cùng ngọn lửa đuôi bùng to gấp đôi." },
      { level: 3, name: "Charmeleon", description: "Sắc đỏ thẫm hung dũng cùng sừng đầu và lửa đuôi cao." },
      { level: 4, name: "Charizard", description: "Đôi cánh rồng sải rộng uy phong và hơi thở lửa." },
      { level: 5, name: "Tiến Hóa Tối Thượng (X / Y / G-Max)", description: "Tự chọn nhánh Mega X, Mega Y hoặc Gigantamax." },
    ],
  },
  {
    id: "ichigo",
    category: "character",
    name: "Kurosaki Ichigo",
    subtitle: "Thần Chết Thay Thế",
    seriesOrOrigin: "Bleach",
    rarity: "SSR",
    xpRequired: 2000,
    description:
      "Khai phóng Trảm Hồn Đao Zangetsu từ dạng cơ bản qua Bankai, Mặt Nạ Hollow đến True Bankai.",
    palette: { primary: "#18181B", secondary: "#F97316", accent: "#38BDF8", aura: "#DC2626" },
    finisherName: "Getsuga Tenshō 3D",
    finisherDescription:
      "Vung kiếm giải phóng vầng trăng khuyết linh áp 3D khổng lồ càn quét mặt sân.",
    flightProfile: {
      mode: "sky-hover",
      minLevel: 4,
      altitude: 3.2,
      orbitRadius: 6.4,
      speed: 0.2,
      bankFactor: 0.32,
    },
    stages: [
      { level: 1, name: "Shinigami (Zangetsu)", description: "Áo choàng Tử Thần đen và đại đao Zangetsu." },
      { level: 2, name: "Bankai (Tensa Zangetsu)", description: "Áo choàng dài xẻ tà và thanh kiếm đen tốc độ cao." },
      { level: 3, name: "Hollow Mask", description: "Mặt nạ Hollow trắng sọc đỏ cùng linh áp đỏ sẫm." },
      { level: 4, name: "Dangai / Mugetsu", description: "Tóc đen dài, quấn băng đen cùng hào quang tối thượng." },
      { level: 5, name: "True Bankai (Horn of Salvation)", description: "Song đao dung hợp và chiếc sừng trắng rực sáng." },
    ],
  },
  {
    id: "asta",
    category: "character",
    name: "Asta",
    subtitle: "Hiệp Sĩ Phản Ma Pháp",
    seriesOrOrigin: "Black Clover",
    rarity: "SSR",
    xpRequired: 2000,
    description:
      "Không có ma pháp nhưng rèn ý chí thép với thanh đại kiếm Anti-Magic đen đỏ.",
    palette: { primary: "#111827", secondary: "#DC2626", accent: "#E5E7EB", aura: "#EF4444" },
    finisherName: "Black Meteorite / Infinite Slash 3D",
    finisherDescription:
      "Bung đôi cánh ác quỷ Anti-Magic lao thành sao băng đen đỏ và tung nhát chém 3D xé không gian.",
    flightProfile: {
      mode: "sky-hover",
      minLevel: 4,
      altitude: 3.3,
      orbitRadius: 6.6,
      speed: 0.21,
      bankFactor: 0.34,
    },
    stages: [
      { level: 1, name: "Kiếm Diệt Ma", description: "Áo choàng Hắc Bạo Ngưu và thanh đại kiếm gỉ đen." },
      { level: 2, name: "Black Asta (1 Cánh)", description: "Nửa thân phủ Anti-Magic đen đỏ cùng một cánh quỷ." },
      { level: 3, name: "Black Divider", description: "Thanh kiếm mở rộng năng lượng phản ma pháp khổng lồ." },
      { level: 4, name: "Devil Union", description: "Giáp quỷ hợp nhất toàn thân với 2 sừng và 2 cánh." },
      { level: 5, name: "True Devil Union", description: "Giáp tối thượng 4 cánh với hào quang sao đen đỏ." },
    ],
  },
  {
    id: "naruto",
    category: "character",
    name: "Uzumaki Naruto",
    subtitle: "Hokage Đệ Thất",
    seriesOrOrigin: "Naruto",
    rarity: "SSR",
    xpRequired: 2000,
    description:
      "Nhẫn đạo không bao giờ bỏ cuộc, từ Genin tới sức mạnh ánh sáng vàng Baryon Mode.",
    palette: { primary: "#F97316", secondary: "#FACC15", accent: "#1E293B", aura: "#FB923C" },
    finisherName: "Rasenshuriken 3D",
    finisherDescription:
      "Tạo phi tiêu gió xoáy 3D phát sáng rực rỡ, ném ra kích nổ cầu phong ấn chakra khổng lồ.",
    flightProfile: {
      mode: "sky-hover",
      minLevel: 5,
      altitude: 3.0,
      orbitRadius: 5.6,
      speed: 0.19,
      bankFactor: 0.28,
    },
    stages: [
      { level: 1, name: "Genin Konoha", description: "Bộ đồ cam xanh đặc trưng với băng trán Làng Lá." },
      { level: 2, name: "Naruto Shippuden", description: "Trang phục thiếu niên cam đen năng động cùng Rasengan." },
      { level: 3, name: "Tiên Nhân Thuật (Sage Mode)", description: "Áo choàng đỏ đen và đôi mắt Tiên Nhân Diệu Mộc Sơn." },
      { level: 4, name: "Hokage Đệ Thất", description: "Áo choàng Hokage Đệ Thất uy nghiêm bảo vệ Làng Lá." },
      { level: 5, name: "Baryon Mode", description: "Áo choàng lửa đỏ cam với 9 dải đuôi chakra huyền thoại." },
    ],
  },
  {
    id: "gojo",
    category: "character",
    name: "Gojo Satoru",
    subtitle: "Chú Thuật Sư Mạnh Nhất",
    seriesOrOrigin: "Jujutsu Kaisen",
    rarity: "SSR",
    xpRequired: 2000,
    description:
      "Vận dụng Lục Nhãn và Vô Hạ Hạn, tích tụ hai cực đối lập thành Tử Hư Thức.",
    palette: { primary: "#1E1B4B", secondary: "#A855F7", accent: "#38BDF8", aura: "#C084FC" },
    finisherName: "Hollow Purple (Tử Hư Thức) 3D",
    finisherDescription:
      "Hợp nhất cầu xanh (Thương) và cầu đỏ (Hách) thành quả cầu tím Hollow Purple phóng xuyên không gian 3D.",
    flightProfile: {
      mode: "sky-hover",
      minLevel: 3,
      altitude: 3.1,
      orbitRadius: 5.2,
      speed: 0.14,
      bankFactor: 0.18,
    },
    stages: [
      { level: 1, name: "Gojo Thiếu Niên (Kính Râm)", description: "Kính râm tròn thời Cao chuyên Chú thuật." },
      { level: 2, name: "Chú Thuật Sư Bịt Mắt", description: "Băng bịt mắt đen và đồng phục chú thuật đặc cấp." },
      { level: 3, name: "Lục Nhãn · Thuật Thức: Thương", description: "Tháo băng bịt mắt lộ Lục Nhãn xanh rực, điều khiển cầu lực hút Thương." },
      { level: 4, name: "Shinjuku · Song Cực Thương & Hách", description: "Áo haori trắng Shinjuku cùng song cầu Xanh - Đỏ xoay cân bằng." },
      { level: 5, name: "Vô Lượng Không Xứ (Unlimited Void)", description: "Tóc bạc buông xõa, áo choàng tím vũ trụ và vòng Lãnh Địa Vô Lượng Không Xứ." },
    ],
  },
  {
    id: "tanjiro",
    category: "character",
    name: "Kamado Tanjiro",
    subtitle: "Kiếm Sĩ Hỏa Thần",
    seriesOrOrigin: "Demon Slayer",
    rarity: "SR",
    xpRequired: 1400,
    description:
      "Rèn luyện hơi thở đều đặn từng nhịp, chuyển từ dòng nước êm sang vũ điệu Hỏa Thần.",
    palette: { primary: "#059669", secondary: "#111827", accent: "#F97316", aura: "#38BDF8" },
    finisherName: "Hỏa Thần Thần Lạc - Rồng Lửa 3D",
    finisherDescription:
      "Vung Nhật Luân Kiếm phóng rồng lửa 3D uốn lượn rực sáng quanh khu vườn.",
    flightProfile: {
      mode: "ground",
      minLevel: 99,
      altitude: 0,
      orbitRadius: 0,
      speed: 0,
      bankFactor: 0,
    },
    stages: [
      { level: 1, name: "Hơi Thở Của Nước", description: "Áo haori caro xanh đen và kiếm Nhật Luân đen." },
      { level: 2, name: "Thủy Long Hoàn Vũ", description: "Dòng nước xoáy 3D xanh ngọc quanh lưỡi kiếm." },
      { level: 3, name: "Hỏa Thần Thần Lạc", description: "Ngọn lửa mặt trời bùng cháy thay cho làn nước." },
      { level: 4, name: "Ấn Diệt Quỷ", description: "Ấn lửa hiện rực trên trán và lưỡi kiếm chuyển đỏ thẫm." },
      { level: 5, name: "Bích La Chi Thiên", description: "Hào quang mặt trời rực rỡ với vòng lửa vàng cam." },
    ],
  },
];

export const BIOME_CATALOG: CatalogItem[] = [
  {
    id: "cloud-meadow",
    category: "biome",
    name: "Thảo Nguyên Mây",
    subtitle: "Cảnh quan mặc định",
    seriesOrOrigin: "Cloud Garden",
    rarity: "R",
    xpRequired: 0,
    description: "Đồng cỏ xanh mướt, hồ nước phản chiếu, lối đá cuội và ánh đèn lồng ấm áp.",
    palette: { primary: "#4F7942", secondary: "#84C566", accent: "#4C9BE0", aura: "#A6DDFF" },
    stages: [{ level: 1, name: "Nguyên bản", description: "Mở khóa mặc định." }],
  },
  {
    id: "sakura-shrine",
    category: "biome",
    name: "Đồi Anh Đào Đền Cổ",
    subtitle: "Cảnh quan Nhật Bản",
    seriesOrOrigin: "Cloud Garden",
    rarity: "SR",
    xpRequired: 0,
    description: "Cổng Torii đỏ son, hoa anh đào nở rộ và cánh hoa hồng 3D bay lả tả trong gió.",
    palette: { primary: "#D94862", secondary: "#F7A8B8", accent: "#FFE3EC", aura: "#F472B6" },
    stages: [{ level: 1, name: "Đền Anh Đào", description: "Cổng Torii & mưa cánh hoa 3D." }],
  },
  {
    id: "sky-island",
    category: "biome",
    name: "Đảo Trời Cổ Ngữ",
    subtitle: "Cảnh quan Huyền Thoại",
    seriesOrOrigin: "Cloud Garden",
    rarity: "SSR",
    xpRequired: 0,
    description: "Quần đảo đá bay lơ lửng trên biển mây cùng vòng tròn cổ ngữ phát sáng 3D.",
    palette: { primary: "#2563EB", secondary: "#60A5FA", accent: "#FBBF24", aura: "#38BDF8" },
    stages: [{ level: 1, name: "Đảo Trời", description: "Đá bay lơ lửng & vòng rune phát sáng." }],
  },
  {
    id: "aurora-snow",
    category: "biome",
    name: "Thung Lũng Cực Quang",
    subtitle: "Cảnh quan Bắc Cực",
    seriesOrOrigin: "Cloud Garden",
    rarity: "SSR",
    xpRequired: 0,
    description: "Nền tuyết trắng lấp lánh, cột tinh thể băng phát sáng và dải cực quang 3D uốn lượn.",
    palette: { primary: "#0F766E", secondary: "#2DD4BF", accent: "#E0F2FE", aura: "#34D399" },
    stages: [{ level: 1, name: "Cực Quang", description: "Dải cực quang 3D & tinh thể băng." }],
  },
  {
    id: "sunset-canyon",
    category: "biome",
    name: "Hẻm Núi Thác Vàng",
    subtitle: "Cảnh quan Hoàng Hôn",
    seriesOrOrigin: "Cloud Garden",
    rarity: "SR",
    xpRequired: 0,
    description: "Vách đá sa thạch ấm áp cùng dòng thác nước 3D đổ xuống hồ ngọc bích.",
    palette: { primary: "#C2410C", secondary: "#FB923C", accent: "#38BDF8", aura: "#FDBA74" },
    stages: [{ level: 1, name: "Thác Hẻm Núi", description: "Vách đá sa thạch & thác nước 3D." }],
  },
];

function plantToCatalogItem(plant: PlantSpecies): CatalogItem {
  const rarity: GachaRarity =
    plant.rarity === "legendary" ? "SSR" : plant.rarity === "rare" ? "SR" : "R";
  const stageNames =
    plant.kind === "flower"
      ? ["Hạt giống", "Mầm xanh", "Ra nụ", "Chớm nở", "Nở hoa rực rỡ"]
      : ["Hạt mầm", "Chồi non", "Cây con", "Trưởng thành", "Tán rộng tối đa"];

  return {
    id: plant.id,
    category: plant.kind === "flower" ? "flower" : "tree",
    name: plant.name,
    subtitle: plant.latinName,
    seriesOrOrigin: "Vườn Thực Vật",
    rarity,
    xpRequired: plant.xpRequired,
    description: plant.description,
    palette: {
      primary: plant.palette.primary,
      secondary: plant.palette.secondary,
      accent: plant.palette.accent,
      aura: plant.palette.accent,
    },
    finisherName: plant.kind === "flower" ? "Bừng Sắc Tri Thức 3D" : "Bão Hoa & Trái Vàng 3D",
    finisherDescription:
      "Tán cây/hoa bừng sáng hào quang vàng rực và thả mưa năng lượng 3D khắp khu vườn.",
    stages: stageNames.map((name, idx) => ({
      level: (idx + 1) as 1 | 2 | 3 | 4 | 5,
      name,
      description: `Cấp ${idx + 1} của ${plant.name}.`,
    })),
    plantSpecies: plant,
  };
}

export const TREE_ITEMS: CatalogItem[] = PLANT_CATALOG.filter((p) => p.kind === "tree").map(
  plantToCatalogItem
);
export const FLOWER_ITEMS: CatalogItem[] = PLANT_CATALOG.filter((p) => p.kind === "flower").map(
  plantToCatalogItem
);

export const FULL_CATALOG: CatalogItem[] = [
  ...ANIME_CHARACTERS,
  ...TREE_ITEMS,
  ...FLOWER_ITEMS,
  ...BIOME_CATALOG,
];

export const CATALOG_BY_ID = new Map<string, CatalogItem>(
  FULL_CATALOG.map((item) => [item.id, item])
);

export function getCatalogItemById(id: string): CatalogItem {
  return CATALOG_BY_ID.get(id) ?? TREE_ITEMS[0];
}

export function getEffectiveFlightProfile(
  item: CatalogItem,
  level: number,
  evolutionBranch?: CharizardBranch | null
): FlightProfile | null {
  const profile = item.flightProfile;
  if (!profile || profile.mode === "ground" || level < profile.minLevel) {
    return null;
  }
  // Gigantamax Charizard is a giant grounded kaiju form while Lv.4 / Mega X / Mega Y fly
  if (item.id === "charizard" && level >= 5 && evolutionBranch === "gigantamax") {
    return null;
  }
  return profile;
}

export function getCompanionStageInfo(
  item: CatalogItem,
  xp: number,
  evolutionBranch?: CharizardBranch | null
): {
  level: number;
  stageName: string;
  currentThreshold: number;
  nextThreshold: number;
  progressPercent: number;
  isMax: boolean;
} {
  if (item.plantSpecies) {
    return getPlantStageInfo(item.plantSpecies, xp);
  }

  const xpReq = Math.max(100, item.xpRequired);
  const thresholds = getStageThresholds(xpReq);
  const clampedXp = Math.max(0, Math.min(xp, xpReq));

  if (clampedXp >= xpReq) {
    let stageName = item.stages[4]?.name ?? "Tối Thượng";
    if (item.hasLevel5Branch && evolutionBranch && item.level5Branches) {
      const found = item.level5Branches.find((b) => b.id === evolutionBranch);
      if (found) stageName = found.name;
    }
    return {
      level: 5,
      stageName,
      currentThreshold: thresholds[4],
      nextThreshold: xpReq,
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

  const currentThreshold = thresholds[level - 1];
  const nextThreshold = level === 5 ? xpReq : thresholds[level];
  const progressPercent = Math.min(100, Math.round((clampedXp / xpReq) * 100));
  const stageName = item.stages[level - 1]?.name ?? `Cấp ${level}`;

  return {
    level,
    stageName,
    currentThreshold,
    nextThreshold,
    progressPercent,
    isMax: false,
  };
}
