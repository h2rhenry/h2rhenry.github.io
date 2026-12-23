# Changelog

## 2.3.0 — 2026-12-23

### Writing – Paragraph: chọn 1 trong 2 bài mẫu rồi viết theo
- Trước khi viết phải chọn **Mẫu 1 hoặc Mẫu 2** của đề; ô viết bị khóa và không nộp được nếu chưa chọn. Bài mẫu đã chọn hiện ngay phía trên ô viết để bám theo; có thể đổi mẫu trước khi nộp.
- Chấm theo tiêu chí của bài mẫu đã chọn: mỗi tiêu chí Rubric (câu chủ đề, kết luận, 3 ý, 3 lý do, lời khuyên) được đối chiếu với câu tương ứng của mẫu (đạt khi trùng ≥ 60% từ khóa nội dung), hiển thị "Bám mẫu x%" và câu mẫu đối chiếu. Hệ thống tự tick sẵn các tiêu chí đạt, bạn vẫn xác nhận/sửa lần cuối; điểm trừ (liên kết, cấu trúc/số từ, lỗi) giữ nguyên.
- Thêm chỉ số "Mức bám mẫu" toàn bài; lịch sử lưu mẫu đã chọn (`sampleIdx`).
- Phạm vi: Studio Writing và xem lại lịch sử. Phần đoạn văn trong Đề thi thử chưa đổi.

## 2.2.0 — 2026-12-20

### Chấm điểm một phần (partial credit)
- Câu nối (matching) ở Listening/Đề thi: điểm = số cặp nối đúng / tổng số cặp (ví dụ 2/3 = 0.67 câu).
- Sentence Rewrite: đáp án lệch đúng 1 từ so với đáp án chấp nhận (câu từ 4 từ trở lên; thiếu, thừa hoặc sai 1 từ) được 0.5 câu. Lệch từ 2 từ trở lên = sai.
- Trạng thái mới "Đúng một phần" (màu cam) trong thẻ câu, Question Navigator, báo cáo chi tiết (KPI, biểu đồ tròn, lọc, huy hiệu), lịch sử và điểm theo Blueprint. Có thể tắt trong Exam Blueprint (ô "Chấm điểm một phần").
- Chỉ dùng quy tắc xác định được; Reading/Use of English là trắc nghiệm một đáp án nên không có điểm một phần.

### Kho từ vựng riêng ("Từ vựng của tôi")
- Bôi đen từ/cụm từ trong bài đọc, transcript, câu hỏi hoặc báo cáo → nút nổi "Lưu từ" → nhập nghĩa/ghi chú của bạn, chọn nhãn Từ khó / Từ mới / Từ lạ. Tự lấy câu ví dụ và nguồn.
- Tab riêng: tìm kiếm, lọc theo nhãn/trạng thái, sắp xếp, đánh dấu "đã thuộc", sửa, xóa (có xác nhận), chế độ Tự kiểm tra (ẩn nghĩa, bấm để hiện).
- Lưu trong khóa riêng `eng10_lab_vocab_v1`; được đưa vào Backup & Restore (bản sao lưu cũ không có từ vựng sẽ không xóa kho hiện tại); "Xóa toàn bộ dữ liệu học" giữ lại kho từ. Không gọi từ điển/API; nội dung hiển thị đều được escape.

### Giao diện
- Hệ thống căn chỉnh mới: chiều cao tag/nút thống nhất (--tag-h 26px, --ctl-h 36px), mọi tag/pill/badge căn giữa cả hai trục, hàng tag và tab con căn giữa, thẻ cùng hàng cao bằng nhau, True/False chia 2 cột đều, dòng nối câu dạng lưới.
- Chuyển tiếp các style inline còn lại trong JS sang class tiện ích.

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
