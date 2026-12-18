# English 10 Lab — Global Success HK1 (v2.0.0)

Nền tảng ôn thi cuối Học kì 1 môn Tiếng Anh lớp 10 (chương trình **Global Success — Units 1–5**) hoàn toàn chạy phía trình duyệt (client-side), không yêu cầu backend hay cơ sở dữ liệu.

---

## 1. Cấu trúc dự án

```text
English-10-Lab/
├── index.html                        # Cấu trúc HTML chính (nạp CSS & ES Modules)
├── README.md                         # Hướng dẫn cài đặt, chạy và tùy chỉnh
├── CHANGELOG.md                      # Lịch sử phiên bản & thay đổi chi tiết
├── assets/
│   ├── css/
│   │   ├── themes.css                # Biến màu Light Mode & Dark Mode
│   │   ├── style.css                 # Bố cục App Shell, Sidebar, Topbar, Grid
│   │   ├── components.css            # Cards, Audio Player, Navigator, Report, Modals
│   │   └── responsive.css            # Breakpoints cho Desktop, Tablet, Mobile
│   ├── js/
│   │   ├── app.js                    # Điểm khởi chạy (Bootstrap ES Modules)
│   │   ├── config.js                 # Cấu hình, LocalStorage keys, Blueprint mặc định
│   │   ├── data.js                   # Ngân hàng câu hỏi, đáp án, transcript (Units 1–5)
│   │   ├── storage.js                # Quản lý LocalStorage & schema migration v2
│   │   ├── i18n.js                   # Hệ thống song ngữ VI / EN tập trung
│   │   ├── navigation.js             # Sidebar, Topbar, Dark Mode, Drawer, Phím tắt
│   │   ├── dashboard.js              # Trang tổng quan & Banner khôi phục đề thi dở
│   │   ├── listening.js              # Module Listening (Practice & Exam Mode)
│   │   ├── reading.js                # Module Reading Comprehension (4 bài · 36 câu)
│   │   ├── use-of-english.js         # Module Ads, Cloze, Sắp xếp câu & Ngữ pháp
│   │   ├── writing.js                # Viết lại câu (25 câu) & Phòng viết đoạn văn + Rubric 1.0đ
│   │   ├── mock-exam.js              # Đề thi thử 50 phút, C1 Autosave & A3 Exam Report
│   │   ├── exam-blueprint.js         # C3 Cấu hình ma trận đề & chấm điểm trọng số
│   │   ├── question-navigator.js     # A1 Bảng điều hướng câu hỏi & A2 Mark for Review
│   │   ├── mistake-notebook.js       # B1 Sổ tay lỗi sai & luyện lại trực tiếp
│   │   ├── backup-restore.js         # C2 Sao lưu & Khôi phục JSON + Safety Snapshot
│   │   ├── statistics.js             # Thống kê, lịch sử & xem lại báo cáo thi thử
│   │   └── utils.js                  # Hàm tiện ích, escape HTML, chấm điểm, Confirm Modal
│   ├── audio/                        # 15 tệp âm thanh MP3 (u1_easy.mp3 → u5_hard.mp3)
│   └── images/
│       └── favicon.svg               # Biểu tượng thương hiệu English 10 Lab
└── docs/
    ├── PROJECT-STRUCTURE.md          # Kiến trúc chi tiết từng module
    └── USER-GUIDE.md                 # Hướng dẫn sử dụng đầy đủ cho học sinh & giáo viên
```

---

## 2. Cách mở website

> **Lưu ý quan trọng về ES Modules:** Dự án sử dụng chuẩn JavaScript **ES Modules** (`<script type="module">`). Trình duyệt hiện đại chặn nạp ES Modules khi mở trực tiếp bằng giao thức `file://` (nhấp đúp `index.html`) do chính sách CORS. Hãy chạy qua **VS Code Live Server** hoặc một HTTP server cục bộ như hướng dẫn bên dưới.

---

## 3. Cách chạy bằng VS Code Live Server (Khuyên dùng)

1. Giải nén tệp `English-10-Lab.zip`.
2. Mở thư mục `English-10-Lab` trong **Visual Studio Code**.
3. Cài đặt tiện ích **Live Server** (tác giả Ritwick Dey) nếu chưa có.
4. Nhấp chuột phải vào tệp `index.html` → chọn **Open with Live Server** (hoặc bấm nút **Go Live** ở góc dưới bên phải).
5. Trình duyệt sẽ tự động mở tại `http://127.0.0.1:5500/index.html`.

### Chạy nhanh bằng dòng lệnh (Python hoặc Node.js)

```bash
cd English-10-Lab
python3 -m http.server 8080
# Sau đó mở trình duyệt truy cập: http://localhost:8080
```

Hoặc với Node.js:

```bash
npx serve .
```

---

## 4. Cách triển khai trên Static Hosting

Dự án 100% tĩnh (static), sử dụng đường dẫn tương đối nên có thể triển khai ngay trên:

- **GitHub Pages:** Đẩy toàn bộ thư mục `English-10-Lab/` lên repository → vào *Settings → Pages* → chọn nhánh `main` (thư mục gốc `/`).
- **Netlify / Vercel / Cloudflare Pages:** Kéo thả trực tiếp thư mục `English-10-Lab/` vào giao diện Deploy (không cần lệnh build).

---

## 5. Cách chỉnh sửa dữ liệu câu hỏi

Toàn bộ dữ liệu học liệu nằm trong `assets/js/data.js`:

- `UNITS`: Danh sách 5 Unit Global Success.
- `LISTEN_PASSAGES`: 15 bài nghe (105 câu hỏi) kèm `transcript`, `cue`, `answer`, `explanation`.
- `READING_PASSAGES`: 4 bài đọc hiểu (36 câu hỏi).
- `ADS_DATA` / `CLOZE_DATA` / `ARR_DATA`: Ngân hàng 42 câu Use of English.
- `REWRITE_DATA`: 25 câu viết lại câu (3 cấu trúc) kèm danh sách đáp án chấp nhận `accepted`.
- `WPROMPTS`: 3 đề viết đoạn văn kèm bài mẫu chuẩn.

Khi thêm câu hỏi mới, hãy đặt `id` duy nhất (không trùng lặp) để tính năng **Mistake Notebook** và **Exam Autosave** nhận diện chính xác.

---

## 6. Cách bổ sung Audio

1. Đặt tệp âm thanh `.mp3` mới vào thư mục `assets/audio/` (ví dụ: `u5_extra.mp3`).
2. Mở `assets/js/data.js` và khai báo ánh xạ trong `AUDIO_FILES`:
   ```js
   export const AUDIO_FILES = {
     ...
     u5_extra: 'assets/audio/u5_extra.mp3'
   };
   ```
3. Thêm đối tượng bài nghe tương ứng có `id: "u5_extra"` vào mảng `LISTEN_PASSAGES`.

---

## 7. Cách thay đổi Exam Blueprint

1. Trên giao diện website, mở mục **Cài đặt & Dữ liệu (Settings & Data)** → tab **Cấu hình Đề thi thử (Exam Blueprint)**.
2. Điều chỉnh:
   - Thời gian làm bài (mặc định **50 phút**).
   - Số lượt nghe Listening (mặc định **2 lượt**).
   - Mức độ bài nghe và phạm vi Units 1–5.
   - Bật/tắt từng phần, số câu hỏi và **điểm tối đa từng phần**.
3. Hệ thống tự động kiểm tra tính hợp lệ và tính điểm tổng theo đúng trọng số từng phần.
4. Bấm **Lưu cấu hình Exam Blueprint** hoặc **Khôi phục mặc định (50 phút · 10.0đ)**.

---

## 8. Cách sao lưu và khôi phục dữ liệu (Backup & Restore)

1. Vào **Cài đặt & Dữ liệu** → tab **Sao lưu & Khôi phục (Backup & Restore)**.
2. **Xuất dữ liệu (Export):** Bấm **Tải bản sao lưu (.json)** để lưu tệp có tên dạng `English-10-Lab-Backup-YYYY-MM-DD.json`.
3. **Nhập dữ liệu (Import):** Chọn tệp JSON đã sao lưu → kiểm tra bảng xem trước (số bản ghi lịch sử, lỗi sai, bản nháp) → chọn chế độ **Gộp thông minh (Merge)** hoặc **Thay thế (Replace)**. Trước khi thay thế, hệ thống tự động tạo một bản **Safety Snapshot** cục bộ để bạn có thể khôi phục nếu cần.

---

## Lưu ý về quyền riêng tư & giới hạn trình duyệt

- Toàn bộ dữ liệu được lưu cục bộ trên trình duyệt của người học bằng `LocalStorage`, không gửi ra máy chủ bên ngoài và không gắn mã theo dõi.
- Vì ứng dụng chạy hoàn toàn phía trình duyệt (client-side), các cơ chế giới hạn lượt nghe và đếm ngược phục vụ mục đích tự rèn luyện nghiêm túc, không thể ngăn chặn can thiệp từ Developer Tools.
