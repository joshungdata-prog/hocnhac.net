# STATUS

## 04/12/2026
- Mốc: `main` = mã V10.14F đang chạy + hồ sơ bàn giao.
- PR #1: vá bảo mật bản PHP (mật khẩu admin mặc định, đăng ký chưa xác minh, file chẩn đoán).
- Nhánh `feat/nen-tang-nextjs`: monorepo npm workspaces
  - `apps/web`: Next.js 16, đăng nhập bằng tài khoản cũ (bcrypt $2y$ của PHP), phiên cookie ký HS256.
  - `packages/db`: schema MySQL (Drizzle ORM), 17 bảng.
  - `tools/migrate`: CLI dry-run/apply, đối soát, cách ly.
- Quyết định: Hostinger Business Web Hosting (có Node.js), MySQL, dữ liệu tách riêng khỏi Thanh Nam Music.
- Test đã chạy: 14 test migrate, 11 test auth, typecheck, next build, đăng nhập end-to-end trên DB fixture, import thật 2 lần trên MariaDB cục bộ (xem DATA_MAP.md).
- Chưa làm: danh mục/checksum uploads, staging trên Hostinger, music engine, Free Tools.
