# Kiến trúc dự án English 10 Lab

## Nguyên tắc thiết kế
1. **Tách biệt tầng hiển thị, dữ liệu và nghiệp vụ:** `index.html` chỉ chứa khung DOM ngữ nghĩa; `assets/js/data.js` chứa dữ liệu học liệu thuần; mỗi tính năng có một ES Module riêng.
2. **Không ô nhiễm biến toàn cục:** Trạng thái ứng dụng được quản lý tập trung qua đối tượng `state` trong `config.js` và giao tiếp thông qua import/export ES Modules.
3. **Tương thích ngược dữ liệu (Backward Compatibility):**
   - `eng10_hk1_full_hub_v2`: Lịch sử làm bài (được giữ nguyên và mở rộng trường `report`, `markedIds`).
   - `eng10_hk1_wp_drafts_v2`: Bản nháp viết đoạn văn.
   - `eng10_lab_theme`: Tùy chọn Light/Dark Mode.
   - Các khóa mở rộng v2: `eng10_lab_schema_v2`, `eng10_lab_lang_v2`, `eng10_lab_mistakes_v2`, `eng10_lab_mock_autosave_v2`, `eng10_lab_blueprint_v2`, `eng10_lab_safety_backup_v2`.

## Vai trò từng tệp CSS
- `themes.css`: Định nghĩa CSS Custom Properties cho Light Mode (`:root`) và Dark Mode (`body.dark`).
- `style.css`: Reset CSS, typography, App Shell (Sidebar, Topbar, Main Content) và hệ thống Grid.
- `components.css`: Toàn bộ thành phần giao diện (Hero, Cards, Audio Player, Question Navigator, Mark for Review, Exam Report SVG Donut, Mistake Notebook, Settings, Modals, Drawers, Toast).
- `responsive.css`: Breakpoints cho Desktop (`>=1020px`), Tablet (`<=1019px`), Mobile (`<=860px`, `<=560px`) và bảng Question Navigator dạng nổi trên điện thoại.

## Vai trò từng module JavaScript
- `config.js`: Hằng số phiên bản, tên khóa LocalStorage, cấu hình `DEFAULT_BLUEPRINT` (50 phút, 10.0đ) và đối tượng `state`.
- `data.js`: Dữ liệu gốc Units 1–5 và bản đồ đường dẫn tương đối `AUDIO_FILES`.
- `utils.js`: `esc()`, `norm()`, `fmtTime()`, `debounce()`, hàm chấm điểm `checkListenQ()`, `checkRewrite()`, và Modal xác nhận dùng chung.
- `storage.js`: Đọc/ghi LocalStorage an toàn (bắt lỗi quota/JSON hỏng), migration dữ liệu cũ và tạo Safety Snapshot.
- `i18n.js`: Từ điển song ngữ `DICT.vi` / `DICT.en`, hàm `t()`, `applyStaticI18n()` và cơ chế listener cập nhật giao diện tức thời.
- `navigation.js`: Điều hướng tab, thu gọn Sidebar, Mobile Drawer, Passage/Transcript Drawer (phím `P`), Dark Mode (phím `D`), Shortcuts Modal (phím `?`), Audio Play/Pause (phím `Space`).
- `question-navigator.js`: Thành phần điều hướng câu hỏi (A1) và đánh dấu xem lại (A2).
- `mistake-notebook.js`: Sổ tay lỗi sai (B1) với chống trùng lặp bằng ID ổn định và cơ chế luyện lại câu sai trực tiếp.
- `exam-blueprint.js`: Cấu hình ma trận đề thi thử (C3), kiểm tra tính hợp lệ, sinh đề ngẫu nhiên không trùng lặp và chấm điểm theo trọng số từng phần.
- `backup-restore.js`: Xuất/nhập bản sao lưu JSON (C2), kiểm tra schema, gộp/thay thế dữ liệu và dọn dẹp dữ liệu cục bộ.
- `listening.js`, `reading.js`, `use-of-english.js`, `writing.js`: 4 module luyện kỹ năng đã tích hợp đầy đủ A1, A2, B1 và song ngữ VI/EN.
- `mock-exam.js`: Đề thi thử 50 phút tích hợp C1 Autosave thời gian thực, cảnh báo mốc thời gian 10/5/1 phút và báo cáo chi tiết A3.
- `dashboard.js` & `statistics.js`: Trang tổng quan, banner khôi phục đề thi dở, thống kê độ chính xác và xem lại báo cáo thi thử từ lịch sử.
- `app.js`: Khởi tạo theo đúng thứ tự (Storage/Migration → i18n → Theme → Modules → Kiểm tra Autosave hết hạn → Render Dashboard).
