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

Sau khi đổi biến: restart app.

## 4. Kiểm tra
- Mở `https://<subdomain>/dang-nhap`, đăng nhập bằng SĐT + mật khẩu đang dùng trên hocnhac.net.
- Lỗi "Hệ thống đang bận" = app không kết nối được DB: kiểm tra DB_HOST/USER/PASSWORD.

Giới hạn gói (Hostinger): mỗi request tối đa 120 giây; tổng 120 tiến trình/luồng cho cả gói (một app Next.js dùng khoảng 10–11).
