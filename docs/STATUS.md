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

## 04/12/2026 (tiếp): staging chạy, giai đoạn 2 bắt đầu
- Staging Hostinger chạy, admin đăng nhập bằng mật khẩu cũ. Giai đoạn 0 và 1 xong.
- `packages/music-engine`: đọc MusicXML/MXL, trải thứ tự lặp như V10.14F, bản đồ tempo, đồng hồ phát theo AudioContext,
  piano Salamander, metronome, beat/vocal, bản đồ tọa độ nốt, vạch con trỏ và viên bi. 33 test.
- `/bai-hoc` và `/bai-hoc/[id]`: trình phát mới. Quyền vào bài chép đúng lesson-access.php (`apps/web/lib/lesson-access.ts`):
  so trên dữ liệu thật, 648/648 cặp tài khoản × bài giống bản PHP. Vai trò và trạng thái khóa đọc lại từ DB mỗi lần.
- Học liệu phát qua `/api/bai-hoc/[id]/media/[kind]` sau khi kiểm tra quyền (MEDIA_BASE_URL hoặc MEDIA_ROOT).
- Ghi nhận: uploads/ của web PHP đang truy cập công khai nếu biết đường dẫn (chỉ chặn file script), kể cả bài trả phí.
