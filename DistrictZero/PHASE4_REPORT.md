# District Zero — Phase 4 Report (Combat & Physics Overhaul)

## 1. Completed (Đã triển khai đầy đủ trong source code)
- **Physics & Collision Core (`CollisionManager.js`)**:
  - Tạo Rapier kinematic collider thật cho cả `VehicleController`, `VehicleAI` (cuboid) và `NPC` (capsule) với `COLLISION_GROUPS` (`VEHICLE`, `NPC`, `PLAYER`, `WORLD`).
  - Đồng bộ 1:1 vị trí/góc xoay giữa Three.js mesh và Rapier body qua `syncKinematicBody()`.
  - Bổ sung `sampleGroundHeight()` để kẹp phương tiện và NPC xuống mặt đất, tránh lún/xuyên địa hình.
  - Bổ sung tách va chạm giữa các xe (`VehicleManager._resolveVehicleSeparation`) và né vật cản cho NPC.
- **Toggle ADS & Slot 3 Tay Không (`ADSController.js`, `UnarmedController.js`, `ADSOverlay.js`)**:
  - Đổi từ giữ chuột phải sang **Toggle ADS** (click chuột phải 1 lần để bật, click lần nữa để tắt; tự thoát khi đổi vũ khí, chạy nhanh, vào xe hoặc mất Pointer Lock).
  - Thêm overlay tâm ngắm riêng cho **AKM (red-dot sight)** và **M700 (tactical scope)** căn giữa màn hình; ẩn model M700 khi mở scope.
  - Thêm **Slot 3: Tay không (`3`)** với tư thế phòng thủ, động tác đấm luân phiên, cooldown và raycast cận chiến bị chặn bởi tường.
- **Unified Damage, Body-Part Hitboxes & Ragdoll (`DamageManager.js`, `RagdollManager.js`)**:
  - Hợp nhất luồng tính sát thương cho Player, NPC và Vehicle.
  - Gắn `userData.bodyPart` riêng cho từng bộ phận NPC (`head`, `torso`, `left_arm`, `right_arm`, `left_leg`, `right_leg`) với hệ số nhân sát thương cấu hình trong `src/data/combatConfig.json` (`head: 3.5x`).
  - Hiệu ứng ngã ragdoll có giảm chấn, kẹp độ cao mặt đất khi NPC bị hạ gục.
  - Phản hồi sát thương cho người chơi (`DamageIndicator.js` vignette đỏ + toast `HEADSHOT!`).
- **NPC Combat AI & Lifecycle (`NPCCombatAI.js`, `NPCRespawnManager.js`, `NPCStateMachine.js`)**:
  - Mở rộng FSM thêm `DEFENDING`, `ATTACKING`, `STUNNED`, `DEAD`.
  - NPC có vai trò `worker`/`guard`/`mechanic`/`security`/`vendor` có thể phản công cận chiến theo range & cooldown; dân thường hoảng loạn bỏ chạy.
  - Dọn xác sau `150s` và respawn sau `35s` khi người chơi đứng xa tối thiểu `28m`.
- **Vehicle Damage (`VehicleDamage.js`, `VehicleDamageUI.js`)**:
  - Máu xe cấu hình trong `combatConfig.json` (`240 HP`), tia lửa khi trúng đạn, khói bốc lên dưới `45% HP`, trạng thái cháy đen không thể lái khi bị phá hủy (vẫn giữ collider để cản người chơi/xe khác).
  - Thanh máu xe (`VehicleDamageUI`) hiển thị khi đang lái.
- **Day/Night Cycle & Real Street Lighting (`TimeManager.js`, `StreetLightManager.js`, `CityBuilder.js`)**:
  - Tách riêng thời lượng ban ngày (`dayDurationSec: 600s` — 10 phút) và ban đêm (`nightDurationSec: 360s` — 6 phút) trong `src/data/environmentConfig.json`.
  - Tạo pool **8 `PointLight`** động (`StreetLightManager`) tự động di chuyển tới các cột đèn gần người chơi nhất khi trời tối.
- **Save System (`SaveManager.js`)**:
  - Lưu/tải bằng `localStorage` (schema v4) với phím **`K` (Lưu)** / **`L` (Tải)** và tự động lưu khi hoàn thành nhiệm vụ.

## 2. Partially Completed (Hoàn thành một phần)
- **Ragdoll Physics**: Sử dụng hệ thống mô phỏng ngã khớp chân tay có giảm chấn và kẹp độ cao mặt đất (an toàn, ổn định trên WebGL), chưa dùng multi-joint Rapier dynamic ragdoll đầy đủ.
- **Player Damage Reaction**: Có vignette đỏ + cập nhật thanh máu + mềm respawn tại trung tâm khu phố khi HP = 0; chưa có camera shake mạnh khi trúng đòn.

## 3. Placeholder (Tài sản/dữ liệu tạm)
- Toàn bộ model nhân vật, NPC, xe và tòa nhà vẫn sử dụng **procedural stylized mesh** (fallback) vì chưa nhúng file `.glb` thực tế từ Quaternius/Kenney vào `public/assets/`.

## 4. Not Implemented (Chưa triển khai trong Phase 4)
- Kiểm thử runtime `npm install && npm run build` với Vite 8 trực tiếp trên trình duyệt trong sandbox (môi trường sandbox hiện chạy **Node v18.20.4**, trong khi Vite `^8.4.6` yêu cầu **Node.js 20.19+ hoặc 22.12+**).
- Vũ khí nổ / lựu đạn hoặc hệ thống cảnh sát truy nã (Wanted Level).

## 5. Known Issues & Verification Notes
- **Node version**: Để chạy dự án trên máy cá nhân, cần **Node.js 20.19+ hoặc 22.12+**, sau đó chạy `npm install && npm run dev`.
- **Save System**: Hiện lưu vị trí/máu/tiền người chơi, giờ trong ngày, vị trí/máu/trạng thái xe và chỉ số nhiệm vụ; chưa serialize vị trí từng NPC đang tuần tra.
