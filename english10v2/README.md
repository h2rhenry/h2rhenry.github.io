# English 10 Lab (v2.3.0)

Trang web ôn thi cuối học kì 1 môn Tiếng Anh 10 (Global Success, Units 1–5): Listening, Reading, Use of English, Writing và Đề thi thử 50 phút. Toàn bộ chạy trên trình duyệt, **không backend, không API key, không theo dõi**; dữ liệu học tập chỉ nằm trong LocalStorage của máy bạn.

Giao diện song ngữ VI / EN (mặc định VI), Dark Mode, responsive. Font Be Vietnam Pro (OFL) và icon Lucide (ISC) được đóng gói sẵn nên không có yêu cầu mạng bên thứ ba.

> **Lưu ý về nội dung:** 15 bài Listening là văn bản tự biên soạn kèm audio giọng đọc tổng hợp (TTS), không phải đề/audio chính thức. Ma trận đề mặc định (Exam Blueprint) là cấu hình luyện tập do dự án đặt ra, không được xem là ma trận chính thức của Bộ GD&ĐT. Phần Writing không dùng AI: ứng dụng chỉ đếm từ, tìm từ nối và gợi ý dấu hiệu; điểm nội dung do bạn tự xác nhận theo Rubric.

## 1. Cấu trúc dự án

```
English-10-Lab/
├── index.html
├── README.md
├── CHANGELOG.md
├── assets/
│   ├── css/   style.css · components.css · responsive.css · themes.css
│   ├── js/    app.js config.js data.js storage.js i18n.js navigation.js icons.js
│   │          dashboard.js listening.js reading.js use-of-english.js writing.js
│   │          mock-exam.js exam-blueprint.js question-navigator.js
│   │          mistake-notebook.js backup-restore.js statistics.js utils.js
│   ├── audio/ 15 tệp mp3 (u1_easy.mp3 ... u5_hard.mp3)
│   ├── fonts/ Be Vietnam Pro (woff2) + LICENSE-OFL.txt
│   └── images/favicon.svg
└── docs/      PROJECT-STRUCTURE.md · USER-GUIDE.md
```

Mô tả chi tiết từng tệp: `docs/PROJECT-STRUCTURE.md`.

## 2. Cách mở website

Dự án dùng ES Modules nên **không mở trực tiếp bằng `file://`** (trình duyệt chặn module). Hãy chạy một máy chủ tĩnh cục bộ:

```bash
cd English-10-Lab
python3 -m http.server 8000      # rồi mở http://localhost:8000
# hoặc:  npx serve .
```

## 3. Chạy bằng VS Code Live Server

1. Cài tiện ích **Live Server** (Ritwick Dey).
2. Mở thư mục `English-10-Lab` bằng VS Code.
3. Chuột phải `index.html` → **Open with Live Server**.

## 4. Triển khai trên static hosting

Chỉ cần tải toàn bộ thư mục lên GitHub Pages, Netlify, Cloudflare Pages hoặc bất kỳ hosting tĩnh nào (thư mục gốc là nơi chứa `index.html`). Không cần bước build. Nên phục vụ qua HTTPS và để máy chủ trả `Content-Type: audio/mpeg` cho tệp mp3.

## 5. Cách chỉnh sửa dữ liệu câu hỏi

Toàn bộ nội dung nằm trong `assets/js/data.js`:

| Biến | Nội dung |
|---|---|
| `UNITS` | Thông tin 5 Unit |
| `LISTEN_PASSAGES` | Bài nghe: `id, unit, title, level (Easy/Medium/Hard), transcript, questions[]` |
| `AUDIO_FILES` | Ánh xạ `id bài nghe → đường dẫn mp3` |
| `READING_PASSAGES`, `ADS_DATA`, `CLOZE_DATA`, `ARR_DATA` | Reading và Use of English |
| `REWRITE_DATA`, `WPROMPTS` | Viết lại câu (3 cấu trúc) và đề viết đoạn văn |

Mỗi câu hỏi cần `id` **duy nhất và ổn định** (Sổ tay lỗi sai, Mark for Review và autosave dùng `id` này; đổi `id` sẽ làm mất liên kết với dữ liệu đã lưu). Các dạng câu Listening: `mcq`, `tf`, `gap`, `note`, `match`, `short`. Với câu điền từ, khai báo `accepted: [...]` để chấp nhận nhiều đáp án. Trường `cue` là đoạn transcript dùng để highlight dẫn chứng. Sau khi sửa, tải lại trang (Ctrl+F5).

## 6. Cách bổ sung audio

1. Đặt tệp `.mp3` vào `assets/audio/`, ví dụ `u3_hard.mp3`.
2. Khai báo trong `AUDIO_FILES` của `data.js`: `"u3_hard": "assets/audio/u3_hard.mp3"`.
3. Thêm hoặc sửa bài tương ứng trong `LISTEN_PASSAGES` (cùng `id`) kèm `transcript` khớp với audio và `durationSec`/`durationLabel`.
4. Nếu dùng audio có bản quyền, bạn tự chịu trách nhiệm về giấy phép; nên ghi đúng nguồn ở `sourceType`.

## 7. Cách thay đổi Exam Blueprint

Vào **Cài đặt & Dữ liệu → Cấu hình Đề thi thử**. Có thể chỉnh: thời gian thi (mặc định 50 phút; nhắc ở 10/5/1 phút), số lượt nghe tối đa, số câu và điểm từng phần, Unit, mức độ (chỉ Listening), dạng câu Listening, kỹ năng Reading, cấu trúc Viết lại câu và phần viết đoạn văn tùy chọn (mặc định tắt). Cấu hình được kiểm tra ngay; nếu không đủ câu trong kho theo bộ lọc, nút lưu bị chặn và lý do hiện rõ. Nút **Khôi phục mặc định** đưa về cấu trúc gốc.

## 8. Cách Backup & Restore

**Cài đặt & Dữ liệu → Sao lưu & Khôi phục**

- **Xuất:** tải tệp `English-10-Lab-Backup-YYYY-MM-DD.json` (lịch sử, Mistake Notebook, bản nháp Writing, Blueprint, ngôn ngữ, giao diện).
- **Nhập:** chọn tệp JSON → ứng dụng kiểm tra định dạng, phiên bản và hiển thị bản xem trước (số lượt làm bài, câu lỗi, bản nháp, mục bị bỏ qua) → chọn **Gộp** (giữ cấu hình hiện tại) hoặc **Thay thế** → xác nhận.
- Nếu nhập lỗi giữa chừng, dữ liệu hiện tại được hoàn nguyên. Tệp lỗi/không hợp lệ không làm mất dữ liệu; tệp lớn hơn 8 MB hoặc từ phiên bản mới hơn bị từ chối. Nội dung nhập luôn được làm sạch, không bao giờ thực thi mã.
- Khi nâng cấp từ bản cũ, ứng dụng tự lưu một bản sao dữ liệu thô trước khi chuyển đổi; có nút khôi phục bản đó ở cùng màn hình.

## 9. Điểm một phần và Từ vựng của tôi (v2.2.0)
- **Điểm một phần:** câu nối = tỉ lệ cặp đúng; Sentence Rewrite lệch đúng 1 từ = 0.5. Tắt/bật trong Exam Blueprint → "Chấm điểm một phần".
- **Từ vựng:** bôi đen một từ → bấm "Lưu từ". Dữ liệu ở khóa `eng10_lab_vocab_v1` trên máy bạn, có trong Backup. Nghĩa do bạn tự nhập (không dùng từ điển/API).

## 10. Writing – Paragraph theo bài mẫu (v2.3.0)
Chọn Mẫu 1 hoặc Mẫu 2 → viết bám theo mẫu → nộp. Rubric 1.0đ được đối chiếu với từng câu của mẫu đã chọn (≥ 60% từ khóa trùng thì tự tick, bạn xác nhận lần cuối).

## Giấy phép thành phần

- Be Vietnam Pro: SIL Open Font License 1.1 (`assets/fonts/LICENSE-OFL.txt`).
- Lucide icons: ISC License (đường vẽ SVG được nhúng trong `assets/js/icons.js`).
