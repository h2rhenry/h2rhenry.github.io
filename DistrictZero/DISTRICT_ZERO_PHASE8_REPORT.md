# DISTRICT ZERO — PHASE 8 REPORT
## Content Expansion & Open-World Expansion

**Ngày cập nhật:** 30/12/2026  
**Công nghệ:** Three.js `^0.188.0`, Rapier.js (`@dimforge/rapier3d-compat ^0.21.0`), Vite `^8.4.6`, JavaScript ES Modules  
**Lưu ý kiến trúc:** Phase 8 mở rộng trực tiếp trên nền source code Phase 1–7, giữ nguyên các manager sẵn có (không tạo trùng lặp `NPCManager`, `VehicleManager`, `InteractionSystem`, `MissionManager`, `SaveManager`).

---

## 1. Các tính năng mới đã triển khai trong Phase 8

### 1.1 Thời tiết động 5 trạng thái (`environmentConfig.json`, `WeatherManager.js`)
- Mở rộng từ 3 lên **5 trạng thái thời tiết**: `clear` (Quang đãng), `cloudy` (Nhiều mây), `overcast` (U ám), `rain` (Mưa), `fog` (Sương mù).
- Bổ sung chuyển đổi mượt (`fog.far`, `roadMat.roughness`, `roadMat.metalness`) và tự động xoay vòng chu kỳ (`weatherAutoCycle: true`, `weatherDurationSec: 180`).
- Phím `Y` vẫn giữ nguyên chức năng chuyển thời tiết thủ công; `AmbientAudio` nhận `EVENTS.WEATHER_CHANGED`.

### 1.2 Cửa hàng & Gara tương tác (`ShopGarageUI.js`, `GameApp.js`)
- Khi nhấn `E` gần `service_store` (`18, -18`), mở giao diện **Cửa hàng tiện lợi** cho phép mua `medkit` ($60), `energy_drink` ($25), `repair_kit` ($90) có kiểm tra số tiền người chơi và cộng trực tiếp vào `InventoryManager`.
- Khi nhấn `E` gần `service_garage` (`26, -26`), mở giao diện **Gara sửa & độ xe** cho phép sửa chữa hoàn chỉnh xe ($80) và **sơn lại 6 màu sắc** ($40/màu) cập nhật trực tiếp lên thân xe qua `setPaintColor(hex)`.
- Chặn `pointerLock` và crosshair khi panel `ShopGarageUI` đang mở.

### 1.3 Mở rộng phương tiện & Tùy biến màu sơn (`vehiclesConfig.json`, `VehicleModels.js`, `VehicleController.js`, `VehicleManager.js`)
- Bổ sung **2 loại phương tiện mới** bên cạnh `sedan` và `suv`:
  - `player_pickup_3` (**Ranger Pickup**, `type: "pickup"`) tại `[3.5, 0.05, 34]` (làn đường hợp lệ, `roadHalfWidth = 7.0`).
  - `player_van_4` (**Cargo Van**, `type: "van"`) tại `[-24, 0.05, 3.5]` (làn đường hợp lệ).
- `VehicleModels.js` điều chỉnh tỷ lệ khung/cabin/kính/thùng hàng theo từng loại (`sedan`, `suv`, `pickup`, `van`) và trả về `paintMat`.
- `VehicleController.js` bổ sung `paintColor` và `setPaintColor(hex)`.
- `VehicleManager.js` lưu và khôi phục `paintColor` trong `serializeState()` / `restoreState()`.

### 1.4 Khám phá thế giới & Bí mật ẩn (`ExplorationManager.js`)
- Đặt **5 điểm bí mật phát sáng** tại các khu vực khác nhau trên bản đồ:
  - `secret_park` (`-78, 24`) — Công viên
  - `secret_downtown` (`-46, -48`) — Hẻm nhỏ Tháp Trung Tâm
  - `secret_gas_rear` (`34, -64`) — Kho phụ Trạm xăng
  - `secret_industrial` (`64, 54`) — Bãi container phía Đông (kèm vật phẩm `gold_watch`)
  - `secret_residential` (`-56, 36`) — Góc vườn Khu dân cư
- Chống nhận thưởng trùng lặp (`found`), thưởng tiền + điểm Uy tín (`ProgressionManager`), hiển thị thông báo qua `EVENTS.INTERACTION_FEEDBACK`, và lưu/tải qua Save v7.

### 1.5 Điểm nghỉ ngơi & Lưu game tại Nhà dân (`GameApp.js`)
- Khu vực cuối nhà dân (`interior_house`, quanh `x: -24, z: -22`, bán kính `2.6m`): nhấn `E` để **nghỉ ngơi, hồi đầy HP và tự động lưu game** (không xung đột với quầy `service_clinic`).

### 1.6 Save/Load Schema v7 (`SaveManager.js`)
- Nâng cấp khóa lưu lên `district_zero_save_v7` (`SCHEMA_VERSION = 7`).
- Hỗ trợ tự động migrate từ `district_zero_save_v6`, `v5`, `v4`.
- Bổ sung trường `discoveredSecrets` và `paintColor` trong `vehicles[]`.

---

## 2. Kết quả kiểm thử tự động trong sandbox

- **Lưu ý môi trường:** Sandbox hiện chạy **Node.js `v18.20.4`**, trong khi Vite `^8.4.6` yêu cầu **Node.js 20.19+ hoặc 22.12+**. Do đó **không chạy `npm run build` thành công trong sandbox** — vui lòng cài Node 20.19+/22.12+ trên máy local rồi chạy `npm install && npm run dev` hoặc `npm run build`.
- Các kiểm tra tĩnh đã chạy và đạt 0 lỗi được ghi nhận trực tiếp trong lần đóng gói cuối (xem phản hồi bàn giao).

---

## 3. Hạn chế hiện tại & Fallback Procedural
- Các mô hình phương tiện (`sedan`, `suv`, `pickup`, `van`) và vật phẩm bí mật sử dụng **geometry procedural stylized** (có thể thay thế bằng file `.glb`/`.gltf` trong tương lai mà không đổi `VehicleController` hay `VehicleManager`).
- Nội thất nhà dân (`interior_house`) hiện sử dụng vùng tương tác nghỉ ngơi ở phía sau phòng (`-24, -22`); có thể bổ sung mesh giường/tủ riêng trong bản cập nhật asset 3D tiếp theo.
