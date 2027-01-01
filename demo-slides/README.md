# PPTX Single-File Viewer

Bản tối giản chỉ để xem **duy nhất 1 file `.pptx`** đặt cùng cấp với `index.html`. Không cần `manifest.json` hay script sinh danh sách.

## Cấu trúc thư mục

```text
.
├── index.html
├── styles.css
├── app.js
└── slides.pptx   ← chép file của bạn vào đây (hoặc đổi biến PPTX_FILE ở dòng 6 file app.js)
```

## Chạy local (Python)

```bash
python3 -m http.server 8080
```

Mở `http://localhost:8080` — trang sẽ tự mở chế độ **Cục bộ** khi phát hiện đang chạy `localhost`. Khi deploy lên domain public, mặc định sẽ dùng **Microsoft Office Online Viewer**.

## Giới hạn

- **Microsoft Viewer** yêu cầu file `.pptx` public (không sau đăng nhập) và có thể không hỗ trợ một số macro/font/hiệu ứng đặc thù.
- **Chế độ cục bộ** (`pptx-vanilla-viewer@4.16.0`) xử lý hoàn toàn trong trình duyệt nhưng không tái tạo 100% layout, font fallback, SmartArt hay animation phức tạp của Microsoft PowerPoint bản mới nhất.
