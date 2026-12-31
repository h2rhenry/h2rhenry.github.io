# District Zero — Phase 4.7 Bug Fix Report (`PHASE4_7_REPORT.md`)

Tất cả các lỗi nghiêm trọng được xác định trong `PHASE4_7_AUDIT.md` đã được sửa ở mức source code trước khi triển khai Phase 5.

## Trạng thái từng hạng mục
| Hạng mục | Trạng thái | Tóm tắt giải pháp |
| --- | --- | --- |
| Standing on Vehicle & Debug | Partially Completed | Thêm `applyPlatformDelta()` trong `PlayerController`, tracking `prevPosition` trên xe, cùng `CollisionDebugRenderer` (phím `B`, tắt mặc định) hiển thị capsule player & dual-box collider xe. Cần kiểm thử thêm runtime trên trình duyệt với Node 20+. |
| Vehicle Impact vs Player/NPC | Completed (Code Verified) | Tạo `VehicleImpactSystem.js` tách 4 bước: detection, momentum-safe response (`speed *= 0.9` thay vì đặt về 0), clamped damage + cooldown `0.65s`, knockback đẩy văng ngoài biên xe. |
| Awning & Architectural Collision | Completed (Code Verified) | Bổ sung Rapier `createFixedBox()` cho toàn bộ `awning`, `parapet` trong `CityBuilder.js` (gắn `colliderRole = 'architectural'`). |
| Vehicle Explosion Damage | Completed (Code Verified) | Tạo `ExplosionManager.js` kết nối với `VehicleManager` & `DamageManager`, có cờ `_explodedIds` chống lặp vô hạn, falloff theo khoảng cách (`10.5m`), flash + shockwave ring + camera shake nhẹ + sát thương lan sang breakables. |
| Unarmed Slot (Slot 3) | Completed (Code Verified) | Bổ sung `#hud-slot-3` (`TAY KHÔNG`) trong `index.html`, cập nhật `HUD.js` ẩn số đạn khi `unarmed`, giữ nguyên chuyển đổi mượt `1`/`2`/`3` với `UnarmedController.js`. |
| Protected / Quest NPC | Completed (Code Verified) | Cập nhật `npcsConfig.json` thêm `category`, `isProtected`, `isQuestNPC`, `isEssential`, `canBeDamaged`, `canBeKilled`, `canRespawn`. Chặn ngay trong `DamageManager.js`, `NPC.takeDamage()` và `NPCManager.js`. |
| Breakable Street Lights | Completed (Code Verified) | Chuyển cột đèn đường trong `CityBuilder.js` từ `InstancedMesh` sang từng nhóm `streetlight_i` độc lập có `userData.breakableId`, liên kết `DestructionManager` với `StreetLightManager.setLampDestroyed()` để tắt ngay `PointLight` khi gãy. |

## Kiểm tra tự động trong Sandbox
- Toàn bộ file JSON, cú pháp JS (`node --check`) và đường dẫn ES module relative `import` được kiểm tra trước khi đóng gói ZIP.
- **Known Issue**: Sandbox chạy **Node v18.20.4**, trong khi Vite `^8.4.6` yêu cầu **Node.js 20.19+ hoặc 22.12+**, nên chưa chạy được `npm install && npm run build` trực tiếp trong sandbox.
