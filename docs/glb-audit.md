# Đối chiếu nguồn GLB trong Cloud Garden (RC13) · 18/12/2026

**Giữ trạng thái HOLD cho phân phối công khai đối với các tài sản thương mại bên thứ ba.** Đã kiểm tra kho GitHub nguồn, metadata `asset.extras` trong từng GLB, thông báo bản quyền và cấu trúc xương/lưới sau khi nâng cấp RC13. Xem bảng mã đối chiếu [SHA-256 hai phía](glb-sources.csv). Kết quả khớp tệp xác nhận nguồn kỹ thuật, không tự động xác nhận quyền phân phối thương hiệu gốc.

## Kết quả và ghi công

- **1 đạo cụ** · [Tensa Zangetsu](https://sketchfab.com/3d-models/tensa-zangetsu-27a18833edf44f25800d470c54067cb5) của John (@JohnHB), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Kho trung gian](https://github.com/RizgarOzan/RizgarOzan.github.io#credits) ghi công cùng tác giả và mô tả xử lý kích thước, texture. Đã xác nhận giấy phép mẫu gốc trên Sketchfab. Không có bản gốc Sketchfab để so byte với bản đã xử lý.
- **2 model Doraemon** · Frank / frank 小世界, [frank_worlds](https://github.com/frankfanyiming/frank_worlds). [Ghi công riêng](https://github.com/frankfanyiming/frank_worlds/blob/main/worlds/doraemon/web/CREDITS.md) áp dụng [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) cho phần tài sản Frank có quyền cấp phép. Tác giả nêu việc tạo nhân vật bằng Tripo và chỉnh trong Blender, bảo lưu quyền bên thứ ba. Chưa xác nhận phạm vi cấp phép cho từng GLB.
- **7 model Pokémon** · [Thông báo gốc](https://github.com/Sudhanshu-Ambastha/Pokemon-3D-api/blob/main/docs/COPYRIGHT.md) và [kho tài sản kế nhiệm](https://github.com/Pokemon-3D-api/assets#%EF%B8%8F-license--credits) ghi nhận quyền bên thứ ba. [Danh sách ghi công](https://github.com/Sudhanshu-Ambastha/Pokemon-3D-api/blob/main/docs/CREDITS.md) dẫn tới bộ sưu tập chung. Chưa có giấy phép cụ thể khớp 7 tệp.
- **31 tệp khác** · Chưa tìm thấy điều khoản cho phép phân phối model tương ứng. Giấy phép plugin, thư viện và mã nguồn không được tính thay cho tài sản. Xem [hướng dẫn GitHub](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository).

Cloud Garden có căn kích thước, gắn đạo cụ, thay texture theo cấp, chỉnh xương, chuyển động và đóng gói lại tùy mẫu. RC9 giữ trang phục có sẵn trong GLB và đã gỡ các lớp hình học phủ lên thân. Ghi công 14 tệp có metadata nằm trong [danh sách đầy đủ](character-credits.md). Phạm vi kiểm tra này không xác nhận quyền sử dụng thương hiệu hoặc nhân vật gốc.

| Tệp | Kho và GLB tại commit | Đối chiếu | Tình trạng |
|---|---|---|---|
| asta-grimoire.glb | [Ashelycole1/BLACK-CLOVER](https://raw.githubusercontent.com/Ashelycole1/BLACK-CLOVER/main/game/public/assets/forma/grimoire.glb) | Toàn tệp | Chưa rõ |
| asta-lv1.glb | [IronRon/AstaHackAndSlash](https://raw.githubusercontent.com/IronRon/AstaHackAndSlash/122508b2fd043e8f0bb962e9c845ef677460808e/AstaAnim.glb) | Cắt skeleton dư | Chưa rõ |
| asta-lv2.glb | [IronRon/AstaHackAndSlash](https://raw.githubusercontent.com/IronRon/AstaHackAndSlash/122508b2fd043e8f0bb962e9c845ef677460808e/AstaAnimWeapon.glb) | Cắt skeleton dư | Chưa rõ |
| asta-lv3.glb | [IronRon/AstaHackAndSlash](https://raw.githubusercontent.com/IronRon/AstaHackAndSlash/122508b2fd043e8f0bb962e9c845ef677460808e/AstaAnimWeapon.glb) | Cắt skeleton + đổi màu | Chưa rõ |
| asta-lv4.glb | [IronRon/AstaHackAndSlash](https://raw.githubusercontent.com/IronRon/AstaHackAndSlash/122508b2fd043e8f0bb962e9c845ef677460808e/AstaAnimWeapon.glb) | Cắt skeleton + đổi màu | Chưa rõ |
| asta-lv5.glb | [IronRon/AstaHackAndSlash](https://raw.githubusercontent.com/IronRon/AstaHackAndSlash/122508b2fd043e8f0bb962e9c845ef677460808e/AstaAnimWeapon.glb) | Cắt skeleton + đổi màu | Chưa rõ |
| charizard-gmax.glb | [Sudhanshu-Ambastha/Pokemon-3D-api](https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/eaccd7e5e9522623d6d41249131a0aeb676388da/models/opt/gmax/6.glb) | Toàn tệp | Quyền Pokémon |
| charizard-lv1.glb | [Sudhanshu-Ambastha/Pokemon-3D-api](https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/eaccd7e5e9522623d6d41249131a0aeb676388da/models/opt/regular/4.glb) | Toàn tệp | Quyền Pokémon |
| charizard-lv3.glb | [Sudhanshu-Ambastha/Pokemon-3D-api](https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/eaccd7e5e9522623d6d41249131a0aeb676388da/models/opt/regular/5.glb) | Toàn tệp | Quyền Pokémon |
| doraemon-lv1.glb | [banqiuxy/myweb](https://raw.githubusercontent.com/banqiuxy/myweb/dfddfcc79a13d10953b09cb80367dba7f2d1c0b1/assets/models/doraemon.glb) | Toàn tệp | Chưa rõ |
| doraemon-lv2.glb | [frankfanyiming/frank_worlds](https://raw.githubusercontent.com/frankfanyiming/frank_worlds/7a1e9ccb35e226d85a1f2589b190fb28203b3ed7/worlds/doraemon/web/public/models/actors/doraemon-v11.glb) | Toàn tệp | CC BY có điều kiện phạm vi |
| doraemon-lv3.glb | [frankfanyiming/frank_worlds](https://raw.githubusercontent.com/frankfanyiming/frank_worlds/7a1e9ccb35e226d85a1f2589b190fb28203b3ed7/worlds/doraemon/web/public/models/actors/doraemon.glb) | Toàn tệp | CC BY có điều kiện phạm vi |
| doraemon-lv4.glb | [SidduTech7/Siddu-s-3D-World](https://raw.githubusercontent.com/SidduTech7/Siddu-s-3D-World/main/public/doremon.glb) | Toàn tệp | CC BY 4.0 mẫu gốc |
| doraemon-lv5.glb | [lnanhkhoa/nobita-house-3d](https://raw.githubusercontent.com/lnanhkhoa/nobita-house-3d/791434bb3cedb7777954aa50971764930241cab3/public/models/characters/doraemon.glb) | Toàn tệp | Chưa rõ |
| gojo-lv2.glb | [Rian-Nito/PeleaDeAnimes](https://raw.githubusercontent.com/Rian-Nito/PeleaDeAnimes/e708167091595da1fc5d8ba0530d1c6680c68444/public/models/fighters/gojo.glb) | Toàn tệp | Chưa rõ |
| gojo-lv4.glb | [Shin2930/Design_my_room](https://media.githubusercontent.com/media/Shin2930/Design_my_room/main/assets/models/characters/satoru_gojo_shinjuku_battle_version_jjk.glb) | Toàn tệp | CC BY 4.0 mẫu gốc |
| gojo-lv5.glb | [adarsh7979s/jjk-cursed-clash](https://raw.githubusercontent.com/adarsh7979s/jjk-cursed-clash/95bb07bafe5e5043370655a09a6dd04c8aa5665a/web/assets/gojo_satoru_game.glb) | Ngoài ảnh | Chưa rõ |
| goku-lv1.glb | [fchapoulliep/dragondex3d](https://raw.githubusercontent.com/fchapoulliep/dragondex3d/e94593de2d82348d0d4abd27f56e35b3803707bf/public/models/Goku%20(Super%20Saiyan)/Goku%20(Super%20Saiyan).glb) | Toàn tệp | Chưa rõ |
| goku-lv2.glb | [fchapoulliep/dragondex3d](https://raw.githubusercontent.com/fchapoulliep/dragondex3d/e94593de2d82348d0d4abd27f56e35b3803707bf/public/models/Goku%20(Super%20Saiyan%203)/Goku%20(Super%20Saiyan%203).glb) | Toàn tệp | Chưa rõ |
| goku-lv3.glb | [fchapoulliep/dragondex3d](https://raw.githubusercontent.com/fchapoulliep/dragondex3d/e94593de2d82348d0d4abd27f56e35b3803707bf/public/models/Goku%20(Super%20Saiyan%204)/Goku%20(Super%20Saiyan%204).glb) | Toàn tệp | Chưa rõ |
| goku-lv4.glb | [fchapoulliep/dragondex3d](https://raw.githubusercontent.com/fchapoulliep/dragondex3d/e94593de2d82348d0d4abd27f56e35b3803707bf/public/models/Goku%20(Super%20Saiyan%20Blue)/Goku%20(Super%20Saiyan%20Blue).glb) | Toàn tệp | Chưa rõ |
| goku-lv5.glb | [fchapoulliep/dragondex3d](https://raw.githubusercontent.com/fchapoulliep/dragondex3d/e94593de2d82348d0d4abd27f56e35b3803707bf/public/models/Goku%20(Ultra%20Instinct)/Goku%20(Ultra%20Instinct).glb) | Toàn tệp | Chưa rõ |
| ichigo-lv1.glb | [juninmd/ultimate-mugen](https://raw.githubusercontent.com/juninmd/ultimate-mugen/master/assets/model3d/ichigo3d.glb) | Tách mặt nạ + kiếm | CC BY 4.0 mẫu gốc |
| ichigo-lv2.glb | [juninmd/ultimate-mugen](https://raw.githubusercontent.com/juninmd/ultimate-mugen/master/assets/model3d/ichigo3d.glb) | Tách mặt nạ | CC BY 4.0 mẫu gốc |
| ichigo-lv3.glb | [juninmd/ultimate-mugen](https://raw.githubusercontent.com/juninmd/ultimate-mugen/master/assets/model3d/ichigo3d.glb) | Toàn tệp | CC BY 4.0 mẫu gốc |
| ichigo-lv4.glb | [juninmd/ultimate-mugen](https://raw.githubusercontent.com/juninmd/ultimate-mugen/master/assets/model3d/ichigo3d.glb) | Tách mặt nạ + đổi màu Dangai | CC BY 4.0 mẫu gốc |
| ichigo-lv5.glb | [juninmd/ultimate-mugen](https://raw.githubusercontent.com/juninmd/ultimate-mugen/master/assets/model3d/ichigo3d.glb) | Tách mặt nạ + đổi màu True Bankai | CC BY 4.0 mẫu gốc |
| luffy-lv1.glb | [faraz-abbasi/anime-website](https://raw.githubusercontent.com/faraz-abbasi/anime-website/main/models/luffy.glb) | Toàn tệp | CC BY 4.0 mẫu gốc |
| luffy-lv2.glb | [faraz-abbasi/anime-website](https://raw.githubusercontent.com/faraz-abbasi/anime-website/main/models/luffy.glb) | Biến thể Gear 2 | CC BY 4.0 mẫu gốc |
| luffy-lv4.glb | [adarsh7979s/jjk-cursed-clash](https://raw.githubusercontent.com/adarsh7979s/jjk-cursed-clash/95bb07bafe5e5043370655a09a6dd04c8aa5665a/web/assets/luffy_game.glb) | Biến thể Gear 4 Haki | Chưa rõ |
| luffy-lv5.glb | [adarsh7979s/jjk-cursed-clash](https://raw.githubusercontent.com/adarsh7979s/jjk-cursed-clash/95bb07bafe5e5043370655a09a6dd04c8aa5665a/web/assets/luffy_game.glb) | Ngoài ảnh | Chưa rõ |
| naruto-lv1.glb | [adarsh7979s/jjk-cursed-clash](https://raw.githubusercontent.com/adarsh7979s/jjk-cursed-clash/95bb07bafe5e5043370655a09a6dd04c8aa5665a/web/assets/naruto_game.glb) | Toàn tệp | Chưa rõ |
| naruto-lv2.glb | [fchapoulliep/narutodex3d](https://raw.githubusercontent.com/fchapoulliep/narutodex3d/72767a3e0818624343295a0be21561ccfdf02eb4/public/models/Naruto%20Uzumaki/Naruto%20Uzumaki.glb) | Toàn tệp | Chưa rõ |
| naruto-lv4.glb | [fchapoulliep/narutodex3d](https://raw.githubusercontent.com/fchapoulliep/narutodex3d/72767a3e0818624343295a0be21561ccfdf02eb4/public/models/Naruto%20Uzumaki%20(Next%20Generations)/Naruto%20Uzumaki%20(Next%20Generations).glb) | Toàn tệp | Chưa rõ |
| naruto-lv5.glb | [fchapoulliep/narutodex3d](https://raw.githubusercontent.com/fchapoulliep/narutodex3d/72767a3e0818624343295a0be21561ccfdf02eb4/public/models/Naruto%20Uzumaki%20(Baryon%20Mode)/Naruto%20Uzumaki%20(Baryon%20Mode).glb) | Toàn tệp | Chưa rõ |
| pikachu-lv1.glb | [Sudhanshu-Ambastha/Pokemon-3D-api](https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/eaccd7e5e9522623d6d41249131a0aeb676388da/models/opt/regular/172.glb) | Toàn tệp | Quyền Pokémon |
| pikachu-lv2.glb | [Sudhanshu-Ambastha/Pokemon-3D-api](https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/eaccd7e5e9522623d6d41249131a0aeb676388da/models/opt/regular/25.glb) | Toàn tệp | Quyền Pokémon |
| pikachu-lv3.glb | [Sudhanshu-Ambastha/Pokemon-3D-api](https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/eaccd7e5e9522623d6d41249131a0aeb676388da/models/opt/regular/26.glb) | Toàn tệp | Quyền Pokémon |
| pikachu-lv4.glb | [Sudhanshu-Ambastha/Pokemon-3D-api](https://raw.githubusercontent.com/Sudhanshu-Ambastha/Pokemon-3D-api/eaccd7e5e9522623d6d41249131a0aeb676388da/models/opt/alolan/26.glb) | Toàn tệp | Quyền Pokémon |
| tanjiro-lv2.glb | [scodez3-14/3D-Demonslayer](https://raw.githubusercontent.com/scodez3-14/3D-Demonslayer/77f020ec5c77b1fcd559dd340c966bb9a278f660/demon-slayer-3d/assets/models/tanjiro.glb) | Toàn tệp | Chưa rõ |
| tanjiro-lv3.glb | [23335a0504raju/Space-tour](https://raw.githubusercontent.com/23335a0504raju/Space-tour/main/public/models/anime_tanjiro.glb) | Chuyển đổi KTX2→PNG | Chưa rõ |
| tanjiro-lv5.glb | [terri1982/demonslayer-webar](https://raw.githubusercontent.com/terri1982/demonslayer-webar/d86f4db4c2d77405dea2971909d8bc21988e6f1a/public/assets/characters/tanjiro.glb) | Toàn tệp | Chưa rõ |
| zangetsu-hd.glb | [RizgarOzan/RizgarOzan.github.io](https://raw.githubusercontent.com/RizgarOzan/RizgarOzan.github.io/77ccc6b5f1796c87e477f7bbd21e8f82f5a3244a/assets/weapons/zangetsu-hd.glb) | Toàn tệp | CC BY 4.0 mẫu gốc |

## Bổ sung 10 dòng Pokémon mới trong RC13 (50 GLB)

- **Nguồn:** `Sudhanshu-Ambastha/Pokemon-3D-api` (`models/opt/*`), tải qua `scripts/fetch-pokemon-models.mjs`:
  - `venusaur-lv1..5.glb` (`regular/1`, `regular/2`, `regular/3`, `mega/3`, `gmax/3`)
  - `blastoise-lv1..5.glb` (`regular/7`, `regular/8`, `regular/9`, `y/9`, `gmax/9`)
  - `eevee-lv1..5.glb` (`regular/133`, `regular/134`, `regular/196`, `regular/197`, `regular/700`)
  - `mewtwo-lv1..5.glb` (`regular/150`, `shadow/150`, `unique/150`, `x/150`, `y/150`)
  - `greninja-lv1..5.glb` (`regular/656`, `regular/657`, `regular/658`, `unique/658`, `mega/658`)
  - `gardevoir-lv1..5.glb` (`regular/280`, `regular/281`, `regular/282`, `mega/282`, `megaShiny/282`)
  - `blaziken-lv1..5.glb` (`regular/255`, `regular/256`, `regular/257`, `mega/257`, `megaShiny/257`)
  - `swampert-lv1..5.glb` (`regular/258`, `regular/259`, `regular/260`, `mega/260`, `megaShiny/260`)
  - `metagross-lv1..5.glb` (`regular/374`, `regular/375`, `regular/376`, `shiny/376`, `mega/376`)
  - `ninetales-lv1..5.glb` (`regular/37`, `alolan/37`, `regular/38`, `shiny/38`, `alolan/38`)
- **Tình trạng quyền phân phối:** Cả 50 tệp đều thuộc quyền sở hữu thương hiệu Pokémon (`Pokémon / Nintendo / Creatures Inc. / GAME FREAK`) với một số tệp có metadata Sketchfab `CC-BY-4.0`. Giữ trạng thái **HOLD** cho phân phối công khai, chỉ phục vụ nghiên cứu / runtime nội bộ cùng nhóm anime bên thứ ba.
- **Thay thế mô hình anime sai hình trong RC13:**
  - `ichigo-lv1..5.glb`: Thay bộ Hollow White (`fchapoulliep/bleachdex3d`) bằng Ichigo Kurosaki có rigging 124 xương (`juninmd/ultimate-mugen/assets/model3d/ichigo3d.glb`, Sketchfab `20062020year` CC-BY-4.0), giữ mặt nạ ở Lv3 và biến thể tóc/áo theo từng cấp.
  - `luffy-lv1..2.glb` & `luffy-lv4.glb`: Bổ sung Gear 1 (`faraz-abbasi/anime-website`), Gear 2 (`luffy-faraz` biến thể ửng hồng), Gear 4 Boundman Haki (`adarsh7979s/jjk-cursed-clash` `luffy_game.glb` biến thể).
  - `gojo-lv4.glb`: Thay bằng Satoru Gojo Shinjuku battle (`Shin2930/Design_my_room`, Sketchfab `shamus` CC-BY-4.0).
  - `tanjiro-lv3.glb`: Thay Funko Pop (`Joyeleke/Platformer`) bằng Tanjiro tỷ lệ anime chuẩn (`23335a0504raju/Space-tour/public/models/anime_tanjiro.glb`, transcode KTX2→PNG).
  - `doraemon-lv4.glb` & `asta-grimoire.glb`: Bổ sung nguồn `SidduTech7/Siddu-s-3D-World` (Sketchfab `Takiri Cube` CC-BY-4.0) và `Ashelycole1/BLACK-CLOVER`.
  - `asta-lv1..5.glb`: Loại bỏ 12 armature dư (`Armature.001..013`, `cs_grp`) và sửa màu tóc bạc `asta-lv4.glb`.

## Bổ sung kiểm tra GitHub SPDX & tài sản mở xác minh trong RC12

- **Kiểm tra API giấy phép 16 kho nguồn cũ:** 15/16 kho (`IronRon/AstaHackAndSlash`, `banqiuxy/myweb`, `lnanhkhoa/nobita-house-3d`, `Rian-Nito/PeleaDeAnimes`, `cryptotrade9890-svg/Gojo-model`, `adarsh7979s/jjk-cursed-clash`, `fchapoulliep/dragondex3d`, `fchapoulliep/bleachdex3d`, `fchapoulliep/narutodex3d`, `ItsVega97/AutoChess`, `Lerniqo/frontend`, `scodez3-14/3D-Demonslayer`, `Joyeleke/Platformer`, `terri1982/demonslayer-webar`, `RizgarOzan/RizgarOzan.github.io`) trả về `license: NONE` (không có tệp SPDX license trên GitHub). Riêng `frankfanyiming/frank_worlds` có `MIT` cho mã nguồn + `CREDITS.md` CC BY 4.0 (bảo lưu quyền bên thứ ba đối với Doraemon). Toàn bộ 41 GLB thiếu căn cứ vẫn giữ trạng thái **HOLD** cho phân phối công khai.
- **Nhóm tài sản mở mới tích hợp ở RC12 (tách riêng, đủ giấy phép sửa & phân phối):**
  1. `leafboy-lv1..5.glb` (**Mầm Xanh Midori**, nhân vật phong cách anime nguyên bản) — Nguồn: `ToxSam/open-source-avatars` (`100avatars-r3`, URL gốc `https://arweave.net/U-506llBsdnnXn3uslKggDw5Qt-sdDlQAY4KLKvZsuU`), Giấy phép: **CC0 1.0 Universal**, SHA-256 gốc `2fd3ae5a324c50f9ae34f2b9a1171cd94957f0ee37b525c26b3baceb9ec0cc22`. Đã loại bỏ extension `VRM`/`KHR_materials_unlit`, tối ưu texture WebP 1024 px và tạo 5 biến thể màu theo cấp.
  2. `elemental-fox-lv1..5.glb` (**Hồ Ly Nguyên Tố**, sinh vật nguyên tố nguyên bản) — Nguồn: `KhronosGroup/glTF-Sample-Assets/Models/Fox` (`https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Fox/glTF-Binary/Fox.glb`), Tác giả & Giấy phép: Model **CC0 1.0** (`PixelMannen`, 2014), Rig & Animation **CC BY 4.0** (`tomkranis`, 2014), glTF Conversion **CC BY 4.0** (`@AsoboStudio`, `@scurest`, 2017), SHA-256 gốc `d97044e701822bac5a62696459b27d7b375aada5de8574ed4362edbba94771f7`. Đã giữ nguyên xương 24 khớp & animation `Survey`/`Walk`/`Run`, tạo 5 biến thể màu ngũ hành.
  3. `flower-prop.glb` (đạo cụ hoa 3D cho cấp 3–5 của Mầm Xanh Midori) — Nguồn: `mrdoob/three.js` (`examples/models/gltf/Flower/Flower.glb`), Giấy phép: **MIT License** (Three.js Authors), SHA-256 `ae6dccf9c7af26ccbd5fdddac9e7209239e67663f4bba6a5aa0339abd19fc163`.
