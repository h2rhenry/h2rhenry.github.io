# DISTRICT ZERO — RELEASE NOTES (v1.0.0-rc.1)

**Ngày đóng gói:** 31/12/2026  
**Trạng thái:** **Release Candidate (`v1.0.0-rc.1`)**

## Tổng quan sản phẩm
**District Zero** là game hành động thế giới mở 3D chơi đơn (Single-player), phong cách **Stylized Realism**, chạy trên nền tảng Web Browser với **Three.js**, **Rapier.js** và **Vite**.

## Nội dung chính đã hoàn thiện
- **Thế giới mở 4 khu vực**: Downtown, Commercial, Residential, Industrial với hệ thống ngày/đêm, đèn đường phá vỡ bóng, nội thất 3 tòa nhà (`interior_store`, `interior_garage`, `interior_house`).
- **Chiến dịch cốt truyện 7 nhiệm vụ (`District Zero: Bóng Tối Sau Ánh Đèn`)**:
  - Prologue: `m0_prologue` (*Đêm Mất Điện*)
  - Main 1–5: `m1_missing_ledger`, `m2_garage_trail`, `m3_signal_relay`, `m4_gas_station_watch`, `m5_industrial_drop`
  - Final: `m6_district_truth` (*Sự Thật District Zero*) — tự động mở màn hình **Credits** và lưu game khi hoàn tất.
- **Chiến đấu & Di chuyển**: First-person / Third-person (`V`), `AKM` (`1`), `M700` (`2`), `Unarmed` (`3`), ADS (`RMB`), Sprint (`Shift` + Stamina), Slide (`Ctrl`, hỗ trợ bắn khi trượt), NPC phản ứng & sát thương qua `DamageManager`, cháy nổ có kiểm soát (`ExplosionManager`).
- **Phương tiện & Kinh tế**: 4 loại xe (`Apex GT Sedan`, `Nomad SUV`, `Ranger Pickup`, `Cargo Van`), giao thông AI, **Cửa hàng & Gara tương tác (`ShopGarageUI`)** mua vật phẩm, sửa xe (\$80) và **sơn lại 6 màu** (\$40).
- **Thời tiết & Âm thanh**: 5 trạng thái thời tiết động (`clear`, `cloudy`, `overcast`, `rain`, `fog`), âm thanh Web Audio đồng bộ theo thời tiết, bảng **Cài đặt (`SettingsUI`, phím `O`)** lưu `localStorage`.
- **Khám phá & Save/Load**: 5 điểm bí mật (`ExplorationManager`), 5 hoạt động phụ (`OpenWorldActivities`), **Save/Load schema v7** tự động migrate từ `v4`/`v5`/`v6`.
- **Main Menu & Credits**: nút **Bắt đầu chơi**, **Tiếp tục** (chỉ bật khi có save hợp lệ v4–v7), **Cài đặt** và **Credits**.

## Hướng dẫn cài đặt & chạy local
Yêu cầu: **Node.js `20.19+` hoặc `22.12+`** (để tương thích Vite `^8.4.6`) và trình duyệt hỗ trợ WebGL2.
```bash
npm install
npm run dev       # chạy môi trường phát triển
npm run build     # tạo production build trong thư mục dist/
npm run preview   # chạy thử production build
```
