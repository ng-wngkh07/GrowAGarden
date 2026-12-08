# Cloud Garden (GrowAGarden)

Ứng dụng học tập 3D **local-first** chạy độc lập trên **macOS** và **Windows**, đóng gói thành 1 ứng dụng desktop duy nhất bằng **Electron + Next.js Standalone**.

## Kiến trúc lưu trữ riêng tư & độc lập trên từng máy

- **Không có máy chủ trung tâm**: Toàn bộ dữ liệu học tập, cơ sở dữ liệu SQLite và file tài liệu người dùng tải lên đều chỉ xử lý và lưu trữ **cục bộ trên máy người dùng**.
- **Tách biệt hoàn toàn khỏi mã nguồn Git**: Các thư mục `data/`, `evidence/`, `.evidence-staging/`, `dist-desktop/`, `ocr-data/` được loại trừ trong `.gitignore` nên tài liệu cá nhân không bao giờ bị đưa vào mã nguồn hay gói cài đặt.
- **Mỗi máy / mỗi tài khoản OS có kho lưu trữ độc lập** (theo chuẩn `app.getPath("userData")` của Electron):
  - **macOS**: `~/Library/Application Support/Cloud Garden/`
    - `data/cloud-garden.db` (SQLite)
    - `evidence/` (thư mục tài liệu theo môn học)
    - `staging/` & `logs/`
  - **Windows**: `%APPDATA%\Cloud Garden\`
    - `data\cloud-garden.db`
    - `evidence\`
    - `staging\` & `logs\`
- **Server nội bộ cục bộ**: Ứng dụng chỉ lắng nghe trên `127.0.0.1` với port trống ngẫu nhiên khi chạy và tự tắt khi đóng cửa sổ ứng dụng.
- **Kiểm duyệt tài liệu 100% offline**:
  - **macOS**: Apple Vision + PDFKit (kèm lớp đọc nhanh `.txt`, `.md`, `.docx`).
  - **Windows**: `pdf-parse` + `tesseract.js` (`vie` + `eng` đóng gói sẵn offline) + `@napi-rs/canvas`.
  - Lớp **Gemini Vision Fallback** trong Cài đặt là **tùy chọn** và tắt hoàn toàn mặc định nếu người dùng không tự nhập API key.

## Phát triển cục bộ

Yêu cầu Node.js `>= 22.5` (khuyến nghị Node 24 LTS có `node:sqlite`).

```bash
npm install
npm run build:ocr
npm test
npm run dev
```

## Đóng gói ứng dụng Desktop (.dmg / .exe)

```bash
# Đóng gói cho macOS (.dmg và .zip trong dist-desktop/)
npm run dist:mac

# Đóng gói cho Windows (.exe NSIS installer & portable trong dist-desktop/)
npm run dist:win
```

## Build tự động trên GitHub Actions & Releases

Workflow `.github/workflows/build-desktop.yml` tự động:
1. Chạy `npm run build:ocr` và `npm test` trên cả `macos-latest` và `windows-latest`.
2. Đóng gói file cài đặt `.dmg`/`.zip` (macOS) và `.exe` (Windows) dưới dạng Artifacts.
3. Khi đẩy tag dạng `v*` (ví dụ `git tag v0.1.0 && git push origin v0.1.0`), tự động phát hành bản cài đặt lên mục **Releases** của repository.
