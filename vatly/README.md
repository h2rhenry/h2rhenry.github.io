# Physics 10 Exam – Website ôn thi Vật lí 10 cuối học kì I

Ứng dụng web tĩnh (HTML5, CSS3, JavaScript ES Modules, IndexedDB, localStorage) giúp học sinh Việt Nam luyện đề Vật lí lớp 10 cuối học kì I trong **45 phút**, tự động tạo mã đề ngẫu nhiên (`PHY10-XXXX`), chấm điểm tự động phần khách quan và chấm phần tự luận (văn bản + ảnh bài làm) bằng **Google Gemini API**.

## 1. Cấu trúc đề thi & ngân hàng câu hỏi

Dữ liệu được trích xuất trực tiếp từ 3 bộ tài liệu `ÔN TẬP_1.docx`, `ÔN TẬP_2.docx`, `ÔN TẬP_3.docx` và các file Hướng dẫn giải tương ứng (giữ nguyên toàn bộ hình vẽ, đồ thị và đáp án gốc):

| Phần | Dạng câu hỏi | Số câu mỗi đề | Tổng ngân hàng | Điểm tối đa | Cơ chế chấm |
| :--- | :--- | :---: | :---: | :---: | :--- |
| Phần I | Trắc nghiệm nhiều lựa chọn | 12 | 36 | 3,0 (0,25/câu) | JavaScript |
| Phần II | Trắc nghiệm Đúng / Sai | 2 (mỗi câu 4 ý) | 6 | 2,0 (1,0/câu) | JavaScript |
| Phần III | Trắc nghiệm trả lời ngắn | 8 | 24 | 2,0 (0,25/câu) | JavaScript |
| Phần IV | Tự luận (hỗ trợ đính kèm ảnh) | 2 | 6 | 3,0 (1,5/câu) | Google Gemini API |

Thang điểm Phần II: đúng 1 ý = `0,1`, đúng 2 ý = `0,25`, đúng 3 ý = `0,5`, đúng 4 ý = `1,0` điểm.

### Lưu ý dữ liệu quan trọng
- **Hiệu chỉnh theo yêu cầu người dùng:** Câu 2b Phần II đề *Ôn tập 1* (*"Từ thời điểm t = 20 s đến thời điểm t = 50 s, xe chuyển động thẳng đều"*) được đặt đáp án đúng là **Đúng (`true`)**.
- **Ghi chú đối chiếu tài liệu gốc:**
  - Câu 2d Phần II đề *Ôn tập 2*: trong file hướng dẫn gốc dòng chữ đỏ ghi `S d)` nhưng phần *Lời giải* ngay bên dưới ghi `(d) Đúng`. Hệ thống dùng đáp án vật lí chính xác là **Đúng** kèm giải thích rõ.
  - Câu 2 Phần III đề *Ôn tập 3*: bảng đáp án gốc ghi `0,16`. Hệ thống giữ nguyên đáp án tài liệu gốc và chú thích rõ phép tính vật lí (`d/t = 60/60 = 1 m/s`).

## 2. Cơ chế random đề

- Giữ nguyên cấu trúc 4 phần và tổng điểm `10,0`.
- Không trùng lặp câu hỏi trong cùng một lượt thi.
- Trộn thứ tự phương án A/B/C/D cho Phần I (trừ câu có thứ tự cố định như sắp xếp các bước hoặc chọn Hình 1–4).
- **Bảo toàn nhóm dữ kiện Phần III:** Các câu dùng chung một dữ kiện/hình vẽ (`groupId`) được gom thành từng khối và chọn bằng thuật toán backtracking để luôn đạt đúng 8 câu mà không bao giờ tách rời nhóm.

## 3. Tích hợp Google Gemini API & Model đã xác minh

Dựa trên tài liệu chính thức của Google AI Studio (`https://aistudio.google.com/docs/models`, truy cập ngày 30/12/2026):

| Model ID | Vai trò trong ứng dụng | Trạng thái |
| :--- | :--- | :--- |
| `gemini-3.5-flash-lite` | Mặc định – nhanh, chi phí thấp, hỗ trợ ảnh & JSON structured output | Stable (thay thế `gemini-2.5-flash`) |
| `gemini-3.8-flash` | Tùy chọn – suy luận STEM/Vật lí sâu hơn | Stable (thay thế `gemini-2.5-pro`) |
| `gemini-helium` | Tùy chọn – Gemini 4 Helium | Stable |

> Không sử dụng các model đã ngừng hỗ trợ / deprecated (`gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-3.7-flash`, `gemini-4-argon`, `gemini-2.0-flash`).

### Link tài liệu chính thức đã kiểm tra
- Models: https://aistudio.google.com/docs/models
- Structured outputs: https://ai.google.dev/gemini-api/docs/structured-output
- Image understanding: https://ai.google.dev/gemini-api/docs/image-understanding
- Rate limits: https://ai.google.dev/gemini-api/docs/rate-limits

### Cơ chế chấm & bảo mật API Key
- API Key lưu trong `localStorage` của trình duyệt, **không** hardcode trong source code, **không** ghi vào console/log/history/file sao lưu JSON.
- Khóa được gửi qua HTTP header `x-goog-api-key` trực tiếp tới `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`.
- Khi gọi Gemini thất bại (lỗi mạng, quota 429, JSON sai schema), kết quả khách quan vẫn được lưu nguyên vẹn, phần tự luận chuyển trạng thái `failed` để **thử chấm lại** mà không tự cho 0 điểm hay tạo bản ghi trùng lặp.

## 4. Hướng dẫn chạy & triển khai GitHub Pages

1. Vì dự án dùng ES Modules và `fetch()` tệp JSON, hãy mở bằng local HTTP server (không mở trực tiếp bằng `file://`):
   ```bash
   python3 -m http.server 8080
   ```
   Sau đó truy cập `http://localhost:8080`.
2. **Triển khai GitHub Pages:**
   - Đẩy toàn bộ nội dung thư mục `physics-10-exam/` lên một repository GitHub.
   - Vào **Settings → Pages → Source: Deploy from a branch**, chọn nhánh `main` và thư mục `/ (root)`.
   - Mở đường dẫn GitHub Pages, vào mục **Cài đặt** để nhập Gemini API Key của bạn.

## 5. Cấu trúc đường dẫn đẹp (không có `.html`)

Các trang phụ được đặt trong thư mục con dạng `<tên-trang>/index.html` để đường dẫn trên trình duyệt và GitHub Pages gọn gàng, không hiển thị đuôi `.html`:

- `/` → Trang chủ (`index.html`)
- `/exam/` → Trang làm bài thi (`exam/index.html`)
- `/result/` → Trang kết quả (`result/index.html`)
- `/history/` → Trang lịch sử (`history/index.html`)
- `/settings/` → Trang cài đặt API Key (`settings/index.html`)

Mọi đường dẫn tài nguyên JSON/hình ảnh trong JavaScript đều được tính động từ `APP_BASE` (`import.meta.url`), nên hoạt động chính xác cả khi triển khai ở domain gốc lẫn thư mục con repository GitHub Pages (ví dụ `https://username.github.io/physics-10-exam/`).
