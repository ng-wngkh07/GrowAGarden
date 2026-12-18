# Cloud Garden 3.0 beta 6 • Chuyển động trong phòng mô phỏng

Đo trực tiếp trên Electron macOS arm64 tại Xem toàn thân, 100 khung cập nhật cho mỗi mẫu. Mỗi cặp khung liên tiếp được tính một lần nếu ít nhất một khớp có góc đổi trên 0,00001 radian hoặc thay đổi vị trí hay tỉ lệ trên 0,00001 đơn vị. Chuyển động camera, quỹ đạo bay, phụ kiện rời và shader không tính. Góc lớn nhất là thay đổi trong một cặp khung của một khớp bất kỳ. Khoảng cách thời gian lớn nhất tính theo thời điểm gọi cập nhật, không đo GPU. Số cặp thay đổi không phải điểm chất lượng hay xác nhận tiếp đất.

| Tệp | Khớp skin | Cặp thay đổi / 99 | Góc tối đa (°) | Khoảng dài nhất (ms) | Clip ứng viên |
|---|---:|---:|---:|---:|---|
| goku-lv1.glb | 45 | 99 | 0.449 | 34.8 | Idle |
| goku-lv2.glb | 45 | 99 | 0.978 | 21.7 | Idle |
| goku-lv3.glb | 45 | 99 | 0.471 | 21.7 | Idle |
| goku-lv4.glb | 45 | 99 | 0.462 | 21.6 | Idle |
| goku-lv5.glb | 45 | 99 | 0.398 | 21.6 | Idle |
| luffy-lv1.glb | 97 | 99 | 2.089 | 21.6 | — |
| luffy-lv2.glb | 33 | 99 | 0.574 | 21.6 | Idle |
| luffy-lv3.glb | 66 | 99 | 1.317 | 21.3 | standing |
| luffy-lv4.glb | 65 | 99 | 8.998 | 27.7 | WaitingAnimation |
| luffy-lv5.glb | 52 | 99 | 0.08 | 97.3 | Idle |
| doraemon-lv1.glb | 0 | 0 | 0 | 20.9 | — |
| doraemon-lv2.glb | 17 | 99 | 0.183 | 55.6 | Idle |
| doraemon-lv3.glb | 17 | 99 | 0.183 | 222.1 | Idle |
| doraemon-lv4.glb | 0 | 0 | 0 | 21.6 | — |
| doraemon-lv5.glb | 28 | 99 | 0.674 | 27.4 | idle |
| pikachu-lv1.glb | 19 | 99 | 1.516 | 21.4 | — |
| pikachu-lv2.glb | 45 | 99 | 1.826 | 20.9 | — |
| pikachu-lv3.glb | 33 | 99 | 1.524 | 21.5 | — |
| pikachu-lv4.glb | 0 | 0 | 0 | 20.9 | — |
| pikachu-lv5.glb | 0 | 0 | 0 | 27.8 | — |
| charizard-lv1.glb | 45 | 99 | 1.996 | 21.7 | — |
| charizard-lv2.glb | 0 | 0 | 0 | 21.7 | — |
| charizard-lv3.glb | 30 | 99 | 2.232 | 28.5 | — |
| charizard-lv4.glb | 72 | 99 | 1.085 | 21.6 | — |
| charizard-mega-x.glb | 0 | 0 | 0 | 48.8 | — |
| charizard-mega-y.glb | 104 | 99 | 0.805 | 21.6 | — |
| charizard-gmax.glb | 178 | 99 | 1.942 | 21.6 | — |
| ichigo-lv1.glb | 102 | 99 | 1.401 | 70.2 | Idle |
| ichigo-lv2.glb | 102 | 99 | 1.401 | 21.6 | Idle |
| ichigo-lv3.glb | 102 | 99 | 1.401 | 21.4 | Idle |
| ichigo-lv4.glb | 102 | 99 | 1.402 | 21.6 | Idle |
| ichigo-lv5.glb | 102 | 99 | 1.404 | 21.5 | Idle |
| asta-lv1.glb | 168 | 99 | 0.165 | 41.7 | Idle |
| asta-lv2.glb | 168 | 99 | 0.216 | 41.7 | Idle |
| asta-lv3.glb | 168 | 99 | 0.177 | 34.8 | Idle |
| asta-lv4.glb | 168 | 99 | 0.161 | 20.9 | Idle |
| asta-lv5.glb | 168 | 99 | 0.158 | 21.6 | Idle |
| naruto-lv1.glb | 123 | 99 | 8.172 | 21.4 | Idle |
| naruto-lv2.glb | 329 | 99 | 0.141 | 27.7 | Idle |
| naruto-lv3.glb | 66 | 99 | 1.797 | 21.6 | — |
| naruto-lv4.glb | 325 | 99 | 0.113 | 21.5 | Idle |
| naruto-lv5.glb | 423 | 99 | 0.131 | 27.8 | Idle |
| gojo-lv1.glb | 150 | 99 | 1.371 | 62.6 | — |
| gojo-lv2.glb | 44 | 99 | 2.113 | 28.3 | — |
| gojo-lv3.glb | 182 | 99 | 1.098 | 159.9 | — |
| gojo-lv4.glb | 0 | 0 | 0 | 138.9 | — |
| gojo-lv5.glb | 52 | 99 | 0.173 | 138.9 | Idle |
| tanjiro-lv1.glb | 0 | 0 | 0 | 34.7 | — |
| tanjiro-lv2.glb | 0 | 0 | 0 | 21.4 | — |
| tanjiro-lv3.glb | 0 | 0 | 0 | 21.4 | — |
| tanjiro-lv4.glb | 202 | 99 | 1.412 | 40.9 | — |
| tanjiro-lv5.glb | 112 | 99 | 0.511 | 152.8 | Idle |
