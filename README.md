# Cloud Garden (GrowAGarden)

[English](#english) · [Tiếng Việt](#tiếng-việt) · [Download Latest Release](https://github.com/ng-wngkh07/GrowAGarden/releases/latest)

---

## English

**Cloud Garden** is a local-first 3D study companion desktop app for **macOS** and **Windows** (Electron + Next.js Standalone + Three.js). Every study session verified by your notes grows 3D trees, flowers, biomes, and 5-stage evolving anime companions right on your machine—with **zero personal study files ever uploaded to a central server**.

### Core Features

- **GPU-Adaptive 3D Engine & Real Weather**: Automatically scales DPR, shadows, instanced grass, and `UnrealBloomPass` bloom to your GPU (`low` / `medium` / `high` / `ultra`). Renders a 3D Sun by day, cratered 3D Moon by night, rolling storm clouds + rain on missed streaks, and 3D branching lightning on long absences.
- **Gacha Orbs & 10 Evolving 3D Anime Companions**: First-time tutorial grants 1 free pull guaranteed to unlock the starter tree. Earn Gacha Orbs by reaching Level 5 or studying every **5 hours (300 minutes)**. Unlock **10 full-3D anime characters** (*Son Goku*, *Luffy*, *Doraemon*, *Pikachu*, *Charizard* with Level 5 **Mega X / Mega Y / Gigantamax** choice, *Ichigo*, *Asta*, *Naruto*, *Gojo Satoru*, *Tanjiro*), each with 5 transformation stages and a **3D zoom finisher cutscene**.
- **22 Botanical Species & 5 Biomes**: Grow 12 3D trees, 10 flowers (GLTF + procedural PBR), and switch across 5 3D biomes; unowned items appear in the Collection as dark 3D standing silhouettes with lock badges.
- **Built-in 3D Showcase Sandbox (`/showcase`)**: Preview every character, Level 1–5 evolution, locked silhouette, finisher cutscene, plant, biome, time of day, and storm effect anytime via **"Mô phỏng 3D"** or `/showcase` without modifying your save data.
- **Local-First Isolation & Zero-Leak AI Security**: Study documents and SQLite storage remain strictly isolated per machine (`~/Library/Application Support/Cloud Garden` on macOS, `%APPDATA%\Cloud Garden` on Windows). Evidence verification supports an optional stateless AI Gateway (`gateway/server.mjs` or `gateway/cloudflare-worker.mjs`) with automatic offline OCR fallback (Apple Vision on macOS, Tesseract + PDF.js on Windows) and never embeds API keys in Git, frontend bundles, or desktop installers.

### Download & Run

- **Direct Downloads (Latest Release `v2.1.1`)** — [All Releases](https://github.com/ng-wngkh07/GrowAGarden/releases/latest):
  - **macOS (Apple Silicon)** — [Download `.dmg` Installer](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.1.1/Cloud.Garden-2.1.1-arm64.dmg) · [Download `.zip` Archive](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.1.1/Cloud.Garden-2.1.1-arm64-mac.zip)
  - **Windows (x64)** — [Download `.exe` Installer (Setup)](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.1.1/Cloud.Garden.Setup.2.1.1.exe) · [Download Portable `.exe`](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.1.1/Cloud.Garden.2.1.1.exe)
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

**Cloud Garden** là ứng dụng học tập 3D **local-first** dành cho **macOS** và **Windows** (Electron + Next.js Standalone + Three.js). Mỗi phiên học được xác thực bằng tài liệu ghi chép sẽ nuôi lớn cây cối, hoa 3D, cảnh quan và 10 nhân vật Anime 3D tiến hóa 5 cấp ngay trên máy bạn — **dữ liệu học tập luôn lưu độc lập cục bộ, không tải về máy chủ trung tâm**.

### Tính năng trọng tâm

- **Đồ họa 3D thích ứng GPU & Thời tiết sống động**: Tự đo năng lực GPU (`low` / `medium` / `high` / `ultra`) và bật Post-Processing `UnrealBloomPass`. Hiển thị **Mặt Trời 3D** ban ngày, **Mặt Trăng 3D có miệng hố** ban đêm, hiệu ứng **mây kéo phủ trời rồi mưa** khi mất chuỗi, và **mây đen + tia sét phân nhánh 3D** khi vắng mặt dài ngày.
- **Gacha Quả Cầu & 10 Nhân vật Anime 3D 5 Cấp**: Hướng dẫn tân thủ tặng 1 lượt Gacha miễn phí luôn ra cây khởi đầu. Nhận Quả Cầu khi đạt Cấp 5 tối đa và thưởng thêm **+1 Quả Cầu mỗi 5 giờ học**. Mở khóa 10 nhân vật Anime 3D (*Goku*, *Luffy*, *Doraemon*, *Pikachu*, *Charizard* chọn 3 nhánh **Mega X / Mega Y / Gigantamax** ở Cấp 5, *Ichigo*, *Asta*, *Naruto*, *Gojo*, *Tanjiro*) kèm **hiệu ứng zoom 3D tung đòn đánh đặc trưng**.
- **22 Loài Cây/Hoa & 5 Cảnh Quan 3D**: Gồm 12 cây 3D, 10 loài hoa (GLTF & PBR 3D) và 5 cảnh quan; vật phẩm chưa sở hữu hiển thị trong Bộ sưu tập ở dạng **bóng đen 3D tư thế sẵn sàng có móc khóa**.
- **Phòng Mô Phỏng 3D & Hiệu Ứng (`/showcase`)**: Nhấn nút **"Mô phỏng 3D"** trên thanh công cụ (hoặc vào `/showcase`) để xem trước toàn bộ mô hình, các cấp 1–5, bóng đen khóa, tuyệt chiêu 3D, cảnh quan và thời tiết mà không ảnh hưởng dữ liệu lưu trữ.
- **Lưu trữ độc lập & Bảo mật API Key Zero-Leak**: Dữ liệu người dùng nằm hoàn toàn trên máy cá nhân (`~/Library/Application Support/Cloud Garden` trên macOS, `%APPDATA%\Cloud Garden` trên Windows). Hỗ trợ AI Gateway tách biệt key ở phía server (`gateway/server.mjs` hoặc `gateway/cloudflare-worker.mjs`) và tự động fallback về OCR offline (Apple Vision / Tesseract + PDF.js), kiểm soát chặt bằng `npm run security:audit` và `gitleaks`.

### Tải về & Phát triển

- **Link tải trực tiếp (`v2.1.1`)** — [Trang GitHub Releases](https://github.com/ng-wngkh07/GrowAGarden/releases/latest):
  - **macOS (Apple Silicon)** — [Tải bộ cài `.dmg`](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.1.1/Cloud.Garden-2.1.1-arm64.dmg) · [Tải bản `.zip`](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.1.1/Cloud.Garden-2.1.1-arm64-mac.zip)
  - **Windows (x64)** — [Tải bộ cài `.exe` (Setup)](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.1.1/Cloud.Garden.Setup.2.1.1.exe) · [Tải bản chạy ngay `.exe`](https://github.com/ng-wngkh07/GrowAGarden/releases/download/v2.1.1/Cloud.Garden.2.1.1.exe)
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
