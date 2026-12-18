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
  {
    id: "leafboy",
    category: "character",
    name: "Mầm Xanh Midori",
    subtitle: "Học Viên Vườn Mây (CC0)",
    seriesOrOrigin: "Cloud Garden Originals",
    rarity: "SR",
    xpRequired: 1400,
    description:
      "Nhân vật phong cách anime nguyên bản (CC0) gắn mầm xanh trên tóc, đồng hành cùng khu vườn tri thức.",
    palette: { primary: "#10B981", secondary: "#FACC15", accent: "#34D399", aura: "#6EE7B7" },
    finisherName: "Bão Mầm Tri Thức 3D",
    finisherDescription:
      "Triệu hồi vòng sinh quyển ngọc lục bảo và phóng luồng năng lượng thực vật rực sáng 3D.",
    flightProfile: {
      mode: "ground",
      minLevel: 99,
      altitude: 0,
      orbitRadius: 0,
      speed: 0,
      bankFactor: 0,
    },
    stages: [
      { level: 1, name: "Mầm Xanh Khởi Nguyên", description: "Tai nghe vàng, mầm non trên đỉnh đầu và trang phục bạc hà." },
      { level: 2, name: "Thanh Phong Học Viên", description: "Sắc ngọc thanh mát cùng tinh cầu thực vật bên tay phải." },
      { level: 3, name: "Thảo Mộc Hộ Vệ", description: "Đồng phục lục bảo sẫm kết hợp hoa 3D nở trên tay." },
      { level: 4, name: "Lục Bảo Tinh Linh", description: "Mái tóc lam ngọc và song cầu năng lượng tự nhiên." },
      { level: 5, name: "Vườn Mây Vĩnh Cửu", description: "Hào quang thực vật vàng ngọc xoay sau lưng cùng hoa 3D." },
    ],
  },
  {
    id: "elemental-fox",
    category: "character",
    name: "Hồ Ly Nguyên Tố",
    subtitle: "Tinh Linh Ngũ Hành (CC0 / CC-BY)",
    seriesOrOrigin: "Cloud Garden Originals",
    rarity: "SSR",
    xpRequired: 2000,
    description:
      "Sinh vật nguyên tố nguyên bản biến chuyển qua năm tầng Hỏa, Phong, Băng, Lôi và Quang.",
    palette: { primary: "#F59E0B", secondary: "#38BDF8", accent: "#A855F7", aura: "#FDE047" },
    finisherName: "Ngũ Hành Tinh Linh 3D",
    finisherDescription:
      "Tụ hợp tinh thể nguyên tố quanh thân và phóng luồng ánh sáng thái dương 3D.",
    flightProfile: {
      mode: "ground",
      minLevel: 99,
      altitude: 0,
      orbitRadius: 0,
      speed: 0,
      bankFactor: 0,
    },
    stages: [
      { level: 1, name: "Hồ Ly Hỏa Khởi", description: "Bộ lông cam hổ phách ấm áp với tia lửa nhỏ sau lưng." },
      { level: 2, name: "Hồ Ly Thanh Phong", description: "Lông lục bảo thanh phong cùng vòng gió xoay nhẹ." },
      { level: 3, name: "Hồ Ly Băng Lam", description: "Sắc băng lam trong trẻo với vòng tinh thể tuyết." },
      { level: 4, name: "Hồ Ly Lôi Điện", description: "Bộ lông chàm lôi điện cùng vòng hào quang tím vàng." },
      { level: 5, name: "Cửu Tiêu Quang Hồ", description: "Thân lông bạch kim ánh dương và vòng nhật luân sau lưng." },
    ],
  },
  {
    id: "venusaur",
    category: "character",
    name: "Venusaur",
    subtitle: "Khủng Long Thảo Mộc Cổ Đại",
    seriesOrOrigin: "Pokémon",
    rarity: "SR",
    xpRequired: 1400,
    description: "Hấp thụ ánh nắng tự nhiên qua đóa hoa trên lưng, tiến hóa từ Bulbasaur tới Gigantamax Venusaur.",
    palette: { primary: "#10B981", secondary: "#F43F5E", accent: "#FDE047", aura: "#34D399" },
    finisherName: "Solar Beam (Thái Dương Quang) 3D",
    finisherDescription: "Tụ ánh sáng mặt trời vào đóa hoa khổng lồ và phóng chùm tia ngọc lục bảo 3D xuyên khu vườn.",
    flightProfile: { mode: "ground", minLevel: 99, altitude: 0, orbitRadius: 0, speed: 0, bankFactor: 0 },
    stages: [
      { level: 1, name: "Bulbasaur", description: "Hạt giống xanh tươi trên lưng với phấn hoa lục bảo." },
      { level: 2, name: "Ivysaur", description: "Nụ hoa hồng hé nở tỏa năng lượng thực vật." },
      { level: 3, name: "Venusaur", description: "Đóa hoa cổ đại nở rộ cùng vòng hào quang sinh quyển." },
      { level: 4, name: "Mega Venusaur", description: "Hoa trán và tán lá đại thụ với luồng năng lượng Mega." },
      { level: 5, name: "Gigantamax Venusaur", description: "Đại thụ hoa khổng lồ kèm vòng mây bão đỏ G-Max." },
    ],
  },
  {
    id: "blastoise",
    category: "character",
    name: "Blastoise",
    subtitle: "Pháo Đài Thủy Pháo",
    seriesOrOrigin: "Pokémon",
    rarity: "SR",
    xpRequired: 1400,
    description: "Khởi nguồn từ Squirtle nhỏ nhắn, rèn lớp giáp mai vững chãi và đại bác thủy lực tối thượng.",
    palette: { primary: "#0284C7", secondary: "#92400E", accent: "#38BDF8", aura: "#7DD3FC" },
    finisherName: "Hydro Cannon (Đại Pháo Thủy Lực) 3D",
    finisherDescription: "Khai hỏa song pháo trên mai phóng luồng thủy lưu xoắn ốc 3D áp suất cực đại.",
    flightProfile: { mode: "ground", minLevel: 99, altitude: 0, orbitRadius: 0, speed: 0, bankFactor: 0 },
    stages: [
      { level: 1, name: "Squirtle", description: "Chú rùa biển lanh lợi cùng bọt nước trong veo." },
      { level: 2, name: "Wartortle", description: "Đôi tai lông vũ và đuôi sóng trắng mượt mà." },
      { level: 3, name: "Blastoise", description: "Song pháo thép sau vai cùng vòng áp lực thủy lưu." },
      { level: 4, name: "Mega Blastoise", description: "Đại bác trung tâm khổng lồ và khiên tay bọc giáp." },
      { level: 5, name: "Gigantamax Blastoise", description: "Pháo đài 31 họng pháo với mây bão đỏ uy nghi." },
    ],
  },
  {
    id: "eevee",
    category: "character",
    name: "Eevee",
    subtitle: "Tinh Linh Đa Hệ Tiến Hóa",
    seriesOrOrigin: "Pokémon",
    rarity: "SR",
    xpRequired: 1400,
    description: "Biến chuyển kỳ diệu qua các hệ nguyên tố Thủy, Tâm Linh, Bóng Đêm và Tiên Tộc.",
    palette: { primary: "#D97706", secondary: "#38BDF8", accent: "#F472B6", aura: "#FDE047" },
    finisherName: "Extreme Evoboost (Ngũ Sắc Tinh Tú) 3D",
    finisherDescription: "Triệu hồi vòng tinh tú ngũ sắc hội tụ năng lượng Eeveelution bùng nổ ánh sáng 3D.",
    flightProfile: { mode: "ground", minLevel: 99, altitude: 0, orbitRadius: 0, speed: 0, bankFactor: 0 },
    stages: [
      { level: 1, name: "Eevee Khởi Nguyên", description: "Chú cáo nhỏ lanh lợi với vòng ánh sao ấm áp." },
      { level: 2, name: "Vaporeon (Thủy Hệ)", description: "Vây biển ngọc lam cùng vòng bọt nước lấp lánh." },
      { level: 3, name: "Espeon (Tâm Linh)", description: "Ngọc trán tím oải hương tỏa hào quang ngoại cảm." },
      { level: 4, name: "Umbreon (Ánh Trăng)", description: "Vòng nhẫn vàng rực sáng trong đêm nguyệt thực." },
      { level: 5, name: "Sylveon (Tiên Tộc)", description: "Dải ruy-băng ánh hồng thanh thoát và sao tiên." },
    ],
  },
  {
    id: "mewtwo",
    category: "character",
    name: "Mewtwo",
    subtitle: "Huyền Thoại Tâm Linh Tối Thượng",
    seriesOrOrigin: "Pokémon",
    rarity: "SSR",
    xpRequired: 2000,
    description: "Thực thể tâm linh huyền thoại lơ lửng không trọng lực, thức tỉnh tới Mega Mewtwo X & Y.",
    palette: { primary: "#9333EA", secondary: "#E2E8F0", accent: "#38BDF8", aura: "#C084FC" },
    finisherName: "Psystrike (Tâm Niệm Phá Giới) 3D",
    finisherDescription: "Nén dị điểm tâm linh tím rực giữa lòng bàn tay và giáng sóng xung kích phá không gian 3D.",
    flightProfile: { mode: "sky-hover", minLevel: 1, altitude: 3.3, orbitRadius: 5.5, speed: 0.16, bankFactor: 0.2 },
    stages: [
      { level: 1, name: "Mewtwo Nguyên Bản", description: "Ánh mắt tím sắc bén cùng cầu tâm linh lơ lửng." },
      { level: 2, name: "Shadow Mewtwo", description: "Tinh thể vai rực lửa cam và vòng xoáy hắc ám." },
      { level: 3, name: "Armored Mewtwo", description: "Bộ giáp kiềm chế cơ khí cùng vòng năng lượng lục lam." },
      { level: 4, name: "Mega Mewtwo X", description: "Hình thái cận chiến siêu phàm với song hào quang Xanh - Tím." },
      { level: 5, name: "Mega Mewtwo Y", description: "Tinh gọn tuyệt đối với vương miện tâm linh vô cực." },
    ],
  },
  {
    id: "greninja",
    category: "character",
    name: "Greninja",
    subtitle: "Nhẫn Giả Thủy Lưu",
    seriesOrOrigin: "Pokémon",
    rarity: "SSR",
    xpRequired: 2000,
    description: "Ẩn mình trong bọt nước từ Froakie tới liên kết tâm hồn Ash-Greninja và Mega Greninja.",
    palette: { primary: "#1D4ED8", secondary: "#F43F5E", accent: "#38BDF8", aura: "#60A5FA" },
    finisherName: "Water Shuriken (Thủy Thủ Lý Kiếm) 3D",
    finisherDescription: "Kết tụ đại phi tiêu nước khổng lồ sau lưng và phóng xoáy chém xuyên mục tiêu 3D.",
    flightProfile: { mode: "ground", minLevel: 99, altitude: 0, orbitRadius: 0, speed: 0, bankFactor: 0 },
    stages: [
      { level: 1, name: "Froakie", description: "Lớp bọt trắng mềm mại cùng bong bóng thủy khí." },
      { level: 2, name: "Frogadier", description: "Nhẫn giả nhanh nhẹn với khăn bọt cổ." },
      { level: 3, name: "Greninja", description: "Khăn choàng lưỡi hồng cùng phi tiêu nước sau lưng." },
      { level: 4, name: "Ash-Greninja (Bond)", description: "Đại phi tiêu nước khổng lồ gắn chặt sau lưng rực sáng." },
      { level: 5, name: "Mega Greninja", description: "Đứng trên phi tiêu thủy lực xoay tốc độ cao." },
    ],
  },
  {
    id: "gardevoir",
    category: "character",
    name: "Gardevoir",
    subtitle: "Nữ Hoàng Tâm Linh & Tiên Tộc",
    seriesOrOrigin: "Pokémon",
    rarity: "SSR",
    xpRequired: 2000,
    description: "Bảo hộ chủ nhân bằng trường lực không gian, vươn tới Mega Gardevoir và biến thể Shiny Hắc Đêm.",
    palette: { primary: "#10B981", secondary: "#F8FAFC", accent: "#F472B6", aura: "#A7F3D0" },
    finisherName: "Moonblast (Nguyệt Quang Bùng Nổ) 3D",
    finisherDescription: "Triệu hồi vầng trăng tiên hồng ngọc rực sáng giáng mưa ánh sao xuống sân vườn 3D.",
    flightProfile: { mode: "sky-hover", minLevel: 4, altitude: 3.1, orbitRadius: 5.2, speed: 0.16, bankFactor: 0.22 },
    stages: [
      { level: 1, name: "Ralts", description: "Sừng cảm xúc đỏ cảm nhận nhịp học tập tập trung." },
      { level: 2, name: "Kirlia", description: "Vũ điệu tinh tế với tinh thể tâm linh xoay quanh." },
      { level: 3, name: "Gardevoir", description: "Tà áo trắng thanh khiết cùng vòng trăng lưỡi liềm." },
      { level: 4, name: "Mega Gardevoir", description: "Váy lễ hội tinh khôi cùng hào quang tinh tú rực rỡ." },
      { level: 5, name: "Shiny Mega Gardevoir", description: "Lễ phục hắc ngọc huyền bí với ánh sao băng lam." },
    ],
  },
  {
    id: "blaziken",
    category: "character",
    name: "Blaziken",
    subtitle: "Chiến Kê Liệt Hỏa",
    seriesOrOrigin: "Pokémon",
    rarity: "SR",
    xpRequired: 1400,
    description: "Bùng cháy ngọn lửa chiến ý qua từng cấp tiến hóa, tung cước lửa xé gió.",
    palette: { primary: "#DC2626", secondary: "#FACC15", accent: "#F97316", aura: "#FB923C" },
    finisherName: "Blaze Kick (Hỏa Long Cước) 3D",
    finisherDescription: "Bật nhảy xoay tròn trên không và tung xoáy lửa 3D rực cháy mặt đất.",
    flightProfile: { mode: "ground", minLevel: 99, altitude: 0, orbitRadius: 0, speed: 0, bankFactor: 0 },
    stages: [
      { level: 1, name: "Torchic", description: "Gà con lửa nhỏ ấm áp với đốm lửa nhẹ." },
      { level: 2, name: "Combusken", description: "Song quyền rực lửa sẵn sàng giao chiến." },
      { level: 3, name: "Blaziken", description: "Chiến binh hỏa quyền với vòng lửa cổ tay." },
      { level: 4, name: "Mega Blaziken", description: "Dải băng lửa dài bùng cháy dọc hai cánh tay." },
      { level: 5, name: "Shiny Mega Blaziken", description: "Bộ lông ánh kim hổ phách với nhật luân rực lửa." },
    ],
  },
  {
    id: "swampert",
    category: "character",
    name: "Swampert",
    subtitle: "Chiến Thần Thủy Thổ",
    seriesOrOrigin: "Pokémon",
    rarity: "SR",
    xpRequired: 1400,
    description: "Vững chãi như núi đá và mạnh mẽ như sóng thần, bùng nổ cơ bắp khi Mega Tiến Hóa.",
    palette: { primary: "#0284C7", secondary: "#F97316", accent: "#38BDF8", aura: "#0EA5E9" },
    finisherName: "Hydro Earthquake (Thủy Chấn Địa Cầu) 3D",
    finisherDescription: "Giáng song quyền xuống đất tạo vòng xung kích địa chấn kết hợp cột sóng ngọc 3D.",
    flightProfile: { mode: "ground", minLevel: 99, altitude: 0, orbitRadius: 0, speed: 0, bankFactor: 0 },
    stages: [
      { level: 1, name: "Mudkip", description: "Vây cam cảm biến dòng chảy cùng gợn sóng nhỏ." },
      { level: 2, name: "Marshtomp", description: "Thân hình linh hoạt bước trên đầm lầy." },
      { level: 3, name: "Swampert", description: "Đôi tay hộ pháp cùng vòng sóng thủy triều." },
      { level: 4, name: "Mega Swampert", description: "Thân hình khổng lồ cơ bắp bùng nổ thủy lực." },
      { level: 5, name: "Shiny Mega Swampert", description: "Sắc tím ngọc hiếm có với hào quang thủy chấn." },
    ],
  },
  {
    id: "metagross",
    category: "character",
    name: "Metagross",
    subtitle: "Siêu Máy Tính Thép Tâm Linh",
    seriesOrOrigin: "Pokémon",
    rarity: "SSR",
    xpRequired: 2000,
    description: "Liên kết bốn bộ não từ Beldum tới siêu cỗ máy Mega Metagross bay lượn từ trường.",
    palette: { primary: "#0EA5E9", secondary: "#94A3B8", accent: "#FACC15", aura: "#38BDF8" },
    finisherName: "Meteor Mash (Thiên Thạch Thép) 3D",
    finisherDescription: "Tích tụ từ trường xanh thép và lao xuống như sao băng va chạm tạo sóng năng lượng 3D.",
    flightProfile: { mode: "sky-hover", minLevel: 1, altitude: 3.0, orbitRadius: 5.4, speed: 0.15, bankFactor: 0.18 },
    stages: [
      { level: 1, name: "Beldum", description: "Lơ lửng bằng lực từ trường xanh lam thuần khiết." },
      { level: 2, name: "Metang", description: "Song chi thép bay cùng vòng từ trường ổn định." },
      { level: 3, name: "Metagross", description: "Bốn chân thép vững chãi với chữ thập bạch kim." },
      { level: 4, name: "Shiny Metagross", description: "Thân bạc ánh vàng kim loại cùng tinh thể bay quanh." },
      { level: 5, name: "Mega Metagross", description: "Bốn vuốt hợp nhất lơ lửng với vòng con quay từ trường." },
    ],
  },
  {
    id: "ninetales",
    category: "character",
    name: "Ninetales",
    subtitle: "Cửu Vĩ Hỏa Băng",
    seriesOrOrigin: "Pokémon",
    rarity: "SR",
    xpRequired: 1400,
    description: "Hóa thân từ Vulpix nhỏ bé qua chín chiếc đuôi rực lửa và biến thể Alolan Băng Tuyết.",
    palette: { primary: "#F59E0B", secondary: "#BAE6FD", accent: "#EF4444", aura: "#FDE047" },
    finisherName: "Aurora Inferno (Hỏa Băng Cửu Vĩ) 3D",
    finisherDescription: "Xoáy chín dải lửa vàng hòa quyện tinh thể băng cực quang tạo bão nguyên tố 3D.",
    flightProfile: { mode: "ground", minLevel: 99, altitude: 0, orbitRadius: 0, speed: 0, bankFactor: 0 },
    stages: [
      { level: 1, name: "Vulpix", description: "Sáu đuôi cam ấm áp cùng đốm lửa nhỏ." },
      { level: 2, name: "Alolan Vulpix", description: "Bộ lông tuyết trắng muốt với bông tuyết xoay nhẹ." },
      { level: 3, name: "Ninetales", description: "Chín đuôi vàng óng cùng vòng lửa thái dương." },
      { level: 4, name: "Shiny Ninetales", description: "Lông bạc ánh nguyệt huyền bí với hào quang tím lam." },
      { level: 5, name: "Alolan Ninetales", description: "Nữ thần băng giá với vòng cực quang ngọc lam." },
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
