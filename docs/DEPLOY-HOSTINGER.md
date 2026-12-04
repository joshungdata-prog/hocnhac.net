# Dựng staging trên Hostinger (Business Web Hosting)

Bản PHP trên hocnhac.net giữ nguyên. Staging chạy ở subdomain riêng, ví dụ `beta.hocnhac.net`, có `noindex`.

## 1. Database
- hPanel → Databases → MySQL: database `u770979470_hocnhac`, user `u770979470_hocnhacnew` (đã tạo).
- phpMyAdmin → chọn database → Import → file `hocnhac-staging-import.sql` (tạo bảng + dữ liệu đã chuyển). File chứa dữ liệu thật: không gửi qua chat, xóa khỏi máy khi không cần.

## 2. Subdomain + Node.js app
- Tạo subdomain như một website riêng (không phải thư mục con), rồi thêm Node.js web app cho nó, nguồn GitHub `joshungdata-prog/hocnhac.net`.
- Build configuration:
  - Framework preset: **Other**
  - Node version: **22.x**
  - Root directory: để trống (gốc repo)
  - Branch: `main` (sau khi merge PR #2) hoặc `feat/nen-tang-nextjs`
  - Package manager: **npm**
  - Build command: `npm run build` (đã tạo sẵn hostinger-app/server.js)
  - Entry file: `hostinger-app/server.js`

## 3. Biến môi trường (hPanel → app → Environment variables)
Tự nhập trên hPanel, không gửi qua chat.

| Biến | Giá trị |
| --- | --- |
| DB_HOST | Host MySQL hiển thị trong hPanel → Databases (thường `localhost`) |
| DB_PORT | 3306 |
| DB_NAME | u770979470_hocnhac |
| DB_USER | u770979470_hocnhacnew |
| DB_PASSWORD | mật khẩu database |
| SESSION_SECRET | chuỗi ngẫu nhiên ≥ 32 ký tự (khác mật khẩu DB) |
| MEDIA_BASE_URL | `https://hocnhac.net` (nơi có thư mục uploads/ của web PHP; trình phát lấy bản nhạc, beat, vocal từ đây sau khi kiểm tra quyền) |

Sau khi đổi biến: restart app.

Cách app lấy học liệu, theo thứ tự:
1. `MEDIA_ROOT` nếu có = thư mục chứa `uploads/` trên cùng hosting (ví dụ `/home/u770979470/domains/hocnhac.net/public_html`).
2. Tự dò `~/domains/<tên miền trong MEDIA_BASE_URL>/public_html/uploads` trên cùng tài khoản hosting.
3. Tải qua mạng từ MEDIA_BASE_URL. Cách này không chạy với web PHP V10.14F-S, vì web cũ bắt đăng nhập
   mới cho mở uploads/ (trả trang "Bạn cần đăng nhập"). Vậy app mới phải đọc file trực tiếp (1 hoặc 2).

## 4. Kiểm tra
- Mở `https://<subdomain>/dang-nhap`, đăng nhập bằng SĐT + mật khẩu đang dùng trên hocnhac.net.
- Lỗi "Hệ thống đang bận" = app không kết nối được DB: kiểm tra DB_HOST/USER/PASSWORD.
- Trình phát mới (admin): `https://<subdomain>/bai-hoc` → chọn bài. Báo "Không tải được bản nhạc" kèm "không thấy thư mục uploads trên cùng hosting" = đặt MEDIA_ROOT.

Giới hạn gói (Hostinger): mỗi request tối đa 120 giây; tổng 120 tiến trình/luồng cho cả gói (một app Next.js dùng khoảng 10–11).
