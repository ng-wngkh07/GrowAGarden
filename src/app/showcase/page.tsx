import type { Metadata } from "next";
import { Showcase3DStudio } from "@/components/Showcase3DStudio";


// The signed desktop bundle must remain read-only, including the Next route cache.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Phòng Mô Phỏng 3D | Cloud Garden",
  description:
    "Xem trước toàn bộ 22 nhân vật Anime & Pokémon 3D 5 cấp tiến hóa, tuyệt chiêu trả thưởng 3D, cây 3D, hoa 3D và 5 cảnh quan thời tiết thực tế.",
};

export default function ShowcasePage() {
  return <Showcase3DStudio />;
}
