# Cấu trúc dự án

| Tệp | Vai trò |
|---|---|
| `index.html` | Khung trang, 9 tab, modal/drawer. Chữ hiển thị dùng `data-i18n*`; icon dùng `<i data-icon="...">` |
| `assets/css/themes.css` | Biến màu sáng/tối, màu từng kỹ năng |
| `assets/css/style.css` | `@font-face` cục bộ, nền tảng, layout, tiện ích |
| `assets/css/components.css` | Nút, thẻ, câu hỏi, player, Rubric, biểu đồ, modal... |
| `assets/css/responsive.css` | Điểm ngắt 1019 / 860 / 560 px |
| `assets/js/app.js` | Khởi động, nối các module, phím tắt, điều hướng tab |
| `assets/js/config.js` | Hằng số, khóa LocalStorage, Blueprint mặc định, Rubric, `state` dùng chung |
| `assets/js/data.js` | Toàn bộ dữ liệu câu hỏi/bài đọc/audio (xem README mục 5) |
| `assets/js/storage.js` | Đọc/ghi an toàn, migration, bản sao trước nâng cấp, chuẩn hóa dữ liệu |
| `assets/js/i18n.js` | Từ điển VI/EN tập trung, `t()`, `applyStaticI18n()` |
| `assets/js/icons.js` | Bộ icon SVG Lucide (ISC) nhúng sẵn, `icon()` / `hydrateIcons()` |
| `assets/js/navigation.js` | Sidebar, topbar, theme, drawer bài đọc/transcript |
| `assets/js/dashboard.js` · `statistics.js` | Tổng quan, thống kê, lịch sử |
| `assets/js/listening.js` · `reading.js` · `use-of-english.js` | Luyện kỹ năng |
| `assets/js/writing.js` | Viết lại câu, Phòng viết đoạn văn, engine Rubric |
| `assets/js/mock-exam.js` | Đề thi thử, autosave, báo cáo chi tiết (A3) |
| `assets/js/exam-blueprint.js` | Cấu hình, kiểm tra hợp lệ, sinh đề, chấm theo trọng số (C3) |
| `assets/js/question-navigator.js` | Question Navigator + Mark for Review (A1, A2) |
| `assets/js/mistake-notebook.js` | Sổ tay lỗi sai (B1) |
| `assets/js/backup-restore.js` | Sao lưu & khôi phục (C2) |
| `assets/js/utils.js` | Hàm dùng chung: `esc`, toast, modal xác nhận, biểu đồ SVG, a11y overlay |
| `assets/audio/` | 15 mp3 TTS |
| `assets/fonts/` | Be Vietnam Pro woff2 + giấy phép OFL |

So với cấu trúc đề xuất ban đầu, dự án bổ sung `assets/js/icons.js` và `assets/fonts/`.

## Khóa LocalStorage
`eng10_hk1_full_hub_v2` (lịch sử), `eng10_hk1_wp_drafts_v2` (bản nháp), `eng10_lab_theme`, `eng10_lab_lang_v2`, `eng10_lab_mistakes_v2`, `eng10_lab_mock_autosave_v2`, `eng10_lab_blueprint_v2`, `eng10_lab_schema_v2`, `eng10_lab_safety_backup_v2`, `eng10_lab_pre_migration_backup_v1`.


## v2.2.0
- `assets/js/vocab.js`: kho từ vựng (nút nổi, modal, tab). Khóa LocalStorage: `eng10_lab_vocab_v1` (mảng {id,word,meaning,example,tag,known,source,note,created,updated}, tối đa 5000, loại trùng theo từ).
- `utils.js`: `gradeListenQ`, `gradeRewrite`, `REWRITE_PARTIAL_CREDIT`.
