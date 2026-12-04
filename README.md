# Học Nhạc V11

Repo tái cấu trúc hocnhac.net sang webapp Next.js (sau mở rộng mobile/desktop).

## Cấu trúc hiện tại
- `apps/web/` — webapp Next.js mới (đang dựng).
- `packages/db/` — schema MySQL dùng chung (Drizzle ORM).
- `tools/migrate/` — công cụ chuyển dữ liệu từ data/*.json sang MySQL (dry-run, đối soát). Xem `docs/MIGRATION.md`, `docs/DATA_MAP.md`.
- `legacy/v10.14f/` — mã nguồn PHP đang chạy trên hocnhac.net (Hostinger), làm mốc tham chiếu. Không có `data/`, `uploads/`, `.htaccess` thật.
- `docs/handover/` — hồ sơ bàn giao V11 (CLAUDE.md, SPEC.md, ADDENDUM.md ưu tiên khi mâu thuẫn, CHECKLIST.md, START.md).
- Video tham chiếu ASA (`references/`) không đưa vào Git vì là tài sản bên thứ ba; xem trong gói bàn giao gốc.

## Quy tắc
- Không commit dữ liệu học viên, mật khẩu, token, file `data/` hay `uploads/`.
- Mọi thay đổi bản PHP đang chạy đi qua PR, chủ dự án duyệt rồi mới upload lên hosting.
- Hỏi trước khi đổi cấu trúc lớn.

## Quyết định đã chốt (04/12/2026)
- Hosting: Hostinger Business Web Hosting.
- CSDL: MySQL (hosting chưa có PostgreSQL); giữ schema dễ chuyển.
- Dữ liệu hocnhac.net tách riêng, không dùng chung với Thanh Nam Music.
