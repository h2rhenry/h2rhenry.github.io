# District Zero — PHASE3_REPORT.md

## Completed
- **City Foundation (Phase 3.1):** Thành phố 4 khu vực riêng biệt (`Downtown`, `Commercial District`, `Residential Area`, `Industrial Zone`) kết nối bằng hệ thống đường trục chính/phụ, đèn giao thông tại ngã tư trung tâm, bảng quảng cáo, container, công viên và bãi tập bắn 5 mục tiêu thép.
- **DistrictManager & WorldStreaming:** Hiển thị tên khu vực hiện tại theo tọa độ và tối ưu đổ bóng theo khoảng cách (`< 115m` mới castShadow).
- **Vehicle & Traffic (Phase 3.2):** 2 xe người chơi lái được (`Apex GT Sedan`, `Nomad SUV`), lên/xuống xe bằng `E`, điều khiển arcade `WASD` + `Space` phanh tay + `F` còi xe, chống xuyên nhà bằng Rapier raycast, camera bám đuôi theo tốc độ, và **4 tuyến giao thông AI** dừng đúng đèn đỏ và nhường đường khi người chơi đứng trước xe.
- **Advanced NPC (Phase 3.3):** Kế thừa FSM Phase 2, bổ sung `NPCSchedule` (chậm lại vào ban đêm), né/hoảng loạn khi xe lao nhanh lại gần, và **distance-based AI throttling** (`>45m` giảm 2x, `>90m` giảm 6x tần suất cập nhật).
- **Mission System (Phase 3.4):** Kiến trúc data-driven hoàn toàn (`missionsConfig.json`), **5 nhiệm vụ liên kết** (`A New Beginning` → `First Errand` → `City Tour` → `On The Road` → `Practice Makes Perfect`), cột sáng beacon chỉ đường trên bản đồ, thưởng tiền mặt và cập nhật `MissionHUD`.
- **Day/Night, Weather & Ambient Audio (Phase 3.5):** Chu kỳ ngày/đêm (`T` chuyển nhanh Sáng/Trưa/Hoàng hôn/Đêm) tự bật đèn đường và đèn pha xe; 3 trạng thái thời tiết (`Y`: `Clear`, `Cloudy`, `Rain`) có hạt mưa GPU và mặt đường ẩm bóng; âm thanh môi trường gió/mưa `AmbientAudio.js`.
- **UI & Bảo toàn Phase 1–2:** Giữ nguyên FPS mặc định, hai tay cầm AKM/M700 đạn vô hạn, sửa lỗi chân idle, crosshair + hit marker, graphics presets `Low/Medium/High`; bổ sung `MissionHUD` và `VehicleHUD` (tốc độ KM/H).

## Partially Completed
- **Visual Assets:** Toàn bộ công trình, phương tiện, tay FPS, súng và NPC hiện dùng procedural 3D sạch để chạy ngay lập tức không lỗi thiếu file; sẵn sàng thay thế bằng `.glb` từ `ASSET_MANIFEST.md`.
- **Traffic AI:** Xe AI đi theo 4 làn đường thẳng có dừng đèn đỏ và nhường người chơi; chưa có logic rẽ ngẫu nhiên giữa nhiều ngã tư.

## Placeholder
- Mô hình 3D tòa nhà, xe, NPC, vũ khí (chi tiết trong `ASSET_MANIFEST.md`).

## Not Implemented
- Multiplayer/Backend, Save/Load toàn bộ thế giới, Minimap, cảnh sát/truy nã (đúng phạm vi loại trừ Phase 3).

## Known Issues & Verification Notes
- Đã kiểm tra **toàn bộ JSON**, **mọi relative ES module import**, và **`node --check` cú pháp** trên tất cả file `.js`: **0 lỗi**.
- **Giới hạn môi trường sandbox:** Sandbox chạy Node.js `v18.20.4`, trong khi Vite 8 yêu cầu Node `20.19+` / `22.12+`, nên chưa chạy trực tiếp `npm run build` trong sandbox. Vui lòng chạy `npm install && npm run build` trên máy local để xác nhận bundle production cuối cùng.
