# DATA_MAP: V10.14F (JSON) → V11 (MySQL)

Schema đích: `packages/db/src/schema.ts`. Chuyển đổi: `tools/migrate/src/transform.ts`.
Nguyên tắc: giữ nguyên ID cũ; mỗi bảng chính có cột `legacy` chứa nguyên bản ghi gốc; bản ghi lỗi/mồ côi vào `migration_quarantine`, không bị bỏ.

| File nguồn (data/) | Bảng đích | Khóa | Ghi chú |
| --- | --- | --- | --- |
| users.json | users | id (usr_…) | `password` → `password_hash` (bcrypt $2y$ giữ nguyên). Bỏ `active_session_token`, `active_session_agent_hash`. Trùng username/SĐT hoặc mật khẩu không phải bcrypt → cách ly |
| teacher_profiles.json | teacher_profiles | user_id | |
| courses.json | courses | id | Thiếu `access_type` → `private` (như PHP). Chủ sở hữu không còn → để trống, ghi chú |
| lessons.json | lessons + course_lessons | id; (course_id, lesson_id) | `course_ids` + `course_id` + `course_orders` → course_lessons.sort_order; toàn bộ cấu hình bài (xml, pdf, beat/vocal, tempo, đệm piano) giữ trong `legacy` |
| enrollments.json | enrollments | id | `user_id` hoặc `student_id` |
| codes.json | access_codes | id | Mã mời chưa dùng (không có user) vẫn giữ |
| teacher_requests.json | access_requests | id | |
| agreements.json | agreements | id | Dữ liệu pháp lý: giữ cả khi tài khoản đã xóa (`user_exists = false`) |
| media_folders.json | media_folders | id | |
| media.json | media | id | `url` → `legacy_url` + `object_key` (bỏ "/" đầu), `storage_provider = legacy-hostinger` |
| favorites.json | favorites | id | |
| progress.json | progress | (user_id, lesson_id, stage) | |
| omr_jobs.json | omr_jobs | id | |
| settings, home, catalog_*, icon_posts, avatar_library, agreement_terms, agreement_updates, audio_offsets, media_scan_state, omr_engine_settings | site_documents | key = tên file | Lưu nguyên JSON + sha256 file nguồn |
| schedules.json | site_documents.schedules | | Chỉ khi có dữ liệu (hiện rỗng) |
| otp_codes.json | (không chuyển) | | Mã tạm, hết hạn sau vài phút |
| otp_settings.json | (không chuyển) | | Có webhook/token SMS: cấu hình lại bằng biến môi trường |

Thời gian: chuỗi ISO có múi giờ (+07:00) được lưu thành DATETIME theo UTC.

## Kết quả chạy thử với bản sao data/ thật (04/12/2026, MariaDB 10.11 cục bộ)

Chỉ số lượng, không có dữ liệu cá nhân.

| File | Nguồn | Chuyển | Cách ly | Khớp |
| --- | --- | --- | --- | --- |
| users.json | 18 | 18 | 0 | OK |
| teacher_profiles.json | 7 | 7 | 0 | OK |
| courses.json | 10 | 10 | 0 | OK |
| lessons.json | 36 | 36 | 0 | OK |
| enrollments.json | 14 | 14 | 0 | OK |
| codes.json | 25 | 25 | 0 | OK |
| teacher_requests.json | 10 | 9 | 1 | OK |
| agreements.json | 25 | 25 | 0 | OK |
| media_folders.json | 13 | 13 | 0 | OK |
| media.json | 210 | 210 | 0 | OK |
| favorites.json | 19 | 19 | 0 | OK |
| progress.json | 72 | 55 | 17 | OK |
| omr_jobs.json | 33 | 33 | 0 | OK |

- 18 bản ghi cách ly đều do trỏ tới tài khoản đã bị xóa (1 yêu cầu, 17 dòng tiến độ). Chủ dự án quyết định (04/12/2026): giữ trong bảng cách ly, không hiển thị, có thể xóa sau.
- 9 chữ ký cam kết thuộc tài khoản đã xóa: vẫn giữ.
- 18/18 hash mật khẩu là bcrypt, đọc được bằng Node; admin không dùng mật khẩu mặc định cũ.
- Cột `legacy` khớp 100% với bản ghi gốc ở lessons (36), courses (10), media (210), agreements (25).
- Chạy apply 2 lần liên tiếp: số dòng không đổi (idempotent).
- catalog_links.json có 4 khóa trỏ tới bài không còn tồn tại: lưu nguyên trong site_documents, chưa xử lý.
- Chưa kiểm tra file thật trong uploads/ (tổng ~253 MB theo media.json): cần danh mục uploads để đối chiếu checksum.
