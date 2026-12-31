# DISTRICT ZERO — PHASE 9 REPORT
## Polish, Optimization & Stability

**Ngày cập nhật:** 31/12/2026  
**Công nghệ:** Three.js `^0.188.0`, Rapier.js (`@dimforge/rapier3d-compat ^0.21.0`), Vite `^8.4.6`, JavaScript ES Modules  
**Nguyên tắc ưu tiên:** Stability → Performance → Visual Quality → Audio Quality (không viết lại hệ thống đang chạy tốt, không tạo manager trùng lặp, không bịa số liệu benchmark).

---

## 1. Kết quả Audit Source Code thực tế (trước khi chỉnh sửa)
- Tổng quy mô: `94` tệp JS (`src/`), `16` tệp JSON (`src/data/`).
- Ánh sáng & Render: `1` DirectionalLight (texel-snapped shadow map), `3` PointLight (tại nội thất), `0` SpotLight, `7` `InstancedMesh`, `90` lần khởi tạo `MeshStandardMaterial`, `53` điểm bật `castShadow = true`.
- Bộ nhớ & Timer: `45` file có hàm `dispose()`, `1` `setInterval` (`DialogueUI.js:48` — đã dọn dẹp đúng trong `close()`/`_finishTyping()`/`dispose()`), `3` `setTimeout` (HUD toast & Crosshair).
- **Lỗi thực tế đã phát hiện:**
  1. **[High] `src/game/Vehicles/VehicleManager.js:73`**: phát `EVENTS.INTERACTION_FEEDBACK` với `{ text: 'Vehicle destroyed!' }` thay vì `{ message: ... }`, khiến `HUD.js:71` (`({ message }) => ...`) không hiển thị thông báo khi xe bị phá hủy.
  2. **[Medium] `src/game/World/SceneManager.js`**: `loadEnvironmentHDRI()` chưa gọi `hdr.dispose()` sau `fromEquirectangular(hdr)` và chưa lưu `_envRT` để giải phóng trong `dispose()`; `currentPresetId` chưa lưu `localStorage` nên bị reset về `medium` khi tải lại trang.
  3. **[Medium] `src/game/Audio/AmbientAudio.js`**: `setWeather()` chỉ xử lý `rain` và `cloudy`, bỏ sót `overcast` và `fog` của Phase 8; chưa có `setVolume()` hay lưu âm lượng; chưa dừng `_windSrc`/`_rainSrc` khi `dispose()`.
  4. **[Medium] `src/game/Audio/AudioManager.js`**: chưa tách `masterVolume` và `sfxVolume` có lưu `localStorage`.
  5. **[Low] `src/game/UI/DebugOverlay.js`**: chưa hiển thị các chỉ số thực tế của `renderer.info` (`drawCalls`, `triangles`, `textures`, `geometries`, số lượng `NPC`, `vehicle`) để phục vụ benchmark trên trình duyệt.

---

## 2. Các nâng cấp & bản sửa lỗi đã triển khai (Phase 9)

### 2.1 Sửa lỗi & Độ ổn định (`VehicleManager.js`, `SceneManager.js`)
- Sửa payload `EVENTS.INTERACTION_FEEDBACK` trong `VehicleManager.js:73` sang `{ message: 'Phương tiện đã bị phá hủy!' }`.
- `SceneManager.js`:
  - Gọi `hdr.dispose?.()` ngay sau khi chuyển sang PMREM cubemap và lưu `this._envRT` để giải phóng trong `dispose()`.
  - Lưu/khôi phục Graphics Preset (`low`, `medium`, `high`) trong `localStorage` (`district_zero_graphics_preset`).
  - Thêm `setGraphicsPreset(presetId, emit)` và `getRenderStats()` (đọc `renderer.info.render` và `renderer.info.memory`).

### 2.2 Âm thanh môi trường & Cài đặt âm thanh (`AmbientAudio.js`, `AudioManager.js`)
- `AmbientAudio.js`: hỗ trợ đủ **5 trạng thái thời tiết** (`clear`, `cloudy`, `overcast`, `rain`, `fog`), bổ sung `_masterGain`, `setVolume(val)`, đọc cấu hình từ `localStorage` và dừng sạch `_windSrc`/`_rainSrc` trong `dispose()`.
- `AudioManager.js`: bổ sung `masterVolume`, `sfxVolume`, `setVolumes({ master, sfx })` áp dụng trực tiếp vào `_masterGain` và lưu `localStorage` (`district_zero_audio_settings`).

### 2.3 Bảng Cài đặt thực tế (`SettingsUI.js`, `GameApp.js`)
- Tạo mới `src/game/UI/SettingsUI.js` (mở/đóng bằng phím **`O`**):
  - Chuyển đổi trực tiếp **Graphics Preset** (`LOW` / `MEDIUM` / `HIGH`).
  - Thanh trượt điều chỉnh thực tế **Master**, **SFX**, **Ambient Volume** (áp dụng ngay lập tức, lưu `localStorage`).
- Khóa `pointerLock` và crosshair khi `SettingsUI` đang mở; dọn dẹp listener `KeyO` và DOM trong `GameApp.dispose()`.

### 2.4 Telemetry Benchmark (`DebugOverlay.js`, `GameApp.js`)
- Mở rộng bảng Debug (`H`) hiển thị live từ `renderer.info`:
  `DC:<drawCalls> TRI:<k> TEX:<textures> GEO:<geometries> NPC:<count> VEH:<count>`
- Dùng `this.ambientSpawner?.count` (đã xác minh getter `count()` trong `AmbientNPCSpawner.js`).

---

## 3. Danh sách file mới & file đã chỉnh sửa
- **File mới:**
  - `src/game/UI/SettingsUI.js`
  - `DISTRICT_ZERO_PHASE9_REPORT.md`
- **File đã chỉnh sửa:**
  - `src/game/Vehicles/VehicleManager.js`
  - `src/game/World/SceneManager.js`
  - `src/game/Audio/AudioManager.js`
  - `src/game/Audio/AmbientAudio.js`
  - `src/game/UI/DebugOverlay.js`
  - `src/game/Core/GameApp.js`
  - `README.md`

---

## 4. Regression Testing & Kiểm tra tĩnh
| Hạng mục | Phương pháp kiểm tra | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| JSON config (`16` tệp) | `JSON.parse` trong Node | Đợi chạy kiểm tra cuối | Kiểm tra ngay khi đóng gói |
| JS syntax & ES imports (`95` tệp) | `node --check` + resolve relative import | Đợi chạy kiểm tra cuối | Kiểm tra ngay khi đóng gói |
| Vehicle destroy toast | Code review `VehicleManager.js` ↔ `HUD.js` | PASS (tĩnh) | Đã đổi `{ text }` → `{ message }` |
| HDRI & EnvRT disposal | Code review `SceneManager.js` | PASS (tĩnh) | Đã thêm `hdr.dispose()` và `_envRT.dispose()` |
| Audio 5 weather states | Code review `AmbientAudio.js` | PASS (tĩnh) | `clear`/`cloudy`/`overcast`/`rain`/`fog` |
| SettingsUI persistence & lock guard | Code review `SettingsUI.js` ↔ `GameApp.js` | PASS (tĩnh) | Lưu `localStorage`, chặn pointerLock/crosshair |
| `npm run build` (Vite 8) | Không chạy được trong sandbox | CHƯA ĐO ĐƯỢC | Sandbox chạy Node `v18.20.4`; Vite `^8.4.6` cần Node `20.19+` hoặc `22.12+` |
| Runtime FPS / Frame Time / 4 độ phân giải | Không có GPU/browser headless trong sandbox | CHƯA ĐO ĐƯỢC | Đã gắn telemetry live vào phím `H` để đo thực tế trên trình duyệt |

---

## 5. Việc chưa triển khai / Dành cho Phase 10 (Final Release)
- Chạy **benchmark thực tế trên trình duyệt** (7 tình huống & 4 độ phân giải `1920×1080`, `1600×900`, `1366×768`, `1280×720`) với bảng debug `H`.
- Chạy `npm install && npm run build` trên môi trường **Node.js 20.19+ / 22.12+**.
- Tùy chọn: thay thế model/audio procedural bằng asset `.glb` và `.ogg`/`.mp3` có bản quyền rõ ràng; gộp thêm material trùng lặp nếu profiler thực tế chỉ ra draw call cao.
