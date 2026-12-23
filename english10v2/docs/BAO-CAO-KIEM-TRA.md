# Báo cáo kiểm tra chức năng — English 10 Lab v2.1.0

**Phương pháp:** kiểm thử tự động bằng Playwright + Google Chrome (headless, Linux) trên bản **giải nén từ `English-10-Lab.zip`**, phục vụ qua `python3 -m http.server`. Các số liệu dưới đây là kết quả thực chạy; mục nào không được kiểm tra được ghi ở phần "Chưa kiểm tra".

## Kết quả: 42/42 kiểm tra đạt, không có lỗi console/pageerror
### Kịch bản bắt buộc (mục IX của lộ trình)
| Kịch bản | Kết quả |
|---|---|
| Khởi động không lỗi | Đạt |
| Đề thi 50:00 khi bắt đầu | Đạt |
| Autosave lưu đáp án + đánh dấu | Đạt |
| Tải lại → có thanh "Tiếp tục", đáp án và dấu đánh dấu khôi phục | Đạt |
| Đồng hồ không bị reset sau khi tải lại | Đạt |
| Hết giờ khi đóng tab → hiện báo cáo, lưu lịch sử 1 lần | Đạt |
| Chống nộp bài hai lần | Đạt |
| Báo cáo chuyển sang EN; Dark Mode trên báo cáo | Đạt |
| Nhập JSON chứa HTML độc hại → không thực thi | Đạt |
| Nhập JSON hỏng → báo lỗi | Đạt |
| Khóa cũ được giữ; có bản sao trước migration | Đạt |
| Xuất sao lưu đúng tên `English-10-Lab-Backup-YYYY-MM-DD.json`; xóa dữ liệu rồi Khôi phục (Thay thế) → lịch sử trở lại | Đạt |
| Listening Exam: giới hạn 2 lượt nghe ("Hết lượt nghe (2/2)") | Đạt |
| Xóa lịch sử có hộp thoại xác nhận | Đạt |

### Chức năng khác
Writing: tự lưu nháp, có nút Nộp bài và đồng hồ, số liệu trực tiếp, Rubric hiển thị và cập nhật tổng điểm (đã đối chiếu: 3 tiêu chí × 0.1 trừ 0.1 cấu trúc do <120 từ = 0.2). Reading: Navigator, Mark, nộp bài, Drawer; câu sai/bỏ trống vào Mistake Notebook và hiển thị; Use of English và Listening Practice nộp được; Thống kê có đủ dòng lịch sử; Blueprint chặn khi không chọn Unit; ngôn ngữ EN được giữ sau khi tải lại; phím P mở bài đọc trong đề thi; không có yêu cầu mạng bên ngoài (`localhost` only).

### Responsive
Không tràn ngang ở 390px và 768px trên cả 9 tab (đo `scrollWidth - clientWidth`), kể cả khi có dữ liệu chứa chuỗi dài. Đã xem ảnh chụp thủ công: Dashboard, Writing, Listening/Mock/Settings ở Dark Mode, và các tab ở 390px.

## Chưa kiểm tra / hạn chế của việc kiểm tra
- Chỉ chạy trên Chrome; **chưa thử Firefox, Safari, thiết bị di động thật**.
- Audio: kiểm tra logic đếm lượt và giới hạn bằng sự kiện, **chưa nghe chất lượng âm thanh thực tế**.
- Cảnh báo đồng hồ ở 10/5/1 phút: đã đọc mã (các lớp `warning-10/5/1`) nhưng **chưa chờ chạy thực tế** trong test.
- Phần chấm đoạn văn *bên trong đề thi thử* (bật qua Blueprint) và xem lại đoạn văn từ Lịch sử: đã triển khai nhưng **chưa có kịch bản E2E riêng**; chỉ kiểm tra không lỗi console khi tải.
- Nhập sao lưu ở chế độ "Gộp", tệp từ phiên bản mới hơn và nút khôi phục bản sao trước migration: chưa có kịch bản E2E riêng (đã kiểm tra tồn tại bản sao).
- Kiểm tra khả năng truy cập (screen reader) chưa thực hiện; mới có skip-link, focus trap và aria cơ bản.


---
# Bản 2.2.0 — kết quả kiểm tra tự động (Playwright + Chrome headless)
- Bộ mới e2e_v22: 29/29 đạt — chọn văn bản → nút nổi → modal điền sẵn ngữ cảnh/nguồn; lưu vào khóa riêng; huy hiệu thanh bên; từ trùng mở bản ghi cũ; thẻ từ, escape HTML; Tự kiểm tra; đánh dấu đã thuộc; tìm kiếm; thêm thủ công; còn sau khi tải lại; dịch EN; Backup chứa vocab; Restore (replace) khôi phục; bản sao lưu cũ không xóa vocab; dữ liệu lưu bị sửa tay được làm sạch, không thực thi mã; xóa có xác nhận; câu nối 2/3 → "Đúng một phần (67%)", lịch sử lưu 0.67; viết lại sai 1 từ → một phần; tắt được trong Blueprint; không lỗi trang.
- Chạy lại bộ cũ: e2e_new (không có lỗi), e2e_more 12/12, kiểm tra i18n không thiếu khóa, không tràn ngang ở 390px và 768px trên cả 10 tab (kể cả Từ vựng).
- Chưa kiểm tra tự động: báo cáo đề thi thử có biểu đồ phần "một phần" và điểm Blueprint có phần thập phân chỉ được xem qua mã/logic, chưa có kịch bản E2E riêng.

---
# Bản 2.3.0 — kiểm tra tự động
e2e_v23 12/12 đạt: ô viết khóa khi chưa chọn; không nộp được khi chưa chọn; mở khóa sau khi chọn; mẫu hiển thị; chép nguyên Mẫu 2 → bám 100%, 9/9 tiêu chí, 1.0đ; lưu sampleIdx; đổi sang Mẫu 1 → bám <100%; văn bản không liên quan → 0 tiêu chí; nhãn EN; không lỗi trang. Chạy lại e2e_new, e2e_more, e2e_v22 (29/29) đều đạt (e2e_new được cập nhật để chọn mẫu trước khi viết).
Chưa kiểm tra: tinh chỉnh ngưỡng 60% với bài viết thật của học sinh (có thể cần chỉnh); giao diện mobile của khối chọn mẫu chỉ kiểm tra qua CSS grid, chưa chụp ảnh.
