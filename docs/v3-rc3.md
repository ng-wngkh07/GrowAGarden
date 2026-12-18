# Cloud Garden 3.0.0-rc.3 trên macOS Apple Silicon

[Ảnh đối chiếu beta 13 và RC3](../dist-desktop/v3-rc3/qa/index.html) · [Số liệu từng mẫu](../dist-desktop/v3-rc3/qa/rc3.log) · [Nguồn 3D](character-credits.md)

## Phạm vi

Bản thử dùng hồ sơ riêng qua Chay-thu.command. Không cài đè. ZIP 271,780,033 byte, SHA-256 `4960382500d1c3faa306e531402a7c5e92d9d170ebf113a12f4cfe4cc653014b`. Dung lượng tệp thường trong app từ 600,426,593 byte ở 2.3.0 xuống 560,112,532 byte, giảm 6.71%. Không tính symlink.

Giữ nguyên 55 tệp nguồn, gồm 52 mẫu và 3 đạo cụ. Mười mẫu thiếu skin có 11 xương mỗi mẫu, thêm đùi, cẳng chân và bàn chân hai bên. IK giải trong hệ trục nhân vật khi nghỉ, không ép buộc tư thế trong hoạt cảnh tấn công. 42 mẫu còn lại giữ rig gốc. Lớp áo dùng lưới con có chỉ mục, vật liệu và trọng số riêng, dùng chung xương với mẫu. Năm kiểu gồm đai, dải chéo, yếm, áo cổ V và áo dài. Lưới tạo khi nạp, không mô phỏng vật lý vải. Gojo cấp 4 được tính lại pháp tuyến trên bản sao. Độ dày được giới hạn theo tỷ lệ của các xương. Không dùng RC1 và RC2.

## Kiểm thử

61 bài kiểm thử đạt. Electron trong ZIP giải nén đã tải 52 mẫu, mỗi mẫu 100 khung trong Xem toàn thân, 1,058,128 đỉnh tính cả trang phục, không có trọng số sai. Độ lệch lớn nhất của 20 khớp cổ chân là 5.56e-16 và của 20 điểm thấp nhất gắn hoàn toàn với các bàn chân là 1.33e-15 đơn vị trong hệ tọa độ nhân vật. Chỉ đo khi nghỉ. Không chứng minh mọi đỉnh tiếp xúc địa hình hay mọi góc nhìn đều không xuyên áo.

Trung vị P95 sau 10 khung đầu là 20.9 ms, lớn nhất 21.6 ms. Beta 13 lần lượt là 20.9 và 21.6 ms. Khoảng cập nhật lớn nhất trong 100 khung là 1111.1 ms ở gojo-lv5.glb, beta 13 là 222.1 ms. RC3 biên dịch trước shader khi có hỗ trợ. Thời gian chờ từ thao tác chọn cấp đến khi công cụ thấy mẫu sẵn sàng có trung vị 310.5 ms và tối đa 1735 ms, gồm cả thời gian của Playwright. Phép đo 100 khung không bao gồm thời gian chờ này.

| Trạng thái | 2.3.0 Hz | Beta 13 Hz | RC3 Hz | 2.3.0 P95 ms | Beta 13 P95 ms | RC3 P95 ms | RC3 khoảng >33,33 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
|Sảnh|144.1|60.1|60.2|8.5|21.8|21.7|0|
|Học|136.4|60.2|60.1|8.7|22.4|21.8|0|
|Tạm dừng|143.4|60.1|60.0|8.1|22.3|22.0|0|
|Tiếp tục|139.1|60.1|60.1|8.4|22.4|21.8|0|

Một lần đo khoảng 5 giây mỗi trạng thái ở cảnh mặc định, đếm chu kỳ có lệnh WebGL2. Beta 13 dùng số đo lưu trước. RC3 giới hạn khoảng 60 lần vẽ/giây. Không suy ra mức tiêu thụ pin hay FPS của màn hình.

## Phát hành

Chữ ký ad hoc đã kiểm tra sau giải nén. Chưa có Developer ID, notarization, kết quả chạy trên Windows hay xác nhận quyền phân phối toàn bộ tài sản. 41 tệp không ghi giấy phép trong asset.extras. Chưa phát hành công khai.

## Đối chứng nhóm đổi mẫu chậm

10 mẫu có khoảng ngắt lớn nhất ở lượt RC3 đầu tiên được chạy lại trên hồ sơ đó. Sau đó thử riêng cùng 10 mẫu theo cùng thứ tự trên hai hồ sơ mới. Bảng tính bằng ms. Cột chờ tính từ lúc chọn cấp đến khi thấy mẫu sẵn sàng. Cột ngắt là khoảng cập nhật dài nhất trong 100 khung sau đó. Mỗi ô lấy từ một lượt thử, không đại diện cho mọi máy.

| Tệp | Beta 13 chờ | RC3 chờ | Beta 13 ngắt | RC3 ngắt | RC3 lượt đầu ngắt | RC3 mở lại ngắt |
|---|---:|---:|---:|---:|---:|---:|
|luffy-lv5.glb|268|223|83.3|83.3|527.9|77.1|
|doraemon-lv2.glb|208|263|55.7|62.5|354.1|48.7|
|doraemon-lv3.glb|400|411|202.1|194.4|375|209|
|ichigo-lv3.glb|60|103|21.7|27.7|375.1|27|
|asta-lv3.glb|207|265|34.7|34.7|375.8|27.8|
|gojo-lv2.glb|240|238|28.3|48.7|347.2|41.6|
|gojo-lv3.glb|191|241|167.4|166.2|632.1|173.5|
|gojo-lv5.glb|316|373|145.8|145.9|1111.1|132.7|
|tanjiro-lv4.glb|263|256|41.5|49.3|354.1|47.9|
|tanjiro-lv5.glb|189|55|159.7|159.3|604.2|158.9|
|Trung vị|224.0|248.5|69.5|72.9|375.5|62.9|

Còn hiện tượng khựng khi đổi mẫu. P95 sau 10 khung đầu không phản ánh độ trễ này. Chưa đủ cơ sở xác định nguyên nhân chỉ từ phép đo thời gian.

## Kiểm tra bổ sung

- [Đối chiếu SHA-256](../dist-desktop/v3-rc3/qa/proof.tsv) từ ZIP nguồn qua đóng gói lại khớp đủ 55 mục trong manifest. Kiểm tra Electron gồm 55 phản hồi, ghim, bỏ ghim và chuyển về bản đi kèm khi tệp đệm sai nội dung nhưng đúng kích thước.
- Mở bản sao SQLite thử nghiệm 2.3.0 trong RC3, thấy nút Tạm dừng, giữ nguyên mã phiên, trạng thái, giờ bắt đầu, thời lượng tạm dừng và XP. Kiểm tra toàn vẹn SQLite và khóa ngoại đạt. Không mở dữ liệu thật.
- Hai tiện ích MV3 qua Chrome với hồ sơ tạm. 104 ảnh đối chiếu tải được, tìm kiếm và bộ lọc đạt. Thử nộp TXT, xuất tuần, chuyển một dòng CSV qua hàm nhập và xuất của DataFlow, đọc lại trên Cloud Garden, kiểm tra gợi ý qua hàm phân tích của ARYM. Không thao tác qua UI của hai app kia.
- Kiểm tra bảo mật dự án đạt. Build còn bốn cảnh báo Turbopack về phạm vi quét tệp động. Unit test Node có cảnh báo URL tương đối khi tải Goku cấp 5. App Electron tải mẫu này thành công.
