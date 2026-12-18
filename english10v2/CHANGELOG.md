# Changelog — English 10 Lab

## [2.0.0] — 2026-12-17

### Tính năng mới (New Features)
- **A1 – Question Navigator:** Bảng điều hướng câu hỏi trực quan cho tất cả bài luyện tập và Đề thi thử (phân nhóm theo Listening, Reading, Use of English, Writing), hiển thị trạng thái Chưa làm / Đã làm / Đánh dấu / Kết hợp, hỗ trợ lọc chỉ câu đánh dấu và nút mở gọn trên Mobile.
- **A2 – Mark for Review:** Nút đánh dấu/bỏ đánh dấu xem lại trên từng câu hỏi, đồng bộ tức thời với Question Navigator, hiển thị cảnh báo tổng số câu chưa làm và đã đánh dấu trước khi nộp đề, đồng thời lưu trạng thái đánh dấu vào lịch sử kết quả.
- **A3 – Detailed Exam Report:** Nâng cấp toàn diện trang kết quả Đề thi thử với 4 khu vực: Tổng quan kèm biểu đồ SVG Donut & thẻ KPI, Điểm chi tiết theo từng phần, Đánh giá năng lực dựa trên dữ liệu thực tế, và Review Answers có bộ lọc (Tất cả / Câu sai / Bỏ trống / Đánh dấu). Hỗ trợ xem lại báo cáo chi tiết từ trang Thống kê.
- **B1 – Mistake Notebook (Sổ tay lỗi sai):** Tự động ghi nhận câu sai và câu bỏ trống (tách trạng thái riêng) bằng ID câu hỏi ổn định để chống trùng lặp, đếm số lần sai, lọc theo Kỹ năng / Unit / Dạng bài / Trạng thái, tìm kiếm từ khóa, đánh dấu đã hiểu và **luyện lại trực tiếp** ngay trong sổ tay.
- **C1 – Exam Autosave:** Tự động lưu phiên thi thử vào LocalStorage kèm mốc thời gian kết thúc tuyệt đối (`deadlineAt`), debounce cho ô nhập văn bản, chống nộp bài hai lần, tự động nộp nếu hết giờ khi đóng trình duyệt, hiển thị banner tiếp tục hoặc hủy phiên thi (có xác nhận), không đặt lại thời gian hay số lượt nghe khi tải lại trang.
- **C2 – Backup & Restore:** Xuất dữ liệu JSON theo định dạng `English-10-Lab-Backup-YYYY-MM-DD.json`, nhập lại có kiểm tra định dạng/schema, xem trước nội dung, tùy chọn Gộp (Merge) hoặc Thay thế (Replace), tự động lưu Safety Snapshot trước khi ghi đè, cùng các nút quản lý/xóa dữ liệu có hộp thoại xác nhận.
- **C3 – Exam Blueprint:** Cho phép tùy chỉnh thời gian thi, số lượt nghe, mức độ, phạm vi Units, số câu và điểm tối đa từng phần. Cơ chế chấm điểm tính theo trọng số thực tế của từng phần thay vì chia đều máy móc.
- **VI / EN Bilingual Switcher:** Nút chuyển đổi `🇻🇳 VI | 🇬🇧 EN` trên Topbar với hệ thống i18n tập trung, chuyển ngôn ngữ tức thời không tải lại trang, không làm mất đáp án đang làm và bảo toàn nguyên văn toàn bộ nội dung học tập tiếng Anh.
- **Thời gian Đề thi thử 50 phút:** Nâng mặc định từ 30 phút lên 50:00, tích hợp cảnh báo theo mốc 10 phút, 5 phút và 1 phút với đổi màu trực quan.

### Cải tiến & Refactor kiến trúc (Refactoring)
- Tách hoàn toàn dự án từ 1 tệp HTML 5.6 MB thành kiến trúc đa tệp chuẩn ES Modules (`index.html`, 4 tệp CSS chuyên biệt, 18 module JS tách biệt dữ liệu và logic, 15 tệp audio `.mp3` rời trong `assets/audio/`, tài liệu trong `docs/`).
- Bảo toàn 100% các khóa LocalStorage cũ (`eng10_hk1_full_hub_v2`, `eng10_hk1_wp_drafts_v2`, `eng10_lab_theme`) cùng cơ chế migration an toàn `schemaVersion: 2.0.0`.
- Bảo toàn nguyên vẹn ngân hàng câu hỏi, đáp án, transcript, bài đọc, bản nháp Writing và bảng tự chấm Rubric 1.0 điểm.
- Thay thế toàn bộ hộp thoại xác nhận trình duyệt bằng Modal xác nhận song ngữ thân thiện và hỗ trợ phím `Esc`.

### Lỗi đã khắc phục (Bug Fixes)
- Khắc phục tình trạng mất tiến độ đề thi thử và đặt lại đồng hồ / số lượt nghe khi tải lại trang.
- Khắc phục việc gộp chung câu bỏ trống và câu trả lời sai trong thống kê đánh giá.
- Chuẩn hóa đường dẫn tương đối cho toàn bộ tài nguyên audio, CSS, JS và favicon.

### Giới hạn còn tồn tại (Known Limitations)
- Do sử dụng ES Modules, người dùng cần mở dự án qua HTTP Server cục bộ (như VS Code Live Server hoặc `python3 -m http.server`) thay vì mở trực tiếp tệp qua `file://`.
- Ứng dụng chạy hoàn toàn phía trình duyệt (client-side), do đó dữ liệu gắn với từng trình duyệt/thiết bị cho đến khi người dùng dùng tính năng Backup & Restore để chuyển sang máy khác.
