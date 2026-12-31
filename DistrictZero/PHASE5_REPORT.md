# District Zero — Phase 5 Report (Destructible World & Advanced Interaction)

## 1. Completed (Đã triển khai đầy đủ trong source code)
- **Phase 5.1 — Destructible Environment**:
  - `src/data/destructionConfig.json`, `DebrisManager.js` (pool tối đa 90 mảnh vỡ, trọng lực & nảy trên mặt đường, tự dọn theo thời gian), `BreakableObject.js`, `DestructionManager.js`.
  - Hỗ trợ **6 loại vật thể phá hủy**: `streetlight`, `glass`, `trash_bin`, `wooden_box`, `road_sign`, `store_decor` kèm tự động phục hồi (timed restoration).
- **Phase 5.3 — Interior Exploration**:
  - `src/game/World/InteriorBuilder.js`: 3 công trình có thể đi vào (**Cửa hàng tiện lợi**, **Gara sửa xe**, **Nhà dân**) với sàn, tường, trần, đèn nội thất, quầy nội thất, cửa đóng/mở bằng phím **`E`** và distance visibility culling (`55m`).
- **Phase 5.4 — Inventory & Economy**:
  - `src/data/itemsConfig.json`, `InventoryManager.js`, `InventoryUI.js` (phím **`I`**).
  - Hỗ trợ `consumable`, `utility`, `collectible`, `quest` (bảo vệ vật phẩm nhiệm vụ khỏi thao tác bỏ nhầm).
  - `CityServicesManager.js`: Gara sửa xe (`$80`), Cửa hàng bán Hộp sơ cứu (`$60`), Trạm y tế hồi đầy máu (`$50`) đồng bộ với tiền và Save System.
- **Phase 5.5 — City Response & World Events**:
  - `WantedSystem.js` (`NORMAL`, `ALERT`, `WANTED` badge + decay tự động).
  - `WorldEventsManager.js`: 4 sự kiện thành phố ngẫu nhiên có cooldown dài, không làm gián đoạn nhiệm vụ.
- **Phase 5.6 — Save System v5**:
  - `SaveManager.js` nâng cấp lên schema v5 (tự di trú từ v4), lưu/tải `player`, `money`, `timeHour`, `vehicles`, `inventory`, `brokenObjectIds`, `missionIndex`.

## 2. Partially Completed (Hoàn thành một phần)
- **Phase 5.2 — Advanced Vehicle**: Đã có máu xe, khói, phá hủy + nổ, sửa xe ở Gara & bằng `repair_kit`; chưa mở rộng thêm model riêng cho Pickup/Van ngoài Sedan & SUV hiện có.
- **Audio Polish**: Đã tái sử dụng `AudioManager` cho va chạm/nổ/sửa chữa; chưa có thư viện file `.ogg`/`.wav` riêng cho kính vỡ hay cửa gỗ.

## 3. Placeholder
- Các công trình, nội thất, xe, NPC và vật thể phá hủy vẫn dùng **procedural stylized geometry** (chưa nhúng asset `.glb` từ Quaternius/Kenney vào `public/assets/`).

## 4. Not Implemented / Known Issues
- Chưa chạy kiểm thử FPS / draw calls thực tế trên trình duyệt bằng Vite 8 do sandbox hiện dùng **Node v18.20.4** (cần **Node.js 20.19+ hoặc 22.12+** để chạy `npm install && npm run dev`).
- Chưa serialize trạng thái từng NPC đang di chuyển hoặc hệ thống cảnh sát truy đuổi bằng AI xe tuần tra.
- Chưa xóa file nào từ Phase 1–4.

## 5. Danh sách file mới chính (Phase 4.7 & Phase 5)
- `PHASE4_7_AUDIT.md`, `PHASE4_7_REPORT.md`, `PHASE5_REPORT.md`
- `src/data/destructionConfig.json`, `src/data/itemsConfig.json`
- `src/game/Physics/CollisionDebugRenderer.js`
- `src/game/Vehicles/VehicleImpactSystem.js`
- `src/game/Combat/ExplosionManager.js`
- `src/game/Destruction/{DebrisManager.js, BreakableObject.js, DestructionManager.js}`
- `src/game/World/InteriorBuilder.js`
- `src/game/Inventory/InventoryManager.js`
- `src/game/UI/InventoryUI.js`
- `src/game/Economy/CityServicesManager.js`
- `src/game/City/{WantedSystem.js, WorldEventsManager.js}`
