# District Zero — Phase 3: Open World Expansion & City Life

Game hành động thế giới mở 3D chơi đơn (Single-player), phong cách **Stylized Realism**, xây dựng bằng **Three.js + Rapier.js + Vite (ES Modules)**.

## Yêu cầu môi trường
- **Node.js 20.19+ hoặc 22.12+** (theo yêu cầu của Vite 8.x).
- Trình duyệt PC/Laptop hỗ trợ WebGL2, Web Audio API và Pointer Lock API.

## Cách chạy
```bash
npm install
npm run dev
```

Build bản production:
```bash
npm run build
npm run preview
```

## Điều khiển Phase 3
- **Click màn hình / Bắt đầu chơi**: Khóa chuột (Pointer Lock) & kích hoạt âm thanh.
- **WASD / Arrow**: Di chuyển (hoặc **Lái xe** khi ngồi trong xe).
- **Shift**: Chạy nhanh (khi đi bộ).
- **Space**: Nhảy (đi bộ) / Phanh tay (lái xe).
- **Chuột trái (LMB)**: Bắn (`AKM` giữ tự động / `M700` bắn phát một).
- **Chuột phải (RMB)**: Ngắm ADS.
- **Phím 1 / 2**: Đổi **AKM** / **M700** (đạn vô hạn).
- **R**: Animation nạp đạn trực quan.
- **E**: Tương tác (NPC, nhặt vật phẩm/kiện hàng nhiệm vụ, **Lên / Xuống xe**).
- **F**: Còi xe (khi đang lái).
- **T**: Chuyển nhanh mốc thời gian (Sáng / Trưa / Hoàng hôn / Đêm).
- **Y**: Chuyển thời tiết (**Clear / Cloudy / Rain**).
- **V**: Chuyển đổi **First-person ↔ Third-person**.
- **C**: Đổi kiểu tâm ngắm (**Dot / Cross / Circle**).
- **G**: Đổi cấu hình đồ họa (**Low / Medium / High**).
- **H**: Ẩn/hiện bảng Debug.
- **Esc**: Mở khóa chuột.

## Các khu vực thành phố (240m × 240m)
- **Downtown** (Tây Bắc): Tòa nhà cao tầng, văn phòng, bảng quảng cáo.
- **Commercial District** (Đông Bắc): Cửa hàng, trung tâm thương mại, trạm xăng.
- **Residential Area** (Tây Nam): Nhà ở thấp tầng, chung cư, công viên, điểm xuất phát nhiệm vụ.
- **Industrial Zone** (Đông Nam): Nhà kho, container và **bãi tập bắn 5 mục tiêu thép** (Mission 05).

---

## Phase 4 — Combat & Physics Overhaul
- **Toggle ADS (Chuột phải)**: Bấm 1 lần để ngắm, bấm lần nữa để thoát (AKM red-dot sight / M700 scope).
- **Vũ khí Slot 3 (`3`)**: Tay không (đấm cận chiến).
- **Sát thương bộ phận (`combatConfig.json`)**: `head` 3.5x (Headshot!), `torso` 1.0x, tay/chân 0.7x–0.75x.
- **Chu kỳ Ngày / Đêm**: 10 phút ban ngày (`600s`) / 6 phút ban đêm (`360s`), đèn đường dùng pool 8 `PointLight` thực gần người chơi.
- **Lưu / Tải game**: Nhấn **`K`** để lưu, **`L`** để tải (tự động lưu khi hoàn thành nhiệm vụ).
- **Yêu cầu Node.js**: Node 20.19+ hoặc 22.12+ cho Vite 8 (`npm install && npm run dev`).

---

## Phase 4.7 Fixes & Phase 5 — Destructible World & Advanced Interaction
- **Phím `B`**: Bật / tắt **Collision Debug** (wireframe capsule người chơi & dual-box collider xe).
- **Phím `I`**: Mở / đóng **Túi đồ (Inventory)** — dùng vật phẩm tiêu hao, bộ sửa xe; vật phẩm nhiệm vụ được bảo vệ khỏi thao tác bỏ.
- **Phím `E`**: Đóng/mở cửa nội thất (Cửa hàng tiện lợi, Gara sửa xe, Nhà dân) hoặc dùng dịch vụ thành phố (Gara `$80`, Cửa hàng `$60`, Trạm y tế `$50`).
- **Phím `3`**: Chuyển sang **Slot Tay không (Unarmed)** (HUD tự ẩn số đạn súng).
- **Hệ thống phá hủy**: Đèn đường (tắt `PointLight` ngay khi gãy), kính cửa sổ, thùng rác, hộp gỗ, biển báo, đồ trang trí cửa hàng; xe nổ gây sát thương lan trong bán kính `10.5m`.
- **Save v5 (`K` / `L`)**: Lưu & tải thêm Túi đồ và danh sách vật thể đã bị phá hủy (hỗ trợ nâng cấp tự động từ bản lưu v4).

---

## Phase 6 — Story Campaign, Map & Open-World Gameplay
- **Chiến dịch cốt truyện 7 nhiệm vụ**: 1 Prologue + 5 Main Missions + 1 Final Mission (`src/data/missionsConfig.json`).
- **Phím `M`**: Mở / đóng **Bản đồ thành phố (World Map)** — click để đặt Waypoint, xem khoảng cách trên **Minimap**.
- **Hội thoại NPC (`E`)**: Hội thoại nhiều đoạn có nhánh lựa chọn (`src/data/dialoguesConfig.json`), click nội dung để bỏ qua hiệu ứng gõ chữ.
- **Sửa lỗi spawn xe (`VehicleSpawner.js`)**: Chỉ spawn trên làn đường hợp lệ (`src/data/vehicleSpawnPoints.json`), loại bỏ hoàn toàn vị trí lề đường/nóc nhà/chồng lấn.
- **Save v6 (`K` / `L`)**: Lưu & khôi phục chiến dịch nhiệm vụ, Uy tín (Reputation), hoạt động phụ, túi đồ và vật thể đã phá hủy.

---

## Phase 7 — Advanced Gameplay & Movement
- **HUD & Minimap mới**: Bố cục responsive không chồng lấn giữa Minimap, thanh Máu/Tiền, Stamina và trạng thái `SPRINT`/`SLIDING`.
- **Sprint (`Shift`)**: Chạy nhanh kèm thanh Stamina tự hồi phục và tăng nhẹ FOV.
- **Slide (`Ctrl`)**: Nhấn `Ctrl` khi đang chạy nhanh để trượt mượt mà (hạ camera, kiểm tra vật cản trên đầu trước khi đứng dậy).
- **Bắn khi trượt**: Có thể bắn AKM/M700, ngắm ADS và đổi súng ngay khi đang trượt mà không bị mất đà.
- **NPC Damage**: Gỡ cơ chế bất tử mặc định; mọi NPC (kể cả Quest NPC) đều nhận đủ các loại sát thương hợp lệ.
- **Đèn đường**: Chỉ tắt bóng đèn & `PointLight` khi bị bắn vỡ, cột đèn đứng nguyên.


## Phase 8 — Content Expansion & Open-World Expansion
- **5 trạng thái thời tiết động** (`clear`, `cloudy`, `overcast`, `rain`, `fog`) với chuyển đổi sương mù/độ nhám mặt đường mượt và tự động xoay chu kỳ (nhấn `Y` để chuyển thủ công).
- **Cửa hàng & Gara tương tác (`ShopGarageUI`)**: nhấn `E` gần Cửa hàng tiện lợi để mua `medkit`, `energy_drink`, `repair_kit`; nhấn `E` gần Gara để sửa xe ($80) và đổi màu sơn xe ($40, 6 màu).
- **Mở rộng phương tiện**: bổ sung **Ranger Pickup** (`pickup`) và **Cargo Van** (`van`) cùng với **Apex GT Sedan** và **Nomad SUV**, tất cả hỗ trợ lưu màu sơn.
- **5 điểm bí mật khám phá (`ExplorationManager`)** trên toàn thành phố với phần thưởng tiền, uy tín và vật phẩm hiếm (`gold_watch`).
- **Điểm nghỉ ngơi tại Nhà dân (`interior_house`)**: nhấn `E` ở khu vực cuối nhà (`-24, -22`) để hồi đầy HP và tự động lưu game.
- **Save/Load schema v7**: lưu thêm `discoveredSecrets` và `paintColor` của xe, tương thích ngược từ v4/v5/v6.
- Xem chi tiết tại `DISTRICT_ZERO_PHASE8_REPORT.md`.


## Phase 9 — Polish, Optimization & Stability
- **Bảng Cài đặt (`SettingsUI`, phím `O`)**: đổi trực tiếp Graphics Preset (`LOW`/`MEDIUM`/`HIGH`) và âm lượng `Master`/`SFX`/`Ambient` có lưu `localStorage`.
- **Debug Telemetry (`H`)**: bổ sung số liệu trực tiếp `DC` (draw calls), `TRI` (triangles), `TEX` (textures), `GEO` (geometries), `NPC` và `VEH`.
- **Tối ưu & sửa lỗi**: sửa lỗi mất thông báo khi xe nổ (`VehicleManager.js`), giải phóng bộ nhớ HDRI (`SceneManager.js`), hỗ trợ đủ 5 trạng thái thời tiết và dọn dẹp node âm thanh (`AmbientAudio.js`).
- Xem chi tiết tại `DISTRICT_ZERO_PHASE9_REPORT.md`.
