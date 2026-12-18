# Cloud Garden RC9 · macOS Apple Silicon

[Ảnh RC7 và RC9](../dist-desktop/v3-rc9/qa/index.html) · [Số đo 52 mẫu](../dist-desktop/v3-rc9/qa/metrics.csv) · [Dữ liệu Electron](../dist-desktop/v3-rc9/qa/rc9.log) · [Nguồn model](glb-audit.md)

## Vật thể che nhân vật

Lớp trang phục tạo từ các đỉnh theo chiều cao có thể nối qua tay và thân. RC9 đã bỏ lớp này, vòng và hạt sáng, phụ kiện hình học dựng thêm và ánh màu quanh người. Hạt sáng môi trường tắt khi có nhân vật. Giữ nguyên file GLB, trang phục gốc, ba đạo cụ GLB, bóng trên đất và hiệu ứng khi chủ động kích hoạt tuyệt chiêu.

| Goku cấp 5 trước | Goku cấp 5 sau |
|---|---|
| ![RC7](../dist-desktop/v3-rc9/qa/rc7-goku.png) | ![RC9](../dist-desktop/v3-rc9/qa/rc9-goku.png) |

## Kiểm tra trên ứng dụng

Đo Electron từ ZIP giải nén trong hồ sơ thử ở chế độ Xem toàn thân, lần lượt 100 khung mỗi mẫu. Cả 52 mẫu có chuyển động, không ghi nhận mesh ngoài nguồn trong model, lớp trang phục phủ thêm, bề mặt nhận bóng hoặc lỗi trọng số. Đạt kiểm tra 20 điểm IK và đế chân trên 10 mẫu gắn xương bổ sung. Kiểm tra model sau khi thu đủ khung và chụp ảnh từng mẫu. Có 40 lần chuyển cấp nhanh trong 4 chuỗi, đều về đúng lựa chọn cuối. Không kiểm tra mọi góc camera hoặc mọi động tác tuyệt chiêu.

Đã chia tính toán đỉnh theo thời gian và giới hạn tải texture theo cả số pixel lẫn thời gian. Đối chiếu một lượt RC7 lưu trước đó và một lượt RC9 cùng thứ tự. Ngắt RAF là khoảng lâu nhất giữa hai lượt requestAnimationFrame trong lúc đổi và quan sát mẫu, không phải FPS màn hình. Chờ mẫu bao gồm thời gian điều khiển tự động. Ngắt chuyển động tính sau khi sẵn sàng. P95 ổn định bỏ qua 10 khung đầu.

| Chỉ số | RC7 trung vị | P95 | Max | RC9 trung vị | P95 | Max |
|---|---:|---:|---:|---:|---:|---:|
|Chờ mẫu (ms)|129.0|234|267|130.5|462|830|
|Ngắt RAF (ms)|16.2|41|54|12.3|87.1|167.3|
|Ngắt chuyển động (ms)|22.2|27.9|62.5|21.6|90.3|166.7|
|P95 ổn định (ms)|20.9|22.2|22.2|20.9|21.5|21.6|
|Liên kết shader|1.0|5|7|1.0|4|7|

Số mẫu có ngắt RAF trên 50 ms là 3/52. Ba khoảng ngắt lớn nhất thuộc gojo-lv5.glb (167.3 ms), gojo-lv3.glb (117.4 ms), gojo-lv1.glb (87.1 ms). Tải máy và bộ đệm có thể ảnh hưởng. RC8 trung gian có một lần thiếu mẫu Luffy cấp 5, ảnh cuối hiển thị Goku. Chưa xác định nguyên nhân. Lượt đo lại đủ 52 mẫu trên RC8 trùng thời điểm dựng RC9, có đỉnh 440,6 ms. Không dùng RC8 làm chuẩn.

## Đóng gói

ZIP 242.49 MB. Tệp thường trong ứng dụng 498.62 MB. Bản desktop thu nhỏ 12 ảnh quá 1.024 px, có thể giảm chi tiết khi phóng to. Giữ nguyên 150 ảnh khác và 57.132 vùng dữ liệu ngoài ảnh. Đã thử 61 bài kiểm thử, kiểm tra bảo mật dự án, PDF, OCR, mở bản sao cơ sở dữ liệu thử và kiểm tra SQLite. Sau khi đo, cập nhật hai tệp ghi công ở ngoài .app trong ZIP, đối chiếu lại nội dung ứng dụng và chữ ký.

Chỉ dùng thử nội bộ. Chưa xác nhận đủ quyền phân phối toàn bộ GLB, chưa có Developer ID và notarization, chưa kiểm thử Windows. Không thay bản cài chính.

## Kiểm tra lặp lại

Hai lượt riêng chạy Naruto rồi Gojo trên hai hồ sơ mới. Sau đó chạy lại [toàn bộ 52 mẫu](../dist-desktop/v3-rc9/qa/repeat.log) từ ZIP cuối trên hồ sơ mới, không chạy build song song. Đã đối chiếu 3.488 tệp và liên kết trong .app giữa hai lần giải nén. Không gộp kết quả các lượt.

| Ngắt RAF lớn nhất (ms) | Lượt chính | Riêng 1 | Riêng 2 | Lượt đủ 52 lần hai |
|---|---:|---:|---:|---:|
| Gojo cấp 1 | 87.1 | 30.8 | 20.4 | 13.7 |
| Gojo cấp 2 | 12.3 | 12.7 | 9.1 | 13.9 |
| Gojo cấp 3 | 117.4 | 14.2 | 12.2 | 16.2 |
| Gojo cấp 4 | 30.3 | 27.5 | 33.0 | 25.7 |
| Gojo cấp 5 | 167.3 | 22.5 | 12.6 | 15.0 |

Ở lượt đủ 52 lần hai, trung vị khoảng ngắt RAF là 13.5 ms, P95 195.4 ms, cao nhất 316.0 ms. Có 5 mẫu vượt 50 ms. Thời gian chờ P95 là 980 ms. Chưa loại trừ khựng khi chuyển. Trong lượt chính, bốn lệnh getProgramInfoLog của Gojo cấp 5 mất 33–46 ms mỗi lệnh. Chưa cô lập được nguyên nhân dao động giữa các lượt.

Đỉnh 316 ms ở lượt hai xuất hiện tại tanjiro-lv5.glb. Sau khi lưu đủ 52 ảnh và 52 bản ghi, bộ đo Playwright báo lỗi chờ Response.finished khi đóng trang. Kiểm tra độc lập scripts/check-character-qa.mjs đạt trên cả hai tập dữ liệu. Quy trình tự động lượt hai không thoát sạch.

Đã đổi bộ đo sang sự kiện requestfinished và kiểm tra phản hồi HTTP thành công. Chạy lại riêng Tanjiro cấp 1 đến 5, đủ 500 khung, thoát mã 0. Ngắt RAF lớn nhất từng cấp lần lượt là 25, 16.4, 7.8, 12.1, 30.7 ms. [Bộ đo](../dist-desktop/v3-rc9/qa/measure.cjs) và [nhật ký](../dist-desktop/v3-rc9/qa/tanjiro.log).
