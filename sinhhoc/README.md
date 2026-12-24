# BIOLOGY 10 – FINAL EXAM PREPARATION

Nền tảng ôn tập và thi thử cuối Học kì I môn Sinh học lớp 10 (Blue Academic Design System), chạy hoàn toàn bằng HTML5, CSS3 và Vanilla JavaScript — **không cần backend, không cần đăng nhập**, phù hợp triển khai trực tiếp trên **GitHub Pages**.

## 1. Cách chạy nhanh

### Chạy cục bộ (Local)
Do trình duyệt chặn `fetch()` đọc tệp `.json` qua giao thức `file://`, hãy chạy qua một máy chủ tĩnh nhỏ:

```bash
cd biology10-final-exam
python3 -m http.server 8000
```
Sau đó mở trình duyệt truy cập: `http://localhost:8000` (hoặc dùng extension **Live Server** trong VS Code).

### Triển khai lên GitHub Pages
1. Tạo repository mới trên GitHub.
2. Tải toàn bộ nội dung thư mục `biology10-final-exam/` lên nhánh `main`.
3. Vào **Settings → Pages → Source: Deploy from a branch (`main` / root)**.
4. Chia sẻ link cho cả lớp sử dụng trên điện thoại và máy tính.

---

## 2. Báo cáo kiểm kê dữ liệu (PHASE 1 – DATA AUDIT)

- **Nguồn chính thức:** `ONTAPHK1KHOI10CODAPAN.pdf` (12 trang).
- **Tổng số câu hỏi khách quan trích xuất:** **40 câu** (0 câu tự bịa, 0 câu bỏ sót):
  - **Phần I – Trắc nghiệm nhiều lựa chọn (`multiple_choice`):** 24 câu (`BIO_MC_001` – `BIO_MC_024`, trang 1–5).
  - **Phần II – Trả lời ngắn (`short_answer`):** 12 câu (`BIO_SA_001` – `BIO_SA_012`, trang 5–8).
  - **Phần IV – Đúng / Sai (`true_false`):** 4 câu / 16 nhận định (`BIO_TF_001` – `BIO_TF_004`, trang 9–12).
- **Hình ảnh & bảng số liệu đã trích xuất:**
  - `assets/images/sa_q3_transport.png` — Hình 1: Các hình thức vận chuyển qua màng sinh chất (`BIO_SA_003`).
  - `assets/images/sa_q10_signaling.png` — Sơ đồ quá trình truyền tin tế bào (`BIO_SA_010`).
  - `assets/images/tf_q2_animal_cell.png` — Hình 9.3: Cấu tạo tế bào động vật (`BIO_TF_002`).
  - Bảng thành phần dinh dưỡng của 1 quả trứng (100g ăn được) nhúng trực tiếp trong `BIO_TF_001`.
- **Phần đã lược bỏ theo tài liệu nguồn:** Phần II. Tự luận (đã lược bỏ trong file PDF nguồn).
- **Ghi chú đối chiếu với ảnh chụp gốc:**
  - `BIO_MC_001` (Câu 1): PDF ghi đáp án **B**; ảnh chụp gốc chưa khoanh.
  - `BIO_MC_006` (Câu 6): PDF ghi đáp án **B**; ảnh chụp gốc chưa khoanh.
  - `BIO_MC_016` (Câu 16): PDF ghi đáp án **B** (đúng về mặt kiến thức); ảnh chụp gốc có gạch chéo nhỏ ở C, không khoanh B.

---

## 3. Cấu trúc 3 mã đề cố định (`101`, `102`, `103`) & Thang điểm

> **Trạng thái kiểm định thang điểm:** `NEEDS_VERIFICATION` — Tài liệu PDF nguồn không ghi rõ thang điểm chính thức cho từng phần. Ba mã đề cố định `101`, `102`, `103` áp dụng tạm **thang 10 điểm chuẩn GDPT 2018**:

| Phần | Số câu | Điểm mỗi câu | Tổng điểm |
|---|---|---|---|
| Phần I – Trắc nghiệm nhiều lựa chọn | 16 | 0.25đ | 4.00đ |
| Phần II – Đúng / Sai | 4 câu (16 ý) | Theo bậc 0.10 / 0.25 / 0.50 / 1.00đ | 4.00đ |
| Phần III – Trả lời ngắn | 8 | 0.25đ | 2.00đ |
| **Tổng cộng mỗi đề (45 phút)** | **28 câu** | — | **10.00đ** |

- Tất cả **40/40 câu hỏi** đều xuất hiện ít nhất 1 lần trên tập hợp 3 mã đề `101`, `102`, `103`.
- Không trùng câu trong cùng 1 đề. Danh sách câu hỏi cố định trong `data/exams.json`.

---

## 4. Cấu trúc thư mục

```text
biology10-final-exam/
├── index.html
├── css/
│   ├── themes.css
│   ├── main.css
│   ├── components.css
│   └── responsive.css
├── js/
│   ├── storage.js
│   ├── grading.js
│   ├── router.js
│   ├── export.js
│   ├── practice.js
│   ├── exam.js
│   ├── analytics.js
│   ├── settings.js
│   └── app.js
├── data/
│   ├── questions.json
│   ├── exams.json
│   ├── subjects.json
│   └── metadata.json
├── assets/
│   └── images/
│       ├── sa_q3_transport.png
│       ├── sa_q10_signaling.png
│       └── tf_q2_animal_cell.png
└── README.md
```

---

## 5. Lưu ý kỹ thuật
- Dữ liệu của mỗi học sinh được lưu riêng trên trình duyệt bằng **LocalStorage** (key: `bio10_hk1_platform_v1`).
- Hỗ trợ sao lưu / khôi phục dữ liệu dưới dạng tệp **JSON** trong mục **Cài đặt**.
- Xuất kết quả thi thử thành PDF sử dụng báo cáo HTML chuẩn Unicode tiếng Việt (`window.print()`) để đảm bảo **không bao giờ lỗi dấu tiếng Việt**.
- Website tĩnh không thể chống gian lận tuyệt đối với người am hiểu kỹ thuật trình duyệt, nhưng hoàn toàn không hiển thị đáp án hay lời giải trong giao diện khi đang làm bài thi.
