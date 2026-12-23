# Báo cáo thay đổi — English 10 Lab v2.1.0

## 1. Rà soát tính năng theo lộ trình
| Hạng mục | Trước | Sau |
|---|---|---|
| Dashboard Premium, Dark Mode, responsive | Có, giao diện cơ bản | Thiết kế lại (xem mục 2) |
| VI/EN, LocalStorage, không backend | Có, nhưng ngữ pháp/Rubric gõ cứng tiếng Việt, tải Google Fonts | Đã dịch đủ, font cục bộ, không còn yêu cầu mạng bên thứ ba |
| Listening 15 bài, Practice/Exam, tối đa 2 lượt | Có | Giữ; thêm đếm lượt ở Practice, ghi rõ nguồn TTS |
| Reading dạng Drawer/Modal | Có | Giữ; thêm Drawer (phím P) trong đề thi thử |
| Writing Rubric 1.0đ | Thiếu: không nộp bài, không đồng hồ, không tự lưu, tự chấm bằng checkbox thô | Viết lại hoàn toàn (mục 3) |
| A1 Question Navigator / A2 Mark for Review | Có | Giữ |
| A3 Báo cáo chi tiết | Có | Thêm phần đoạn văn, dẫn chứng |
| B1 Mistake Notebook | Có | Giữ |
| C1 Autosave | Có | Giữ; sửa lỗi hết giờ khi đóng tab |
| C2 Backup & Restore | Có, thiếu kiểm tra sâu | Kiểm tra phiên bản/kích thước, hoàn nguyên khi lỗi, chuẩn hóa dữ liệu |
| C3 Exam Blueprint | Có, chưa lọc theo dạng/kỹ năng/cấu trúc | Bổ sung bộ lọc + kiểm tra hợp lệ |
| Migration + bản sao trước nâng cấp | **Thiếu** | Đã có |
| README / CHANGELOG / docs | **Thiếu** | Đã có |
| B2, B3, Speaking, AI chấm Writing | Không làm | Không làm (đúng phạm vi) |

## 2. Giao diện
Hero gradient, thẻ thống kê có icon, màu nhận diện từng kỹ năng, sidebar/topbar mới, radar năng lực, biểu đồ xu hướng, hiệu ứng chuyển tab (tôn trọng `prefers-reduced-motion`), Dark Mode chỉnh lại, icon SVG thay emoji, bỏ inline style, skip-link, focus trap cho modal/drawer.

## 3. Lỗi đã sửa (đã tái hiện ở bản gốc rồi kiểm tra lại)
1. Hết giờ khi đóng tab → báo cáo bị ẩn.
2. XSS qua JSON nhập/LocalStorage.
3. Không có bản sao trước migration.
4. Writing không tự lưu nháp / không có nộp bài / không có đồng hồ.
5. Phím P không mở bài đọc trong đề thi.
6. Chế độ "Gộp" ghi đè Blueprint.
7. Tràn ngang 10px ở Reading (390px); tràn do chuỗi dài ở Dashboard và Topbar.
8. Inline `display:flex` đè lớp `hidden` ở cấu hình Exam Listening.
9. Phụ thuộc Google Fonts.

## 4. Giới hạn cần biết
- Audio Listening là giọng tổng hợp (TTS) cho văn bản tự biên soạn, không phải đề chính thức.
- Rubric: JS chỉ gợi ý (đếm từ, từ nối, từ khóa); các tiêu chí nội dung do người học tự xác nhận. Hình phạt cấu trúc (<120 từ hoặc >1 đoạn) được áp dụng tự động; lỗi chính tả/ngữ pháp do người học nhập số lỗi.
- Reading chỉ có 4 bài (Unit 4–5) như dữ liệu gốc; chưa mở rộng thêm nội dung.
- Ma trận mặc định không phải ma trận chính thức của Bộ GD&ĐT.
- Không có biện pháp chống gian lận tuyệt đối (chạy hoàn toàn ở trình duyệt).
- Dung lượng LocalStorage của trình duyệt có hạn (~5 MB); lỗi ghi được báo cho người dùng.


---
# Bản 2.2.0 (2026-12-20)
Đã triển khai và kiểm tra: (1) điểm một phần (câu nối theo tỉ lệ cặp; Sentence Rewrite lệch 1 từ = 0.5; tắt/bật trong Blueprint), (2) hệ thống căn chỉnh tag/khung đều và căn giữa, (3) kho "Từ vựng của tôi" với khóa riêng `eng10_lab_vocab_v1`, nằm trong Backup, được giữ khi xóa dữ liệu học.
Quyết định thiết kế: nghĩa từ do người học tự nhập (không từ điển/API); điểm một phần chỉ theo quy tắc xác định được. Chi tiết xem CHANGELOG.md.
Chưa kiểm tra: hiển thị trên trình duyệt thật ngoài Chrome; thao tác bôi đen bằng cảm ứng trên điện thoại thật (chỉ giả lập sự kiện chọn văn bản).

---
# Bản 2.3.0 (2026-12-23)
Writing – Paragraph: bắt buộc chọn 1 trong 2 bài mẫu, viết theo mẫu, Rubric đối chiếu theo câu của mẫu đã chọn (ngưỡng 60% từ khóa), có "Mức bám mẫu", lưu mẫu đã chọn trong lịch sử. Chưa áp dụng cho phần đoạn văn trong Đề thi thử.
