<div align="center">

# H2rhenry | Personal Profile

**Trang hồ sơ cá nhân của Hoàng Hải (h2rhenry), nhà phát triển trong cộng đồng Minecraft server.**

[![Live Site](https://img.shields.io/badge/Live-h2rhenry.github.io-8b5cf6?style=for-the-badge&logo=githubpages&logoColor=white)](https://h2rhenry.is-a.dev)
[![License: MIT](https://img.shields.io/github/license/h2rhenry/h2rhenry.github.io?style=for-the-badge&color=a855f7)](LICENSE)
[![Last Commit](https://img.shields.io/github/last-commit/h2rhenry/h2rhenry.github.io?style=for-the-badge&color=7c3aed)](https://github.com/h2rhenry/h2rhenry.github.io/commits/main)
[![Repo Size](https://img.shields.io/github/repo-size/h2rhenry/h2rhenry.github.io?style=for-the-badge&color=6d28d9)](https://github.com/h2rhenry/h2rhenry.github.io)

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![PWA](https://img.shields.io/badge/PWA-5A0FC8?style=flat-square&logo=pwa&logoColor=white)
![No Build](https://img.shields.io/badge/Build-NO%20NEED-22c55e?style=flat-square)
![Accessibility](https://img.shields.io/badge/A11y-FOCUS%20%7C%20ARIA%20%7C%20REDUCED--motion-8b5cf6?style=flat-square)

[Xem trang](https://h2rhenry.is-a.dev) · [Nội dung chính](#nội-dung-chính) · [Bắt đầu nhanh](#chạy-thử-trên-máy) · [Triển khai](#triển-khai) · [Giấy phép](#giấy-phép)

</div>

---

## Mục lục

- [Nội dung chính](#nội-dung-chính)
- [Danh mục trang](#danh-mục-trang)
- [Công nghệ](#công-nghệ)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Chạy thử trên máy](#chạy-thử-trên-máy)
- [Triển khai](#triển-khai)
- [Các ứng dụng con](#các-ứng-dụng-con)
- [Bảo trì](#bảo-trì)
- [Riêng tư](#riêng-tư)
- [Giấy phép](#giấy-phép)

Website cá nhân và bộ công cụ học tập/web miễn phí của **Hoàng Hải (h2rhenry)**. Dự án được xây dựng chủ yếu bằng HTML, CSS và JavaScript thuần, không framework, không backend và không cần bước build.

**Website:** <https://h2rhenry.is-a.dev>  
**GitHub:** <https://github.com/h2rhenry>

## Nội dung chính

- Hồ sơ cá nhân, kỹ năng, kinh nghiệm và mạng xã hội
- Trạng thái Discord trực tiếp qua Lanyard API
- Trình phát nhạc và danh sách phát trên trang chủ
- Chế độ sáng/tối, giao diện Việt/Anh và bộ đếm lượt truy cập
- Trang tổng hợp dự án và tài nguyên Minecraft
- Công cụ học Tiếng Anh và Hóa học
- Progressive Web App (PWA) với service worker
- Giao diện đáp ứng trên điện thoại và máy tính

## Danh mục trang

| Đường dẫn | Nội dung |
| --- | --- |
| [`/`](index.html) | Trang hồ sơ cá nhân |
| [`/projects/`](projects/index.html) | Dự án Skript, plugin và tài nguyên Minecraft |
| [`/EvoEnglish/`](EvoEnglish/index.html) | Nền tảng tự học Tiếng Anh, lộ trình CEFR, IELTS và TOEIC |
| [`/english10/`](english10/index.html) | Luyện ngữ pháp và kỹ năng Tiếng Anh lớp 10 |
| [`/english10v2/`](english10v2/index.html) | English 10 Lab dành cho ôn thi học kì |
| [`/hoahoc/`](hoahoc/index.html) | Ôn tập Hóa học 10, liên kết hóa học |
| [`/counter/`](counter/index.html) | Công cụ đếm thời gian học tập |
| [`/study-corner/`](study-corner/) | Các công cụ học tập ẩn trong Study Corner |

## Công nghệ

- HTML5
- CSS3, CSS custom properties và responsive layout
- JavaScript thuần
- Web APIs: `localStorage`, `CacheStorage`, Service Worker và Web Speech
- PWA với `manifest.json`
- Lanyard API cho trạng thái Discord
- Font Awesome và Google Fonts
- GitHub Pages để triển khai

## Cấu trúc thư mục

```text
.
├── index.html              Trang hồ sơ
├── projects/               Trang dự án và tài nguyên
├── EvoEnglish/             Ứng dụng học Tiếng Anh độc lập
├── english10/              Công cụ luyện Tiếng Anh lớp 10
├── english10v2/            English 10 Lab và tài liệu bổ sung
├── hoahoc/                 Công cụ ôn tập Hóa học 10
├── counter/                Bộ đếm thời gian học tập
├── study-corner/           Các công cụ hỗ trợ học tập
├── css/style.css           Giao diện chung
├── js/
│   ├── main.js             Logic trang chủ
│   ├── theme.js            Chế độ sáng/tối
│   ├── animations.js       Hiệu ứng cuộn và xuất hiện
│   └── casio-fx580vnx.js   Mô phỏng máy tính Casio
├── assets/                 Hình ảnh, biểu tượng và nhạc
├── manifest.json           Cấu hình PWA
├── sw.js                   Service worker của trang chính
├── CNAME                   Tên miền tùy chỉnh
└── LICENSE                 Giấy phép MIT
```

## Chạy thử trên máy

Trang cần được phục vụ qua HTTP để service worker và các module hoạt động đúng. Không khuyến nghị mở `index.html` trực tiếp bằng `file://`.

```bash
git clone https://github.com/h2rhenry/h2rhenry.github.io.git
cd h2rhenry.github.io

python3 -m http.server 8000
```

Sau đó mở <http://localhost:8000>.

## Triển khai

Dự án được thiết kế cho GitHub Pages:

1. Đẩy mã nguồn lên nhánh `main`.
2. Vào **Settings → Pages**.
3. Chọn **Deploy from a branch**.
4. Chọn nhánh `main` và thư mục `/ (root)`.
5. Lưu lại cấu hình và chờ GitHub Pages xuất bản.

Tên miền tùy chỉnh được cấu hình trong tệp [`CNAME`](CNAME).

## Các ứng dụng con

Một số thư mục hoạt động như ứng dụng độc lập:

- `EvoEnglish/` có `package.json`, dùng Node.js để chạy kiểm thử và máy chủ tĩnh.
- `english10v2/` có tài liệu thay đổi và hướng dẫn riêng trong [`english10v2/README.md`](english10v2/README.md).
- Các trang khác không có phụ thuộc npm ở cấp thư mục gốc.

Ví dụ chạy EvoEnglish:

```bash
cd EvoEnglish
python3 -m http.server 8000
```

Hoặc chạy bộ kiểm thử của EvoEnglish:

```bash
cd EvoEnglish
npm test
```

## Bảo trì

Một số điểm cần lưu ý khi cập nhật:

- Màu sắc chung nằm trong `css/style.css`.
- Chế độ sáng/tối được xử lý tại `js/theme.js`.
- Trình phát nhạc, trạng thái Discord và cấu hình trang chủ nằm trong `js/main.js`.
- Khi thay đổi tài nguyên cache, cập nhật `CACHE_VERSION` trong `sw.js`.
- Khi thay đổi CSS hoặc JavaScript của trang chính, có thể cần tăng tham số `?v=` trong các thẻ tải tài nguyên.
- Dữ liệu học tập và cài đặt của nhiều ứng dụng được lưu trong `localStorage` của trình duyệt.

## Riêng tư

Các trang học tập lưu tiến độ, cấu hình và bản nháp trên thiết bị của người dùng. Nội dung này không được đồng bộ với máy chủ trừ khi ứng dụng cung cấp tính năng sao lưu thủ công.

Trang chủ gọi Lanyard API để hiển thị trạng thái Discord và có thể truy cập dịch vụ ngoài cho font, biểu tượng hoặc tài nguyên âm thanh.

## Giấy phép

Mã nguồn của dự án này được phát hành theo [MIT License](LICENSE).

Giấy phép MIT không áp dụng mặc định cho nội dung bên thứ ba: ảnh, logo, nhạc, file tài nguyên Minecraft, dữ liệu đề luyện tập hoặc tài sản thương hiệu có thể thuộc về chủ sở hữu tương ứng.
