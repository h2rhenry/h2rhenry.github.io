# Website Ôn tập Đọc hiểu Tự luận (Chấm bài bằng Gemini API)

## Cấu trúc thư mục
- `index.html` — Giao diện chính (chọn đề, ngữ liệu, đồng hồ 25 phút, 5 ô tự luận, kết quả chấm, modal API Key & lịch sử).
- `css/style.css` — Giao diện sạch, dịu mắt với bảng màu RGB xanh dương nhẹ.
- `js/data.js` — Dữ liệu **Đề 2** (Tính kỷ luật), **Đề 3** (Óc sáng tạo), **Đề 4** (Tinh thần tự học) kèm đáp án mẫu và hướng dẫn chấm theo thang 5.0.
- `js/storage.js` — Lưu API key, model, bản nháp từng đề, lịch sử chấm bài và thống kê token theo ngày trong `localStorage`.
- `js/gemini.js` — Gọi trực tiếp REST API Gemini, ép định dạng JSON có cấu trúc và đọc `usageMetadata` (số token thực tế).
- `js/app.js` — Xử lý chuyển đề, đếm từ, hẹn giờ, chấm bài và hiển thị kết quả chi tiết.
- `De_4_va_Dap_An.md` — Bản văn bản riêng của Đề 4 kèm đáp án để in hoặc đọc nhanh.

## Cách sử dụng
1. Giải nén file `.zip`.
2. Mở file `index.html` bằng trình duyệt (Chrome, Edge, Firefox).
3. Ngay khi mở trang, màn hình **Thiết lập Gemini API** sẽ bắt buộc bạn nhập key cá nhân trước khi vào ôn tập.
4. Lấy API key miễn phí tại Google AI Studio (`https://aistudio.google.com/apikey`), dán vào ô nhập, bấm **Kiểm tra kết nối** rồi **Lưu cài đặt**.
5. Chọn đề, làm đủ 5 câu tự luận rồi bấm **Chấm bài bằng Gemini AI**.

## Lưu ý về Model & Bảo mật
- API key **chỉ lưu cục bộ trong `localStorage`** trên trình duyệt của bạn, không chứa key dùng chung, không ghi log, không gửi qua máy chủ trung gian (chỉ gửi qua header `x-goog-api-key` tới `generativelanguage.googleapis.com`).
- Bắt buộc xác minh API Key trước khi mở khóa giao diện. Khi dùng chung máy tính, hãy vào **API cục bộ → Xóa key & Thoát**.
- Mặc định dùng **`gemini-3.5-flash-lite`** (nhanh, tiết kiệm và đang hoạt động; các model cũ `gemini-2.0-flash` / `gemini-2.5-flash` đã ngừng hoặc tự chuyển hướng). Bạn có thể đổi sang `gemini-3.6-flash`, `gemini-3.8-flash` hoặc tự nhập tên model trong mục **Cài đặt API**.

## Ước tính Token & Số bài chấm mỗi ngày

### 1. Token cho mỗi lần chấm (1 đề / 5 câu tự luận)
- **Phần đề cố định (prompt + ngữ liệu + 5 câu + đáp án mẫu + hướng dẫn chấm):** ~1.100 – 1.605 tokens (Đề 3 ngắn hơn ≈ 1.100–1.340; Đề 2 & Đề 4 ≈ 1.280–1.605).
- **Bài làm của học sinh (khoảng 150 – 300 từ):** ~200 – 450 tokens.
- **Đầu ra JSON chấm điểm + nhận xét + gợi ý:** ~450 – 850 tokens (giới hạn `maxOutputTokens: 1400`).
- **Tổng trung bình:** **~1.800 – 2.900 tokens / lần chấm** (thường rơi vào khoảng **2.200 – 2.400 tokens/bài**).

### 2. Một ngày chấm được khoảng bao nhiêu bài? (Gói Free Tier)
- Số lượt chấm mỗi ngày bị giới hạn bởi **RPD (Requests Per Day)** và **RPM (Requests Per Minute)** của từng project trên Google AI Studio:
  - Dòng **Flash-Lite** (`gemini-3.5-flash-lite`): tốc độ khoảng **15 lượt/phút (RPM)**; hạn mức **RPD** tùy từng project hiển thị trong Google AI Studio (với mức phổ biến trước đây là ~250–1.500 lượt/ngày, riêng một bài luyện thi ôn gấp chỉ gửi 1 request/bài nên hoàn toàn đủ dùng cho cá nhân lẫn một lớp học nhỏ).
  - Dòng **Flash** (`gemini-3.8-flash`): tốc độ khoảng **5 lượt/phút (RPM)**.
- Nếu mỗi lần bấm chấm đều tính là 1 request, gói miễn phí hoàn toàn đủ để **một học sinh ôn gấp vài chục đến cả trăm bài/ngày** mà không chạm trần. Để xem con số RPD chính xác của key bạn đang dùng, vào Google AI Studio → **Usage / Rate Limits**.
