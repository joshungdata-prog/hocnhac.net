# Chạy chuyển dữ liệu

Dữ liệu thật chỉ xử lý trên máy/staging được chủ dự án cho phép. Không commit `data/`, `uploads/`, `.env*` hay thư mục báo cáo.

```bash
npm ci
cp .env.example .env.local          # điền DB_* (hoặc DATABASE_URL=mysql://…), SESSION_SECRET
export $(grep -v '^#' .env.local | xargs)
npm run db:push                     # tạo/cập nhật bảng theo packages/db/src/schema.ts
npm run migrate:dry -- --data /đường/dẫn/data --report ./migration-reports
npm run migrate:apply -- --data /đường/dẫn/data --report ./migration-reports
```

- `migrate:dry` không ghi CSDL, in bảng đối soát và ghi báo cáo JSON (chỉ ID, số lượng, lý do).
- `migrate:apply` từ chối chạy nếu đối soát chưa khớp 100%; ghi trong một transaction; chạy lại không nhân đôi.
- Bản ghi cách ly nằm ở bảng `migration_quarantine` (có dữ liệu gốc, mật khẩu đã ẩn).

## Chạy web (thử nghiệm)

```bash
npm run dev     # http://localhost:3000, đăng nhập tại /dang-nhap bằng SĐT + mật khẩu cũ
npm test        # unit test (cần php trong PATH để test hash $2y$ thật)
```
