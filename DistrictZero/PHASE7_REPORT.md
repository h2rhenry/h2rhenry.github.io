# District Zero — Phase 7 Master Report (`PHASE7_REPORT.md`)

Tài liệu tổng hợp toàn bộ Phase 7 (Advanced Gameplay, Player Movement & World Simulation).

## 1. Các tính năng & sửa lỗi đã triển khai
- **Phase 7.1 — Responsive HUD & Minimap Redesign** (`src/styles/main.css`, `src/game/UI/HUD.js`):
  - **Nguyên nhân lỗi cũ**: `.hud-vitals` (`left: 20px; bottom: 58px`) bị `.dz-minimap` (`left: 20px; bottom: 20px`) che khuất trực tiếp.
  - **Khắc phục**: Chuyển sang layout responsive với `clamp()` và `@media (max-width: 1366px)`: Minimap chiếm góc dưới trái, thanh Máu/Tiền/Stamina & trạng thái `SPRINT`/`SLIDING` xếp gọn bên phải Minimap (không chồng lấn ở 1920×1080, 1600×900, 1366×768).
- **Phase 7.2 — NPC Damage System Overhaul** (`npcsConfig.json`, `DamageManager.js`, `NPC.js`, `MissionManager.js`):
  - Loại bỏ cơ chế bất tử mặc định trên mọi NPC (gồm cả Quest & Essential NPC).
  - Tất cả nguồn sát thương (`bullet`, `unarmed`, `melee`, `explosion`, `vehicle`) đều đi qua một pipeline thống nhất trong `DamageManager`.
  - Chuyển việc bảo vệ tính nhất quán nhiệm vụ sang `MissionManager` (tự động đánh dấu nhiệm vụ `Failed` nếu `targetNpcId` của objective hiện tại bị hạ).
- **Phase 7.3 — Street Light Bulb-Only Fix** (`BreakableObject.js`, `GameApp.js`):
  - Gỡ bỏ `rotation.z = 0.72` cho loại `streetlight`.
  - Khi bắn trúng đèn đường, chỉ bóng đèn tắt (`emissiveIntensity = 0`, đổi màu thủy tinh tối) và `PointLight` bị disable qua `StreetLightManager.setLampDestroyed()`; **cột đèn và collider của cột đứng nguyên 100%**.
- **Phase 7.4 — Sprint & Stamina System** (`PlayerController.js`, `ThirdPersonCamera.js`, `HUD.js`):
  - `Shift` để chạy nhanh (`runSpeed * 1.32`), tiêu hao Stamina (`18/s`), tự hồi phục (`22/s` sau trễ `0.4s`), tăng nhẹ FOV (`+5.5°` trong FPS).
- **Phase 7.5 — Slide System** (`InputManager.js`, `PlayerController.js`, `ThirdPersonCamera.js`):
  - Nhấn **`Ctrl` (`ControlLeft`/`ControlRight`)** khi đang chạy nhanh để trượt (`11.4+ m/s`, ma sát giảm tốc tự nhiên, thời lượng tối đa `0.92s`, hạ mượt camera `-0.68m`).
  - Giữ nguyên phím `C` cho đổi crosshair để tránh xung đột phím Phase 2.
  - Có kiểm tra raycast trần/mái hiên phía trên trước khi đứng dậy.
- **Phase 7.6 — Shooting While Sliding** (`WeaponManager.js`, `PlayerController.js`):
  - Cho phép bắn **AKM**, **M700**, ngắm **ADS** và đổi súng ngay trong lúc trượt mà không reset vận tốc trượt hoặc chuyển animation về đứng.

## 2. Kiểm tra kỹ thuật & Giới hạn môi trường
- Kiểm tra tự động toàn bộ dự án: **16 file JSON** hợp lệ (`JSON.parse`), **92 file JS** qua `node --check` với **0 lỗi cú pháp**, **0 đường dẫn ES module `import` lỗi**.
- **Known Issue (môi trường sandbox)**: Sandbox chạy **Node `v18.20.4`**, nên chưa thể chạy `npm install && npm run build` của Vite `^8.4.6` trực tiếp tại đây. Khi chạy trên máy cá nhân vui lòng dùng **Node.js 20.19+ hoặc 22.12+** và chạy `npm install && npm run dev`.
- Asset 3D vẫn là procedural stylized fallback (chưa nhúng file `.glb` thực tế từ Quaternius/Kenney).
