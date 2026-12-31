# District Zero — Phase 6 Master Report (`PHASE6_REPORT.md`)

Tài liệu tổng hợp toàn bộ Phase 6 (Story Campaign, Mission System, Quest/Ambient NPC, Vehicle Spawn Fix, Dialogue, Open-World Activities, Map/Minimap, Progression & Save v6).

## 1. Kiến trúc & Hệ thống đã triển khai
- **Phase 6.1 — Modular Mission System**:
  - `MissionDatabase.js`, `MissionCondition.js`, `MissionTracker.js`, `MissionEventHandler.js`, nâng cấp `MissionDefinition.js`, `MissionObjective.js`, `MissionReward.js`, `MissionManager.js`.
  - Hỗ trợ 14 loại objective (`TalkToNPC`, `ReachLocation`, `InteractWithObject`, `CollectItem`, `DeliverItem`, `DefeatTarget`, `SurviveDuration`, `EnterVehicle`, `ReachVehicle`, `VisitLocation`, `CompleteMission`, `ProtectNPC`, `FindObject`, `CustomEvent`), tuần tự & song song, fail/cancel, chống nhận thưởng trùng (`rewardedIds`).
- **Phase 6.2 — Quest NPC & Ambient NPC**:
  - Quest/Essential NPC tiếp tục sử dụng chính sách bảo vệ Phase 4.7 và không bị despawn.
  - `src/data/npcPopulationConfig.json` + `src/game/NPC/AmbientNPCSpawner.js`: spawn dân thường đi bộ theo khu vực, giới hạn mật độ ngày (`1.0x`) / đêm (`0.45x`), khoảng cách spawn `18–70m`, despawn ở `95m`, chống chồng lấn.
- **Phase 6.3 — Sửa triệt để lỗi Spawn Xe**:
  - **Nguyên nhân gốc**: Mặt đường chính trong `cityLayout.json` có `roadWidth: 14` (`x ∈ [-7, 7]` hoặc `z ∈ [-7, 7]`), nhưng `vehiclesConfig.json` cũ đặt `player_sedan_1` ở `[-12, 0.05, 16]` (ngoài lề đường) và `player_suv_2` ở `[16, 0.05, -14]` (sát tòa `cm_mart_1`), đồng thời không có bước validate đường/độ cao/va chạm.
  - **Khắc phục**: Tạo `src/data/vehicleSpawnPoints.json` (8 điểm spawn trên làn đường `±3.5`) + `src/game/Vehicles/VehicleSpawner.js` kiểm tra *Road Containment → Ground Height & Rooftop Rejection (`groundY ≤ 0.65`) → Slope → Overlap Clearance (`5.5m`)* kèm log chẩn đoán khi vị trí không hợp lệ. Cập nhật `vehiclesConfig.json` sang tọa độ làn đường hợp lệ.
- **Phase 6.4 — Dialogue System**:
  - `src/data/dialoguesConfig.json`, `DialogueManager.js`, `DialogueUI.js`: hội thoại nhiều đoạn có nhánh lựa chọn, hiệu ứng gõ chữ, click để hiện toàn bộ ngay, không khóa kẹt điều khiển.
- **Phase 6.5 — Main Story Campaign (7 nhiệm vụ)**:
  - `src/data/missionsConfig.json`: **1 Prologue + 5 Main Missions + 1 Final Mission** (*District Zero: Bóng Tối Sau Ánh Đèn*):
    1. `m0_prologue` — Đêm Mất Điện
    2. `m1_missing_ledger` — Dấu Vết Trên Phố
    3. `m2_garage_trail` — Manh Mối Ở Gara (song song)
    4. `m3_signal_relay` — Đường Truyền Bị Cắt
    5. `m4_gas_station_watch` — Đứng Vững Trước Cơn Bão (Survive 20s)
    6. `m5_industrial_drop` — Điểm Hẹn Khu Công Nghiệp
    7. `m6_district_truth` — Sự Thật District Zero
- **Phase 6.6 — Open-World Activities (5 hoạt động phụ)**:
  - `src/game/Activities/OpenWorldActivities.js`: tìm đồ thất lạc, giao hàng nhanh, hỗ trợ cư dân, khám phá Tháp Trung Tâm, thu thập kiện hàng dự phòng.
- **Phase 6.7 — World Map, Minimap & Waypoint**:
  - `MinimapHUD.js` (góc dưới trái, hiển thị đường, hướng nhìn, objective, waypoint, khoảng cách).
  - `WorldMapUI.js` (phím **`M`**, bản đồ 4 khu vực, click để đặt waypoint, tự xóa khi tới đích).
- **Phase 6.8 — Progression & Save System v6**:
  - `ProgressionManager.js` (Reputation, unlock flags `trusted_citizen`, `city_investigator`, số hoạt động phụ hoàn thành).
  - `SaveManager.js` schema v6 (tự di trú từ v4/v5), lưu `missions`, `progression`, `completedActivities`, `inventory`, `brokenObjectIds`, `vehicles`, `timeHour`, `player`.

## 2. Hướng dẫn mở rộng nhanh
- **Thêm nhiệm vụ mới**: thêm object vào `src/data/missionsConfig.json` (có `id`, `chapter`, `objectives`, `unlockConditions`, `rewardMoney`, `rewardReputation`, `nextMissionId`).
- **Thêm hội thoại mới**: thêm key `npcId` vào `src/data/dialoguesConfig.json` với mảng `nodes` và `choices`.
- **Thêm điểm spawn xe mới**: thêm vào `src/data/vehicleSpawnPoints.json` (nằm trong dải `x ∈ [-5.9, 5.9]` hoặc `z ∈ [-5.9, 5.9]` của đường chính).
- **Chỉnh mật độ NPC dân thường**: sửa `maxTotalAmbient`, `dayDensityMultiplier`, `nightDensityMultiplier` trong `src/data/npcPopulationConfig.json`.

## 3. Hạn chế & Kiểm thử
- **Known Issue (môi trường sandbox)**: Sandbox chạy **Node `v18.20.4`**, nên chưa thể chạy `npm run build` của Vite `^8.4.6` trực tiếp tại đây. Trên máy cá nhân vui lòng dùng **Node.js 20.19+ hoặc 22.12+**, chạy `npm install && npm run dev` (hoặc `npm run build`).
- Toàn bộ asset 3D vẫn dùng **procedural stylized fallback** (sẵn sàng thay bằng `.glb` từ Quaternius/Kenney trong `public/assets/`).
- Đã kiểm tra tự động toàn bộ JSON, cú pháp JS (`node --check`) và ES module relative `import` — **0 lỗi**.
