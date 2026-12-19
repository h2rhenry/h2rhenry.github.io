# Changelog

## 2.1.0 — 2026-12-19

### Giao diện
- Thiết kế lại theo phong cách Premium Education Dashboard: màu chủ đạo #2563EB, hero gradient, thẻ thống kê có icon, màu nhận diện từng kỹ năng, thanh bên có icon, topbar kính mờ, hiệu ứng chuyển tab, `prefers-reduced-motion`.
- Dark Mode được tinh chỉnh toàn diện; responsive 390 / 768 / desktop.
- Thay toàn bộ emoji trang trí bằng bộ icon SVG Lucide nhúng sẵn (`icons.js`).
- Dashboard: biểu đồ radar năng lực, biểu đồ xu hướng điểm, danh sách gần đây. Thống kê: biểu đồ xu hướng, lọc theo kỹ năng, "xem thêm".
- Font Be Vietnam Pro đóng gói cục bộ (bỏ Google Fonts); bỏ gần như toàn bộ inline style; có skip-link và focus trap cho modal/drawer.

### Tính năng mới / bổ sung
- Writing – Phòng viết đoạn văn viết lại hoàn toàn: đồng hồ đếm, tự lưu nháp, số liệu trực tiếp (từ, câu, đoạn, từ nối), thanh đo 120–150 từ, checklist, nộp bài, Rubric 1.0đ (0.1/0.1/0.3/0.3/0.2; trừ 0.1 liên kết, 0.1 cấu trúc/số từ, 0.1 mỗi 3 lỗi). JS chỉ đưa ra *gợi ý*; tiêu chí nội dung do người học xác nhận; bài mẫu mở sau khi nộp; lưu và xem lại trong lịch sử.
- Đề thi thử: phần đoạn văn tùy chọn (Blueprint), nút mở Bài đọc/Transcript (phím P) cũng hoạt động trong đề thi, xem lại transcript và dẫn chứng sau khi nộp, chấm đoạn văn trong báo cáo chi tiết.
- Exam Blueprint: lọc theo Unit, dạng câu Listening, kỹ năng Reading, cấu trúc Viết lại; kiểm tra hợp lệ nhiều lỗi cùng lúc, không tự "chữa" bằng cách lấy câu ngoài bộ lọc.
- Backup & Restore: kiểm tra phiên bản, từ chối bản mới hơn, giới hạn 8 MB, nhận bản dump khóa cũ, nhập có hoàn nguyên khi lỗi, nút khôi phục bản sao trước khi nâng cấp.
- Số lượt nghe ở chế độ Practice; nhãn nguồn nội dung "Tự biên soạn + Audio TTS" được nêu rõ.
- Bản dịch VI/EN bổ sung ~130 khóa (Rubric, Blueprint, Backup, Writing, Ngữ pháp); phần tóm tắt ngữ pháp và Rubric giờ có bản EN.
- Tài liệu: README, CHANGELOG, docs/PROJECT-STRUCTURE.md, docs/USER-GUIDE.md.

### Lỗi đã khắc phục
- Đề thi hết giờ trong lúc đóng tab: khi mở lại, báo cáo bị ẩn → nay hiển thị đúng và lưu lịch sử một lần.
- XSS: dữ liệu lịch sử/lỗi sai/bản nháp nhập từ JSON hoặc LocalStorage được chuẩn hóa và escape; thống kê/dashboard không còn chèn số/chuỗi chưa escape.
- Không có bản sao lưu trước khi nâng cấp dữ liệu → nay luôn ghi bản sao thô trước, giữ nguyên dữ liệu gốc nếu chuyển đổi thất bại.
- Bản nháp Writing không được tự lưu, không có nút nộp bài/đồng hồ.
- Phím P không mở được bài đọc trong đề thi thử.
- Chế độ nhập "Gộp" ghi đè cấu hình Blueprint hiện tại.
- Tràn ngang 10px ở trang Reading trên màn hình 390px; tràn ngang do chuỗi dài ở Dashboard/Topbar.
- Hàng cấu hình Exam trong Listening bị inline `display:flex` đè lớp `hidden`.
- Tải font từ Google (yêu cầu mạng bên thứ ba).

### Refactor
- `storage.js` viết lại (bộ chuẩn hóa dữ liệu, migration có danh sách bước, trả về trạng thái lưu); `writing.js`, `exam-blueprint.js` viết lại; `mock-exam.js`, `listening.js`, `backup-restore.js`, `navigation.js`, `app.js`, `statistics.js`, `dashboard.js` cập nhật.
- Số đếm ở thanh bên tính từ dữ liệu thay vì gõ cứng.
- Khóa lưu trữ cũ `eng10_hk1_full_hub_v2`, `eng10_hk1_wp_drafts_v2`, `eng10_lab_theme` được giữ nguyên.

### Không thực hiện (theo phạm vi)
- B2 Study Goals và B3 Bookmarks; Speaking; chấm Writing bằng AI/API.
