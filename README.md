# Cloud Garden (GrowAGarden)

[English](#english) · [Tiếng Việt](#tiếng-việt) · [Download Latest Release](https://github.com/ng-wngkh07/GrowAGarden/releases/latest)

---

## English

**Cloud Garden** is a local-first 3D study companion desktop app for **macOS** and **Windows** (Electron + Next.js Standalone + Three.js). Every study session verified by your notes grows a living open 3D sanctuary where **every unlocked companion appears simultaneously**—grounded heroes and botanical species on sunlit rings, and **aerial characters soaring across the sky**—with **zero personal study files ever uploaded to a central server**.

### Core Features

- **Simultaneous Multi-Model Open 3D World & Sky Flight**: All unlocked companions, trees, and flowers populate your 3D garden at once. Flying characters (*Goku*, *Doraemon*, *Charizard Lv.4 / Mega X / Mega Y*, *Gojo*, *Gear 5 Luffy*, *Ichigo*, *Asta*, *Naruto*) cruise along curved 3D sky paths with banking turns and altitude-scaled ground shadows; click any companion in 3D to focus it.
- **Flexible XP Allocation (`Focus` vs `Split`)**: Choose per session (or set a default in Settings) whether earned XP is focused **100% into 1 chosen model** or **split evenly across all unlocked models below Level 5**.
- **GPU-Adaptive 3D Engine & Real Weather**: Scales DPR, shadows, grass, and `UnrealBloomPass` to your GPU (`low` / `medium` / `high` / `ultra`). Renders a 3D Sun by day, cratered 3D Moon by night, rolling storm clouds + rain on missed streaks, and 3D lightning on long absences.
- **Gacha Orbs & 10 Evolving 3D Anime Companions**: Tutorial guarantees the starter tree; earn Orbs at Level 5 and every **5 hours (300 minutes)** studied. Includes 10 GLB anime companions with 5 evolution stages, Charizard Level 5 **Mega X / Mega Y / Gigantamax** choice, and **3D zoom finisher cutscenes**.
- **Built-in 3D Showcase Sandbox (`/showcase`)**: Toggle **"Toàn cảnh 10 Nhân vật (Đất + Bay)"** to inspect all 10 anime companions together (ground + flying), test Level 1–5 stages, finishers, locked silhouettes, biomes, and weather safely.
- **In-App Update Checker & Automatic DB Sync**: Checks GitHub Releases automatically, keeps user data isolated in OS storage (`~/Library/Application Support/cloud-garden` on macOS, `%APPDATA%\cloud-garden` on Windows), and runs `PRAGMA user_version` schema migrations with automatic pre-upgrade `.bak` backups whenever you install a newer version.

### Download & Run

- **Direct Downloads (Latest Release `v2.2.1`)** — [All Releases](https://github.com/ng-wngkh07/GrowAGarden/releases/latest):
  - **macOS (Apple Silicon)** — [Download `.dmg` Installer](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.2.1/Cloud.Garden-2.2.1-arm64.dmg) · [Download `.zip` Archive](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.2.1/Cloud.Garden-2.2.1-arm64-mac.zip)
  - **Windows (x64)** — [Download `.exe` Installer (Setup)](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.2.1/Cloud.Garden.Setup.2.2.1.exe) · [Download Portable `.exe`](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.2.1/Cloud.Garden.2.2.1.exe)
- **macOS First Launch (macOS 15+ / 26+ Gatekeeper — one-time setup)**:
  Because this open-source build uses free ad-hoc signing (not paid Apple Notarization):
  1. Drag **Cloud Garden.app** into **Applications** and eject the `.dmg` disk image.
  2. Double-click **Cloud Garden** in **Applications**, then click **Done** on the Gatekeeper dialog.
  3. Open **System Settings → Privacy & Security → Security** → click **Open Anyway** and confirm with Touch ID / password (required once only).
- **Developers**:
  ```bash
  npm install
  npm run build:ocr && npm test && npm run security:audit
  npm run dev         # Web mode (with /showcase)
  npm run dist:mac    # Or: npm run dist:win
  ```

---

## Tiếng Việt

**Cloud Garden** là ứng dụng học tập 3D **local-first** dành cho **macOS** và **Windows** (Electron + Next.js Standalone + Three.js). Toàn bộ nhân vật, cây và hoa đã mở khóa **xuất hiện đồng thời trong cùng một khu vườn mở 3D** — các mô hình bay sẽ sải cánh trên bầu trời, mô hình mặt đất đứng theo vòng khu vườn, và **mọi tài liệu + dữ liệu luôn nằm độc lập trên máy cá nhân**.

### Tính năng trọng tâm

- **Thế giới mở 3D đa mô hình & Nhân vật bay trên bầu trời**: Mỗi khi mở khóa mô hình mới, nhân vật/cây/hoa lập tức góp mặt trong khu vườn cùng lúc. Các nhân vật biết bay (*Goku*, *Doraemon*, *Charizard Cấp 4 / Mega X / Mega Y*, *Gojo*, *Luffy Gear 5*, *Ichigo*, *Asta*, *Naruto*) bay lượn theo quỹ đạo 3D trên trời kèm nghiêng cánh & bóng đổ xuống thảm cỏ; nhấn trực tiếp vào mô hình để chuyển tiêu điểm.
- **Phân bổ XP linh hoạt (Dồn 1 mô hình / Chia đều)**: Cho phép chọn ngay lúc nộp bằng chứng (hoặc đặt mặc định trong Cài đặt) việc **dồn 100% XP vào 1 mô hình tự chọn** hoặc **chia đều XP cho các mô hình chưa đạt tối đa Lv.5**.
- **Đồ họa 3D thích ứng GPU & Thời tiết thực**: Tự điều chỉnh `UnrealBloomPass`, đổ bóng & thảm cỏ theo GPU (`low` / `medium` / `high` / `ultra`). Hiển thị Mặt Trời 3D ban ngày, Mặt Trăng 3D ban đêm, mây kéo kín trời & mưa khi mất chuỗi, mây đen & sấm sét 3D khi vắng mặt dài ngày.
- **Gacha Quả Cầu & 10 Nhân vật Anime 3D 5 Cấp**: Hướng dẫn tân thủ nhận cây đầu tiên; nhận thêm Quả Cầu khi đạt Cấp 5 hoặc mỗi **5 giờ học (300 phút)**. Đủ 10 nhân vật Anime `.glb` chuẩn khối 3D, Charizard chọn nhánh **Mega X / Mega Y / Gigantamax**, kèm **cắt cảnh zoom tung tuyệt chiêu 3D**.
- **Phòng Mô Phỏng 3D (`/showcase`)**: Có nút **"Toàn cảnh 10 Nhân vật (Đất + Bay)"** giúp xem ngay tất cả 10 nhân vật cùng lúc cả dưới đất lẫn trên trời, thử từng cấp 1–5, bóng đen khóa và thời tiết mà không ảnh hưởng dữ liệu lưu trữ.
- **Cảnh báo cập nhật trong app & Tự động đồng bộ DB**: Tự kiểm tra bản phát hành mới từ GitHub Releases ngay trong ứng dụng. Dữ liệu nằm tách biệt hoàn toàn ngoài file cài app (`~/Library/Application Support/cloud-garden` trên macOS, `%APPDATA%\cloud-garden` trên Windows) và tự động tạo bản sao lưu `.bak` + nâng cấp schema (`PRAGMA user_version`) khi cập nhật bản mới.

### Tải về & Phát triển

- **Link tải trực tiếp (`v2.2.1`)** — [Trang GitHub Releases](https://github.com/ng-wngkh07/GrowAGarden/releases/latest):
  - **macOS (Apple Silicon)** — [Tải bộ cài `.dmg`](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.2.1/Cloud.Garden-2.2.1-arm64.dmg) · [Tải bản `.zip`](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.2.1/Cloud.Garden-2.2.1-arm64-mac.zip)
  - **Windows (x64)** — [Tải bộ cài `.exe` (Setup)](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.2.1/Cloud.Garden.Setup.2.2.1.exe) · [Tải bản chạy ngay `.exe`](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.2.1/Cloud.Garden.2.2.1.exe)
- **Hướng dẫn mở lần đầu trên macOS (macOS 15+ / 26+ — chỉ làm 1 lần duy nhất)**:
  Do bản mã nguồn mở miễn phí dùng chữ ký ad-hoc (chưa qua Apple Notarization trả phí):
  1. Kéo **Cloud Garden.app** vào thư mục **Applications** và nhấn **Eject** ổ đĩa `.dmg`.
  2. Mở **Cloud Garden** trong **Applications**, sau đó nhấn **Done** khi hiện cảnh báo bảo mật.
  3. Mở **System Settings (Cài đặt hệ thống) → Privacy & Security (Quyền riêng tư & Bảo mật)** → cuộn xuống mục **Security**, nhấn **Open Anyway (Vẫn mở)** rồi xác nhận bằng Touch ID / mật khẩu.
- **Lập trình viên**:
  ```bash
  npm install
  npm run build:ocr && npm test && npm run security:audit
  npm run dev         # Chạy web (bao gồm /showcase)
  npm run dist:mac    # Hoặc: npm run dist:win trên Windows
  ```
