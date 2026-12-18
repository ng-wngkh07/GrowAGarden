# Cloud Garden 3.0 • Kiểm tra nhân vật beta 9

Nguồn là Cloud-Garden-55-GLB.zip do người dùng gửi, SHA-256 `3c8c894015556b1790d317517c6f187041ce5bad3aa4330924b00c4c802cdfb7`. Dữ liệu gốc trong public giữ nguyên. Chạy `python3 scripts/compact-glb.py /đường/dẫn/thư-mục-mới` từ gốc dự án để tạo bộ thu gọn. Sau khi chạy build:standalone, chép 55 tệp đã kiểm tra vào .next/standalone/public/models/characters trước khi đóng gói Electron. Bộ thử đã giảm từ 115.856.848 xuống 111.002.436 byte.

## Phạm vi

- Hàm fitSkin tạo xương gốc, thân, đầu, hai tay trên bản sao trong bộ nhớ. Tọa độ và trọng số lấy từ hình học sau khi căn trục. Chân thuộc phần gốc khi nghỉ. Tệp GLB nguồn mở ngoài app vẫn có cấu trúc ban đầu. Chưa có rig ngón tay, chân độc lập hay IK cho mười mẫu này.
- Các mẫu mới gắn xương gồm Doraemon 1 và 4, Pikachu 4 và 5, Charizard 2 và Mega X, Gojo 4 và Tanjiro 1–3. Giữ vật liệu, phụ kiện và định danh. Chỉnh hướng Doraemon 1, góc tay Tanjiro 1–2 và góc tay hai mẫu rồng. Asta dùng hướng nhìn mới.
- 14 mẫu chỉnh chuyển động nghỉ theo khớp sẵn có gồm Charizard 1, 3, 4, Mega Y và Gmax, Pikachu 1–3, Gojo 1–3, Naruto 3, Luffy 1 và Tanjiro 4. Pikachu 2 đổi trục đứng. Bộ điều khiển đặt góc theo thời gian từ tư thế gốc để tránh cộng dồn sai lệch. Các mẫu có clip nghỉ dùng tốc độ theo cấp, riêng Luffy 4 và Naruto 1 đã được giảm tốc.
- Tùy biến trang phục ở mức vật liệu 3D. Viền thắt lưng hoặc cổ dùng vị trí trước biến dạng của đỉnh để bám theo thân. Cấp tăng thay đổi màu, độ rộng và chỉ viền. Vẫn giữ trang phục nền. Chưa dựng lại từng bộ quần áo thành lưới riêng.

## Cách đọc phép thử

Phòng mô phỏng gọi cùng GardenScene3D với sảnh, chọn từng mẫu ở Xem toàn thân. Kiểm tra 100 khung mỗi mẫu, đo độ dịch chuyển trong hệ tọa độ của model và kiểm tra trọng số của mọi đỉnh skin. P95 tính từ 90 khoảng cập nhật cuối. Khoảng dài nhất bao gồm khởi tạo shader. Trong một phần phép đo, cửa sổ thử tuyệt chiêu khác chạy trên cùng máy. Không dùng số này để suy luận tốc độ GPU hoặc mức tiêu thụ pin. Kiểm tra 10 mô hình hình học tổng hợp trong Vitest tách biệt với kiểm tra trên Electron.

Kết quả beta 9 trên macOS arm64 đạt 52/52 lần tải mẫu, 5.200 khung, 959.254 đỉnh skin và 8.060 đỉnh lấy mẫu. Không gặp lỗi trọng số sau khi tải. Trung vị P95 giữa các mẫu là 21,0 ms, giá trị cao nhất 21,6 ms. Khoảng cập nhật dài nhất khi tính cả khởi tạo là 1.416,6 ms ở Gojo 5. Đã xem ảnh trước và sau cho toàn bộ cấp. Đã kiểm tra vào và thoát tuyệt chiêu cho Pikachu 2, Charizard Mega X, Gojo 4 và Tanjiro 1. Có thể thấy hiệu ứng sáng mạnh trong tuyệt chiêu. Chưa đo va chạm vải hoặc trượt chân trong mọi clip. Nghiệm thu kỹ thuật cho sảnh ở phạm vi trên.
