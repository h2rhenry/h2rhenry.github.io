# District Zero — Phase 6 Audit (`PHASE6_AUDIT.md`)

## 1. Kiến trúc hiện tại có thể tái sử dụng
- **Core & Events**: `EventBus`, `Engine`, `Config.js` (`EVENTS`, `COLLISION_GROUPS`).
- **Physics & Destruction**: `PhysicsWorld`, `CollisionManager`, `CollisionDebugRenderer`, `DestructionManager`, `ExplosionManager`.
- **Player, Combat & Weapons**: `PlayerController`, `ThirdPersonCamera`, `WeaponManager` (AKM, M700, Unarmed), `DamageManager`, `CombatSystem`.
- **NPC**: `NPC`, `NPCManager`, `NPCStateMachine`, `NPCCombatAI`, `NPCRespawnManager` (đã có cơ chế Protected/Quest/Essential NPC từ Phase 4.7).
- **Vehicles**: `VehicleController`, `VehicleAI`, `VehicleManager`, `VehicleDamage`, `VehicleImpactSystem`.
- **World, Interiors & Services**: `CityBuilder`, `InteriorBuilder`, `DistrictManager`, `TimeManager`, `StreetLightManager`, `CityServicesManager`.
- **Inventory, Save & UI**: `InventoryManager`, `InventoryUI`, `SaveManager` (schema v5), `HUD`, `MissionHUD`, `VehicleHUD`, `DebugOverlay`.

## 2. Nguyên nhân gốc của lỗi spawn phương tiện sai vị trí
Qua audit `src/data/world/cityLayout.json`, `src/data/vehiclesConfig.json` và `src/game/Vehicles/VehicleManager.js`:
- Đường giao thông chính có `roadWidth: 14` (tức mặt đường nhựa nằm trong **`x ∈ [-7, 7]`** hoặc **`z ∈ [-7, 7]`**, làn xe tại **`±3.5`**).
- `vehiclesConfig.json` đặt tọa độ spawn xe người chơi ngoài đường:
  - `player_sedan_1`: `[-12, 0.05, 16]` (ngoài lề đường, trên nền cỏ khu dân cư).
  - `player_suv_2`: `[16, 0.05, -14]` (sát cạnh tòa `cm_mart_1` ở `[22, -22]`, dễ chạm/chồng lấn vỉa hè).
- Chưa có `VehicleSpawner` thực hiện kiểm tra: (a) thuộc road/lane hợp lệ, (b) ground height & slope, (c) khoảng trống collider không chồng nhà/xe/NPC, (d) hướng xe khớp hướng đường, (e) ghi log chẩn đoán khi vị trí không hợp lệ.

## 3. Các hệ thống cần bổ sung trong Phase 6
1. **Phase 6.1 — Mission Architecture**: `MissionDatabase`, `MissionCondition`, `MissionTracker`, `MissionEventHandler`, nâng cấp `MissionManager` hỗ trợ 14 loại objective, tuần tự & song song, trạng thái hoàn thành/thất bại/hủy, điều kiện mở khóa bằng Reputation/tiền nhiệm.
2. **Phase 6.2 — Quest NPC Behavior & Ambient NPC**: `Stationary` / `Local Patrol` cho Quest NPC (có `homePosition`, `patrolRadius`, `idleDuration`, `lookAtPlayer`, `questLocked`); `AmbientNPCSpawner` riêng biệt có giới hạn mật độ ngày/đêm, spawn/despawn theo khoảng cách, không bao giờ xóa Quest NPC.
3. **Phase 6.3 — Vehicle Spawn System Fix**: Tạo `src/data/vehicleSpawnPoints.json` (road/lane-based) + `VehicleSpawner.js` với pipeline kiểm tra Ground / Road / Collision / Orientation & logging.
4. **Phase 6.4 — Dialogue System**: `src/data/dialoguesConfig.json`, `DialogueManager.js`, `DialogueUI.js` (hội thoại nhiều đoạn, hiệu ứng gõ chữ, skip ngay, lựa chọn trả lời, điều kiện theo nhiệm vụ).
5. **Phase 6.5 — Main Story Campaign (7 nhiệm vụ)**: 1 Prologue + 5 Main Missions + 1 Final Mission phong cách *Crime Drama / Urban Mystery* liên kết chặt chẽ.
6. **Phase 6.6 — Open-World Activities (5 hoạt động phụ)**: `OpenWorldActivities.js` (tìm đồ thất lạc, giao hàng, hỗ trợ NPC, khám phá địa điểm, thu thập phần thưởng).
7. **Phase 6.7 — World Map, Minimap & Waypoint**: `WorldMapUI.js` (phím `M`), `MinimapHUD.js` (cập nhật thời gian thực, đánh dấu player/objective/NPC/services/waypoint), điều hướng & khoảng cách.
8. **Phase 6.8 — Progression & Save v6**: `ProgressionManager.js` (Reputation, unlockables, thống kê) + nâng cấp `SaveManager.js` lên schema v6 (chống nhân đôi phần thưởng, lưu campaign/objectives/reputation/activities/dialogue flags).
9. **Phase 6.9 — UI/UX Polish & Final Reports**: Âm thanh/toast nhiệm vụ, tài liệu đầy đủ `PHASE6_1_REPORT.md` .. `PHASE6_9_REPORT.md`, `PHASE6_REPORT.md`, cập nhật `README.md`, kiểm thử cú pháp & import tự động và đóng gói `district-zero-phase6.zip`.

## 4. Các file chính bị ảnh hưởng
- `src/data/missionsConfig.json`, `src/data/npcsConfig.json`, `src/data/vehiclesConfig.json`
- `src/game/Missions/{MissionManager.js, MissionDefinition.js, MissionObjective.js, MissionProgress.js, MissionReward.js}`
- `src/game/NPC/{NPC.js, NPCManager.js}`
- `src/game/Vehicles/{VehicleManager.js, VehicleController.js}`
- `src/game/Core/{Config.js, InputManager.js, GameApp.js}`
- `src/game/Save/SaveManager.js`, `src/styles/main.css`, `README.md`
