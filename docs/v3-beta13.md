# Cloud Garden v3.0.0-beta.13 • Kết quả thử cục bộ

Phạm vi macOS Apple Silicon. [Hướng dẫn chạy thử](../dist-desktop/v3-beta13/HUONG-DAN.txt) · [Ảnh và số đo theo cấp](../dist-desktop/v3-beta13/qa/index.html) · [Cấu trúc rig](rig-beta9.md).

## 1. Đối chứng v2.3.0

Kích thước logic của các tệp thường trong gói ứng dụng giảm từ 600,426,593 xuống 556,238,640 byte (7.36%). Không tính liên kết tượng trưng. ZIP 271,566,704 byte. SHA-256 `17ee00c20cd1a2a6c0af84c3e9abc35774b43f2a3db67fe6b82ae8c042da6772`.

Đo trên cùng máy bằng hai hồ sơ tạm, 1320 × 828, mỗi trạng thái một mẫu khoảng 5 giây. Đếm các chu kỳ có lệnh WebGL2 và khoảng giữa chúng. Phép đo dùng cảnh mặc định. Không đo FPS màn hình, pin hoặc bộ nhớ GPU.

| Trạng thái | 2.3.0 lần vẽ/s | Beta 13 lần vẽ/s | 2.3.0 P95 ms | Beta 13 P95 ms | Chênh lệnh vẽ/s |
|---|---:|---:|---:|---:|---:|
| Sảnh | 128.0 | 60.1 | 10.7 | 21.8 | -53.0% |
| Học | 132.0 | 60.2 | 10.7 | 22.4 | -54.4% |
| Tạm dừng | 143.9 | 60.1 | 7.5 | 22.3 | -58.2% |
| Tiếp tục | 143.8 | 60.1 | 7.6 | 22.4 | -58.2% |

Nhịp vẽ bị giới hạn quanh 60 lần/giây. Số lệnh giảm chủ yếu do giới hạn này. Chưa thể kết luận bản mới mượt hơn bản cũ.

## 2. Nhân vật

Đã thử 52 mẫu, 100 khung mỗi mẫu, không có lỗi tải, hình học có chuyển động và không báo lỗi trọng số trên 959,254 đỉnh. P95 khoảng cập nhật sau 10 khung đầu có trung vị 20.9 ms, cao nhất 21.6 ms. Khoảng dài nhất tính cả tải mẫu là 222.1 ms ở doraemon-lv3.glb. Có thể khựng khi đổi mẫu. Đo trong chế độ Xem toàn thân, không đại diện cho cảnh nhiều nhân vật. Rig tạo lúc tải, phần chân của 10 mẫu mới dùng chung xương gốc. Trang phục được chỉnh viền vật liệu theo cấp. Chưa làm mô phỏng vải vật lý.

## 3. Kho cục bộ

Gói 55 GLB nén còn 61,787,706 byte. Đã xác minh mã băm 55 phản hồi qua Electron, ghim và bỏ ghim Goku rồi thử tệp sai có cùng độ dài. App dùng lại gói đi kèm. Bản beta 10 có lỗi giải nén và beta 12 bị ghi cache phòng mô phỏng vào vùng đã ký. Chỉ dùng bản beta 13.

## 4. Chrome

Thử tiện ích MV3 bằng hai hồ sơ Chrome tạm. Đã nạp tiện ích, mở trang popup và tab mới, đọc lịch mẫu ARYM, giữ hẹn giờ sau tải lại, từ chối lịch hỏng, xóa lịch và đặt lại. Không cài vào hồ sơ chính. Chưa thử Edge.

## 5. Trao đổi học tập

Đã tạo một phiên mẫu bằng cách chọn giờ trước đó và nộp TXT trong Electron. CSV từ Nhật ký qua importCsvBytes và exportVerifiedCsv của DataFlow rồi quay lại chế độ xem trước. Đã đọc gợi ý bằng parse_ai_preference_notes thật của Agent Học Tập. Chưa thao tác qua giao diện hai dự án kia. Không tự gửi dữ liệu, cộng XP từ CSV hay thay đổi lịch. Mã lô dùng để so khớp và loại trùng, không phải chữ ký bảo mật.

56 kiểm thử đạt. Bản ký ad hoc, chưa notarize, chưa phát hành, chưa kiểm tra Windows hoặc di trú hồ sơ thật.
