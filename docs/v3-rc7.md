# Cloud Garden 3.0.0-rc.7 · macOS Apple Silicon

[Ảnh RC4 và RC7](../dist-desktop/v3-rc7/qa/index.html) · [Số đo từng mẫu](../dist-desktop/v3-rc7/qa/metrics.csv) · [Nhật ký RC7](../dist-desktop/v3-rc7/qa/rc7.log)

## Chuyển nhân vật

Giữ tối đa một nhân vật cũ chuyển động trong lúc tải mẫu mới. Khởi tạo trước các texture, nhường lượt vẽ giữa các đợt tải và biên dịch shader theo đúng bộ đệm hình ảnh của RenderPass. Dùng số nguồn sáng ổn định giữa các cấp. Đợi đạo cụ trước khi chuyển sang nhân vật mới và loại kết quả đã hết hiệu lực nếu đổi cấp liên tục.

Đo trong Electron ở chế độ Xem toàn thân, hai hồ sơ thử mới, cùng thứ tự, mỗi mẫu 100 khung. Theo dõi WebGL qua Playwright. Mỗi dòng bên dưới tổng hợp 52 mẫu, đơn vị ms trừ số lần liên kết. Chờ mẫu tính từ thao tác bấm cấp đến khi giao diện báo sẵn sàng, bao gồm thời gian công cụ. Ngắt RAF đo khoảng cách lớn nhất giữa hai lượt requestAnimationFrame trong cả quá trình. Ngắt chuyển động chỉ đo sau khi mẫu sẵn sàng. P95 ổn định bỏ qua 10 khung đầu. Các số này không đo trực tiếp FPS màn hình.

| Số đo | RC4 trung vị | P95 | Max | RC7 trung vị | P95 | Max |
|---|---:|---:|---:|---:|---:|---:|
|Chờ mẫu (ms)|138.0|442|1107|129.0|234|267|
|Ngắt RAF (ms)|34.6|162.1|222.6|16.2|41|54|
|Ngắt chuyển động (ms)|34.7|160.5|222.1|22.2|27.9|62.5|
|P95 ổn định (ms)|20.9|21.6|21.6|20.9|22.2|22.2|
|Liên kết shader|6.0|11|16|1.0|5|7|

Số mẫu có khoảng ngắt RAF vượt 50 ms giảm từ 13 xuống 1. Tổng số lệnh liên kết shader từ 323 xuống 82. Năm khoảng ngắt RAF cao nhất của RC7 gồm asta-lv1.glb (54 ms), luffy-lv5.glb (49.9 ms), charizard-lv1.glb (41 ms), ichigo-lv1.glb (40 ms), gojo-lv4.glb (38.4 ms). Mỗi cấu hình được đo một lượt trên máy này. Bộ đệm GPU, tải hệ thống và thứ tự có thể ảnh hưởng.

## Đo lại Asta cấp 1

Mỗi lượt dùng một hồ sơ Electron mới trên RC7, chuyển từ Ichigo cấp 5 sang Asta cấp 1. Ba lượt này được tính riêng. Trong lượt đo đủ 52 mẫu, Asta cấp 1 có khoảng ngắt RAF 54 ms và khoảng ngắt chuyển động sau khi sẵn sàng 62,5 ms. Chưa thể loại trừ hiện tượng khựng ngắn.

| Lượt | Ngắt RAF lớn nhất (ms) | Chờ sẵn sàng (ms) | Ngắt sau khi sẵn sàng lớn nhất (ms) |
|---|---|---|---|
| 1 | 35.1 | 191 | 34.7 |
| 2 | 35.7 | 159 | 27.7 |
| 3 | 36.8 | 137 | 34.6 |

## Dung lượng

Tệp thường trong ứng dụng từ 561.48 MB xuống 495.97 MB, giảm 11.67%. ZIP từ 271.88 MB xuống 242.39 MB, giảm 10.85%. Đơn vị thập phân. Loại tệp bản đồ mã nguồn PDF và gói WASM nhúng dành cho trình duyệt khỏi bản desktop. Giữ các biến thể WASM dùng bởi Node. Chỉ thu nhỏ 12 ảnh có cạnh dài trên 1.024 px trong bản đóng gói nên có thể mất chi tiết khi phóng to. 150 ảnh khác và 57.132 vùng dữ liệu ngoài ảnh trùng bản gốc. Thư mục public và ZIP nguồn giữ nguyên.

## Kiểm tra bổ sung

- 61 bài kiểm thử đạt. Kiểm tra bảo mật dự án đạt. Build còn cảnh báo Turbopack về phạm vi quét tệp động.
- 52 mẫu có chuyển động, đủ trang phục, không nhận bóng, không ghi nhận lỗi trọng số. Kiểm tra 20 điểm bàn chân của mười rig bổ sung.
- 40 lần đổi cấp nhanh trong bốn chuỗi, cả bốn chuỗi dừng đúng cấp cuối. Mỗi chuỗi chờ thêm 100 khung và 500 ms để phát hiện tải muộn.
- Sảnh, học, tạm dừng, tiếp tục lần lượt đạt 60.0, 60.0, 60.1, 60.1 lượt vẽ WebGL/giây ở cảnh mặc định trong khoảng 5 giây mỗi trạng thái.
- Thử PDF và OCR bằng thư viện đóng gói. Mở lại bản sao SQLite thử nghiệm 2.3.0, kiểm tra phiên và toàn vẹn dữ liệu. Thử CSV với các hàm của DataFlow và bộ đọc gợi ý của Agent Học Tập. Không thay đổi bản cài chính.
- Chưa phát hành. Chữ ký ad hoc, chưa có Developer ID hoặc notarization, chưa kiểm tra Windows. Còn 41 GLB không ghi giấy phép trong metadata. Xem [bảng nguồn](character-credits.md).
