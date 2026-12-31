# District Zero — Phase 7 Technical Audit (`PHASE7_AUDIT.md`)

## 1. Kiến trúc hiện tại & các module cần chỉnh sửa
- **HUD / Minimap**: `src/styles/main.css`, `src/game/UI/MinimapHUD.js`, `src/game/UI/HUD.js`.
- **NPC Damage Pipeline**: `src/data/npcsConfig.json`, `src/game/Combat/DamageManager.js`, `src/game/NPC/NPC.js`, `src/game/NPC/NPCManager.js`, `src/game/Missions/MissionManager.js`.
- **Street Light Destruction**: `src/game/Destruction/BreakableObject.js`, `src/game/World/CityBuilder.js`.
- **Movement (Sprint, Stamina, Slide & Shoot-While-Sliding)**: `src/game/Core/InputManager.js`, `src/game/Player/PlayerController.js`, `src/game/Player/ThirdPersonCamera.js`, `src/game/Weapons/WeaponManager.js`, `src/game/Core/GameApp.js`.

## 2. Nguyên nhân gốc của 3 lỗi ưu tiên cao
1. **Minimap che thanh máu & thanh tiền**:
   - Trong `src/styles/main.css`, `.hud-vitals` đặt tại `left: 20px; bottom: 58px;` còn `.dz-minimap` đặt tại `left: 20px; bottom: 20px;` (cao `~170px`), dẫn tới đè trực tiếp lên thanh máu và tiền.
   - **Giải pháp**: Dùng bố cục responsive `clamp()` nhất quán: Minimap chiếm góc dưới trái (`left: clamp(12px,1.5vw,24px); bottom: clamp(12px,1.5vh,24px); width: clamp(120px,10.5vw,152px)`), còn thanh máu/tiền/stamina/trạng thái chuyển động đặt gọn ngay bên phải Minimap (không chồng lấn ở 1920×1080, 1600×900, 1366×768).
2. **NPC đặc biệt không nhận đủ loại sát thương / bất tử**:
   - `npcsConfig.json` đặt `isProtected: true, canBeDamaged: false, canBeKilled: false` trên `npc_citizen_2` và `npc_gas_1`.
   - `DamageManager.js` và `NPC.takeDamage()` chặn mọi nguồn sát thương (bullet, unarmed, explosion, vehicle, melee) khi thấy cờ bảo vệ.
   - **Giải pháp**: Loại bỏ hoàn toàn cơ chế bất tử mặc định trong `npcsConfig.json`, `DamageManager.js` và `NPC.js`. Mọi NPC (`civilian`, `hostile`, `quest`, `essential`) đều nhận đầy đủ các loại sát thương hợp lệ qua một pipeline duy nhất. Bảo vệ tính nhất quán nhiệm vụ được chuyển sang `MissionManager` (đánh dấu `Failed` nếu NPC mục tiêu của nhiệm vụ bị hạ).
3. **Phá hủy đèn đường làm đổ toàn bộ cột đèn**:
   - Trong `BreakableObject.js`, nhánh `if (this.type === 'streetlight' || this.type === 'road_sign')` xoay `this.object3D.rotation.z = 0.72`, làm nghiêng cả cột đèn.
   - **Giải pháp**: Tách riêng hành vi `streetlight` trong `BreakableObject.js`: chỉ tắt emissive/đổi màu bóng đèn (`headMat`), disable `PointLight` qua `StreetLightManager.setLampDestroyed()`, sinh tia lửa nhỏ tại bóng đèn. Cột đèn và collider của cột giữ nguyên 100%.

## 3. Kế hoạch Sprint, Slide & Shooting While Sliding
- **Phím**: `Shift` = Sprint (có Stamina đơn giản, tiêu hao khi chạy nhanh & tự hồi khi đi/nghỉ), **`Ctrl` (`ControlLeft`)** = Slide khi đang chạy nhanh (giữ nguyên `KeyC` cho đổi crosshair để tránh xung đột phím Phase 2).
- **Camera**: Sprint tăng nhẹ FOV (`+5.5°`); Slide hạ mượt `eyeHeight` (`-0.68m`) và cho phép ngắm/bắn AKM, M700, đổi súng bình thường trong lúc trượt mà không reset vận tốc trượt.
- **Overhead Clearance**: Kiểm tra raycast phía trên trước khi kết thúc slide/crouch.
