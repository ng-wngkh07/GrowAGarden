# Cloud Garden 3.0 beta 3 • Kết quả nghiệm thu ngày 17/12/2026

[Chạy với hồ sơ riêng](../dist-desktop/v3-beta3/Chay-thu.command) · [Ảnh và nhật ký đo](../dist-desktop/v3-beta3/qa/) · [Kiểm kê từng GLB](lobby-audit.md)

## 1. Thú đồng hành

Đã kiểm thử app macOS arm64 đóng gói bằng Playwright Electron. Mỗi lượt chạy dùng thư mục Chromium và CLOUD_GARDEN_DATA_DIR mới. Thử bắt đầu phiên với giờ tùy chọn lùi khoảng 20 phút, tạm dừng, tiếp tục, nộp ghi chú TXT mẫu rồi đóng tổng kết. Đây là kiểm tra tương tác, không phải bài đo sức bền 20 phút. Không sửa app trong /Applications.

Cú Mầm sử dụng sáu mesh ghép theo khớp. Ở sảnh, đầu quan sát và cánh chào. Khi học, đầu hạ và cánh thu vào. Tạm dừng làm mắt khép, thân hạ thấp và đầu nghiêng. Tiếp tục đưa thú về tư thế tập trung. Khi đóng tổng kết phiên đã hoàn tất, hai cánh dang trong chu kỳ ba giây. Kiểm tra tiếp đất, chế độ giảm chuyển động và hành vi chào mừng bằng kiểm thử Three.js. 40/40 kiểm thử dự án đạt. Ảnh hoàn thành beta 2 ghi nhận bảng tên 0 XP trong khi thanh trên hiện 35 XP. Beta 3 đưa XP vào điều kiện cập nhật cảnh, hai nơi cùng hiện 33 XP trong phiên thử mới.

## 2. Hiệu năng và chuyển động sảnh

Cùng máy, cửa sổ 1320 × 828, hồ sơ mới, cảnh khởi đầu. Dùng mã đo tạm trong renderer đếm bốn hàm draw WebGL2 và số chu kỳ requestAnimationFrame có lệnh vẽ. Một mẫu khoảng 2,5 giây mỗi ô, đo lần lượt. Một khung có thể chứa nhiều lượt vẽ đổ bóng. Đây không phải số khung được màn hình trình bày, mức điện năng hoặc thời gian GPU.

| Trạng thái | 2.3.0 khung có vẽ/s | Beta 3 khung có vẽ/s | 2.3.0 lệnh vẽ | Beta 3 lệnh vẽ |
|---|---:|---:|---:|---:|
| Sảnh | 139,1 | 59,9 | 60.204 | 27.450 |
| Học | 137,4 | 59,9 | 59.512 | 27.450 |
| Tạm dừng | 144,2 | 60,3 | 62.453 | 27.633 |
| Tiếp tục | 137,8 | 60,0 | 59.685 | 27.450 |

Lệnh vẽ mỗi khung tăng từ 173 lên 183. Số lệnh mỗi giây giảm chủ yếu nhờ giới hạn tần số. Beta 2 bỏ phần dư thời gian nên chỉ vẽ khoảng 48 lần/s ở 144 Hz. Beta 3 giữ mốc kế tiếp, có thể xen kẽ khoảng cách hai và ba nhịp màn hình. Chưa chứng minh chuyển động mượt hơn 2.3.0. Cần đo thời gian khung khi mở nhiều nhân vật và chạy lâu.

Tổng kích thước tệp theo lstat, bỏ thư mục, lần lượt 572,61 và 572,03 MiB. Dung lượng cấp phát du -sh là 582 và 621 MiB trên máy này. Riêng public/models cùng 130,26 MiB. Chưa đạt mục tiêu giảm dung lượng model.

Bộ chọn clip kiểm tra dữ liệu keyframe và tên, loại bỏ chuyển động không thích hợp thay vì chọn clip đầu tiên. Khi không có clip nghỉ, dừng action tấn công khi trở về sảnh. Lệnh kiểm kê từ thư mục dự án là `node --import tsx scripts/audit-lobby.mts`. 55 tệp gồm 3 phụ kiện, 28 nhân vật có clip ứng viên, 14 có skin cần kiểm tra dáng nghỉ, 10 thiếu skin. Chưa kiểm tra trực quan từng nhân vật, chưa tạo lại xương và trọng số cho từng mesh, chưa bổ sung Pokémon. Bước 2 chưa đạt. Theo thứ tự nghiệm thu, chưa bắt đầu các bước 3–5 trong lượt này.

Nhật ký baseline.log và beta3.log chứa số đo. Trường fps trong log là tần số callback, bảng trên sử dụng frames chia cho ms rồi nhân 1.000. Mã đo recheck.cjs dùng Playwright từ checkout DataFlow bên cạnh chỉ khi kiểm thử. Bản app không phụ thuộc vào checkout đó.
