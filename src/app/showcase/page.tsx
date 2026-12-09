import type { Metadata } from "next";
import { Showcase3DStudio } from "@/components/Showcase3DStudio";

export const metadata: Metadata = {
  title: "Phòng Mô Phỏng 3D | Cloud Garden",
  description:
    "Xem trước toàn bộ 10 nhân vật Anime 3D 5 cấp tiến hóa, tuyệt chiêu trả thưởng 3D, cây 3D, hoa 3D và 5 cảnh quan thời tiết thực tế.",
};

export default function ShowcasePage() {
  return <Showcase3DStudio />;
}
