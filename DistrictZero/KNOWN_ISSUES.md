# DISTRICT ZERO — KNOWN ISSUES & LIMITATIONS (v1.0.0-rc.1)

## Hạn chế môi trường build
1. **Chưa chạy `npm run build` / `npm run preview` trong sandbox**: sandbox hiện chạy Node.js `v18.20.4`, trong khi Vite `^8.4.6` yêu cầu **Node.js `20.19+` hoặc `22.12+`**. Cần build và smoke-test trực tiếp trên máy local có Node 20.19+/22.12+.
2. **Chưa đo FPS/Frame Time thực tế trên GPU**: chưa có trình duyệt/GPU headless trong sandbox. Đã tích hợp sẵn telemetry `DC/TRI/TEX/GEO/NPC/VEH` trong bảng debug phím `H`.

## Hạn chế tính năng hiện tại (không gây crash)
3. **Asset procedural stylized**: mô hình nhân vật, 4 loại xe (`sedan`, `suv`, `pickup`, `van`), nội thất và âm thanh hiện dùng procedural fallback (sẵn sàng thay thế bằng `.glb`/`.ogg` nếu mở rộng sau này).
4. **Menu Pause toàn phần**: khi mở bảng `I`/`M`/`O`/`Credits` hệ thống đã chặn pointer-lock, crosshair và bắn, nhưng vòng lặp mô phỏng thế giới phía sau vẫn tiếp tục chạy (chưa tách cờ `paused` đóng băng toàn bộ Rapier physics/AI).
5. **Điểm nghỉ ngơi tại Nhà dân (`interior_house`)**: hiện dùng vùng tương tác ở cuối phòng (`-24, -22`, bán kính `2.6m`) để hồi đầy HP và tự lưu; chưa có mesh giường ngủ 3D riêng biệt.
6. **Xác nhận ghi đè New Game**: nút `Bắt đầu chơi` khởi động trực tiếp mà không xóa save cũ; người chơi chỉ ghi đè save khi nhấn `K` hoặc hoàn thành nhiệm vụ/nghỉ ngơi.
