# Cloud Garden (GrowAGarden)

Ứng dụng học tập 3D **local-first** với cơ chế **Gacha Triệu Hồi & Tiến Hóa 5 Cấp 3D**, chạy độc lập trên **macOS** và **Windows**, đóng gói thành 1 ứng dụng desktop (**Electron + Next.js Standalone**).

## Tính năng nổi bật

- **Đồ họa 3D thích ứng phần cứng GPU**: Tự động đo năng lực GPU (`low` / `medium` / `high` / `ultra`) hoặc tùy chỉnh trong Cài đặt; hỗ trợ Post-Processing `UnrealBloomPass`, đổ bóng tới 4K, cỏ instanced GPU, Mặt Trời 3D buổi sáng, Mặt Trăng 3D có bề mặt hố va chạm buổi tối, và hiệu ứng chuyển cảnh **mây đen kéo phủ bầu trời + mưa + tia sét phân nhánh 3D** khi vắng mặt/mất chuỗi.
- **10 Nhân vật Anime 3D đầy đủ 5 cấp + Chiêu thức trả thưởng 3D**:
  - **Son Goku** (SSJ1 → SSJ3 → SSJ God → SSJ Blue → Ultra Instinct · *Kamehameha 3D*)
  - **Luffy** (Gear 1 → Gear 5 Nika · *Bajrang Gun 3D*)
  - **Doraemon** (Chong chóng tre → Vòng bảo bối Tương lai · *Đại Bác Không Khí & Cánh Cửa Thần Kỳ 3D*)
  - **Pikachu** (Pichu → Gigantamax Pikachu · *Điện 100kV 3D*)
  - **Charizard** (Charmander lửa nhỏ → Charmander cấp 2 lửa đuôi to → Charmeleon → Charizard → Chọn nhánh **Mega X / Mega Y / Gigantamax**)
  - **Ichigo** (*Getsuga Tenshō 3D*), **Asta** (*Black Meteorite 3D*), **Naruto** (*Rasenshuriken 3D*), **Gojo Satoru** (*Hollow Purple 3D*), **Tanjiro** (*Hỏa Thần Thần Lạc 3D*)
- **Mở rộng Cây 3D, Hoa PBR 3D & 5 Cảnh quan 3D** (*Thảo Nguyên Mây*, *Đồi Anh Đào Đền Cổ*, *Đảo Trời Cổ Ngữ*, *Thung Lũng Cực Quang*, *Hẻm Núi Thác Vàng*).
- **Hệ thống Gacha, Quả Cầu & Hướng dẫn Tân Thủ**: Lần đầu truy cập tặng 1 lượt Gacha miễn phí luôn mở khóa cây khởi đầu; nhận Quả Cầu khi đạt Cấp 5 tối đa và thưởng thêm **+1 Quả Cầu mỗi 5 giờ học**; bộ sưu tập hiển thị bóng đen 3D tư thế sẵn sàng + biểu tượng khóa cho vật phẩm chưa sở hữu.

## Bảo mật API Key & Lưu trữ cục bộ độc lập

- **Không nhúng API key vào app / frontend / Git**: Mọi script kiểm tra (`npm run security:audit`, `gitleaks`, `.githooks/pre-commit`, `.githooks/pre-push`) chặn tuyệt đối mọi secret trước khi commit/push/build.
- **Dữ liệu người dùng độc lập hoàn toàn trên từng máy**:
  - **macOS**: `~/Library/Application Support/Cloud Garden/`
  - **Windows**: `%APPDATA%\Cloud Garden\`
- **Stateless AI Gateway bảo mật (tùy chọn)**:
  - Trên máy chủ cá nhân của bạn: `CLOUD_GARDEN_GEMINI_API_KEY=... node gateway/server.mjs`
  - Hoặc deploy 24/7 lên Cloudflare Workers bằng `gateway/cloudflare-worker.mjs` (đặt secret bằng `npx wrangler secret put GEMINI_API_KEY`).
  - App luôn ưu tiên gọi AI Gateway (`CLOUD_GARDEN_AI_GATEWAY_URL`) khi có cấu hình; nếu mất mạng hoặc chạm rate-limit/429/503 sẽ **tự động fallback sang OCR offline** (Apple Vision trên macOS, Tesseract + PDF.js trên Windows).
- **Phòng thủ DDoS & Injection**: Kiểm tra magic bytes file, giới hạn kích thước byte trước khi parse (`413`), rate-limit sliding window (`429`), concurrency cap (`503`), origin check (`403`), schema validation nghiêm ngặt (`400`), header `x-goog-api-key` (không đưa key lên URL) và prompt-injection guard.

## Phát triển & Đóng gói

```bash
npm install
npm run build:ocr
npm test
npm run security:audit
npm run dist:mac   # hoặc npm run dist:win trên Windows
```
