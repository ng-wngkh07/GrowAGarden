# Đối chiếu dữ liệu tạo hình theo cấp

So sánh trong cùng nhân vật bằng SHA-256 của dữ liệu mesh, accessor, bufferView, vật liệu, ảnh và texture nhúng. Bỏ qua tên tệp, clip và biến đổi node. Trùng dữ liệu vẫn có thể khác cách ghép hoặc phụ kiện trong app. Khác dữ liệu chưa chứng minh trang phục khác.

| GLB | Mesh | Vật liệu | Ảnh | Trùng mesh với | Trùng cả vật liệu và ảnh với |
|---|---:|---:|---:|---|---|
| asta-lv1.glb | 3 | 5 | 1 | — | — |
| asta-lv2.glb | 3 | 5 | 1 | asta-lv1.glb | asta-lv1.glb |
| asta-lv3.glb | 3 | 5 | 1 | asta-lv1.glb | — |
| asta-lv4.glb | 3 | 5 | 1 | asta-lv1.glb | — |
| asta-lv5.glb | 3 | 5 | 1 | asta-lv1.glb | — |
| charizard-gmax.glb | 5 | 4 | 4 | — | — |
| charizard-lv1.glb | 1 | 4 | 4 | — | — |
| charizard-lv2.glb | 3 | 3 | 3 | — | — |
| charizard-lv3.glb | 1 | 5 | 5 | — | — |
| charizard-lv4.glb | 5 | 5 | 5 | — | — |
| charizard-mega-x.glb | 7 | 7 | 5 | — | — |
| charizard-mega-y.glb | 5 | 5 | 3 | — | — |
| doraemon-lv1.glb | 26 | 6 | 0 | — | — |
| doraemon-lv2.glb | 2 | 3 | 3 | — | — |
| doraemon-lv3.glb | 1 | 1 | 3 | — | — |
| doraemon-lv4.glb | 9 | 8 | 0 | — | — |
| doraemon-lv5.glb | 1 | 1 | 2 | — | — |
| gojo-lv1.glb | 7 | 7 | 8 | — | — |
| gojo-lv2.glb | 3 | 9 | 2 | — | — |
| gojo-lv3.glb | 9 | 8 | 14 | — | — |
| gojo-lv4.glb | 1 | 1 | 1 | — | — |
| gojo-lv5.glb | 8 | 12 | 17 | — | — |
| goku-lv1.glb | 1 | 1 | 1 | — | — |
| goku-lv2.glb | 1 | 1 | 1 | — | — |
| goku-lv3.glb | 1 | 1 | 1 | — | — |
| goku-lv4.glb | 1 | 1 | 1 | — | — |
| goku-lv5.glb | 1 | 1 | 1 | — | — |
| ichigo-lv1.glb | 1 | 1 | 1 | — | — |
| ichigo-lv2.glb | 1 | 1 | 1 | ichigo-lv1.glb | — |
| ichigo-lv3.glb | 1 | 1 | 1 | ichigo-lv1.glb | — |
| ichigo-lv4.glb | 1 | 1 | 1 | ichigo-lv1.glb | — |
| ichigo-lv5.glb | 1 | 1 | 1 | ichigo-lv1.glb | — |
| luffy-lv1.glb | 16 | 1 | 1 | — | — |
| luffy-lv2.glb | 1 | 1 | 1 | — | — |
| luffy-lv3.glb | 2 | 2 | 2 | — | — |
| luffy-lv4.glb | 2 | 1 | 1 | — | — |
| luffy-lv5.glb | 1 | 23 | 12 | — | — |
| naruto-lv1.glb | 3 | 3 | 3 | — | — |
| naruto-lv2.glb | 1 | 3 | 3 | — | — |
| naruto-lv3.glb | 3 | 3 | 3 | — | — |
| naruto-lv4.glb | 1 | 2 | 2 | — | — |
| naruto-lv5.glb | 1 | 4 | 2 | — | — |
| pikachu-lv1.glb | 1 | 4 | 4 | — | — |
| pikachu-lv2.glb | 5 | 5 | 4 | — | — |
| pikachu-lv3.glb | 1 | 4 | 4 | — | — |
| pikachu-lv4.glb | 2 | 2 | 1 | — | — |
| pikachu-lv5.glb | 4 | 4 | 5 | — | — |
| tanjiro-lv1.glb | 5 | 5 | 3 | — | — |
| tanjiro-lv2.glb | 6 | 6 | 3 | — | — |
| tanjiro-lv3.glb | 1 | 9 | 0 | — | — |
| tanjiro-lv4.glb | 5 | 5 | 7 | — | — |
| tanjiro-lv5.glb | 2 | 3 | 3 | — | — |
