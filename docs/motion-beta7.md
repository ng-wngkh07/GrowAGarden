# Cloud Garden 3.0 beta 7 • Chuyển động trong phòng mô phỏng

**Chưa đạt bước 2.** Đã tải đủ 52 mẫu trong bản đóng gói riêng, kiểm tra ở phòng mô phỏng. Chưa xác nhận vòng lặp ở sảnh chính, độ tự nhiên, trang phục từng cấp hay độ trượt chân. Xem [dữ liệu tạo hình](appearance.md) và [danh sách clip](lobby-audit.md).

- Khớp và đỉnh thay đổi — 42 mẫu
- Không có khớp skin — 10 mẫu
- Đã đo 5200 khung. Có 0 đỉnh lỗi trọng số tại thời điểm chạy trên 748311 đỉnh skin.

So với bản 2.3.0 đang cài, toàn bộ 55 GLB trùng từng byte. Dung lượng tệp trong gói ứng dụng tăng từ 600.426.593 lên 602.454.261 byte khi cộng kích thước logic của tệp thường và bỏ qua liên kết tượng trưng. Chưa đo FPS đối chứng giữa hai bản.

Đo trực tiếp trên Electron macOS arm64 tại Xem toàn thân, 100 khung cập nhật cho mỗi mẫu. Đếm khớp tác động lên đỉnh và xương cha. Kiểm tra trọng số sau khi tải. Lấy tối đa 32 đỉnh mỗi mesh có skin, đo độ lệch lớn nhất so với khung đầu trong hệ tọa độ gốc của mẫu. Đơn vị từng mẫu có thể khác nhau. Mỗi cặp khung liên tiếp được tính một lần nếu ít nhất một khớp có góc đổi trên 0,00001 radian hoặc thay đổi vị trí hay tỉ lệ trên 0,00001 đơn vị. Chuyển động camera, quỹ đạo bay, phụ kiện rời và shader không tính. Góc lớn nhất là thay đổi trong một cặp khung của một khớp bất kỳ. Khoảng cách thời gian lớn nhất tính theo thời điểm gọi cập nhật, không đo GPU. Số cặp thay đổi không phải điểm chất lượng hay xác nhận tiếp đất.

| Tệp | Khớp | Đỉnh skin | Lỗi trọng số | Đỉnh đo | Độ lệch | Cặp thay đổi / 99 | Góc tối đa (°) | Khoảng dài nhất (ms) | Clip ứng viên |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| goku-lv1.glb | 22 | 1897 | 0 | 32 | 0.25877 | 99 | 0.448 | 83.1 | Idle |
| goku-lv2.glb | 23 | 2495 | 0 | 32 | 0.273452 | 99 | 0.978 | 21.2 | Idle |
| goku-lv3.glb | 26 | 2761 | 0 | 32 | 0.247538 | 99 | 0.471 | 20.9 | Idle |
| goku-lv4.glb | 22 | 1929 | 0 | 32 | 0.26853 | 99 | 0.449 | 21.6 | Idle |
| goku-lv5.glb | 22 | 4047 | 0 | 32 | 0.229566 | 99 | 0.398 | 21 | Idle |
| luffy-lv1.glb | 87 | 4499 | 0 | 512 | 0.025439 | 99 | 0.063 | 28.1 | — |
| luffy-lv2.glb | 28 | 10770 | 0 | 32 | 0.034385 | 99 | 0.582 | 27.8 | Idle |
| luffy-lv3.glb | 53 | 36880 | 0 | 64 | 0.055627 | 99 | 1.314 | 27.7 | standing |
| luffy-lv4.glb | 52 | 20673 | 0 | 64 | 0.987854 | 99 | 9.019 | 21.5 | WaitingAnimation |
| luffy-lv5.glb | 34 | 40595 | 0 | 736 | 0.016424 | 99 | 0.08 | 97.2 | Idle |
| doraemon-lv1.glb | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 20.9 | — |
| doraemon-lv2.glb | 17 | 62262 | 0 | 64 | 0.021125 | 99 | 0.183 | 69.5 | Idle |
| doraemon-lv3.glb | 17 | 61624 | 0 | 32 | 0.019907 | 98 | 0.182 | 222.8 | Idle |
| doraemon-lv4.glb | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 21.4 | — |
| doraemon-lv5.glb | 22 | 25918 | 0 | 32 | 0.108457 | 99 | 0.599 | 34.6 | idle |
| pikachu-lv1.glb | 19 | 2200 | 0 | 111 | 0.013152 | 99 | 0.05 | 21.6 | — |
| pikachu-lv2.glb | 34 | 2860 | 0 | 160 | 0.047143 | 99 | 0.06 | 21.6 | — |
| pikachu-lv3.glb | 33 | 2953 | 0 | 126 | 0.03442 | 99 | 0.049 | 20.9 | — |
| pikachu-lv4.glb | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 21.5 | — |
| pikachu-lv5.glb | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 41.7 | — |
| charizard-lv1.glb | 45 | 3030 | 0 | 128 | 0.026614 | 99 | 0.06 | 21.2 | — |
| charizard-lv2.glb | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 21.6 | — |
| charizard-lv3.glb | 30 | 3431 | 0 | 160 | 0.035499 | 99 | 0.056 | 27.8 | — |
| charizard-lv4.glb | 64 | 4471 | 0 | 160 | 0.067798 | 99 | 0.056 | 21.7 | — |
| charizard-mega-x.glb | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 21.7 | — |
| charizard-mega-y.glb | 70 | 5747 | 0 | 160 | 0.093945 | 99 | 0.062 | 21.7 | — |
| charizard-gmax.glb | 151 | 8970 | 0 | 256 | 0.038332 | 99 | 0.065 | 27.8 | — |
| ichigo-lv1.glb | 97 | 9545 | 0 | 32 | 0.076437 | 99 | 1.402 | 70.3 | Idle |
| ichigo-lv2.glb | 97 | 9545 | 0 | 32 | 0.07643 | 99 | 1.395 | 21.6 | Idle |
| ichigo-lv3.glb | 97 | 9545 | 0 | 32 | 0.077764 | 99 | 1.395 | 28.5 | Idle |
| ichigo-lv4.glb | 97 | 9545 | 0 | 32 | 0.079117 | 99 | 1.408 | 21.5 | Idle |
| ichigo-lv5.glb | 97 | 9545 | 0 | 32 | 0.080279 | 99 | 1.395 | 21.6 | Idle |
| asta-lv1.glb | 52 | 26193 | 0 | 160 | 0.015811 | 99 | 0.094 | 20.9 | Idle |
| asta-lv2.glb | 52 | 26193 | 0 | 160 | 0.038085 | 99 | 0.161 | 21.5 | Idle |
| asta-lv3.glb | 52 | 26193 | 0 | 160 | 0.038854 | 99 | 0.161 | 21.5 | Idle |
| asta-lv4.glb | 52 | 26193 | 0 | 160 | 0.039714 | 99 | 0.218 | 42 | Idle |
| asta-lv5.glb | 52 | 26193 | 0 | 160 | 0.04031 | 99 | 0.15 | 27.8 | Idle |
| naruto-lv1.glb | 123 | 2300 | 0 | 76 | 0.184924 | 98 | 8.205 | 21.6 | Idle |
| naruto-lv2.glb | 149 | 77500 | 0 | 88 | 0.058158 | 99 | 0.14 | 27.8 | Idle |
| naruto-lv3.glb | 53 | 5080 | 0 | 96 | 0.034447 | 99 | 0.056 | 21.5 | — |
| naruto-lv4.glb | 192 | 50621 | 0 | 64 | 0.050498 | 99 | 0.113 | 28.3 | Idle |
| naruto-lv5.glb | 218 | 21835 | 0 | 128 | 0.057195 | 99 | 0.131 | 20.9 | Idle |
| gojo-lv1.glb | 150 | 11124 | 0 | 224 | 0.011905 | 99 | 0.073 | 55.5 | — |
| gojo-lv2.glb | 34 | 13860 | 0 | 288 | 0.048031 | 99 | 0.056 | 27.5 | — |
| gojo-lv3.glb | 164 | 16277 | 0 | 256 | 0.017882 | 99 | 0.133 | 166.6 | — |
| gojo-lv4.glb | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 131.9 | — |
| gojo-lv5.glb | 52 | 27861 | 0 | 384 | 0.02794 | 99 | 0.179 | 159.6 | Idle |
| tanjiro-lv1.glb | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 21.4 | — |
| tanjiro-lv2.glb | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 21.3 | — |
| tanjiro-lv3.glb | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 21 | — |
| tanjiro-lv4.glb | 197 | 19772 | 0 | 160 | 0.025091 | 99 | 0.058 | 41.7 | — |
| tanjiro-lv5.glb | 103 | 13379 | 0 | 96 | 0.079984 | 99 | 0.511 | 159.2 | Idle |
