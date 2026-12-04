import { createDb } from "@hocnhac/db";

// Giữ một pool cho cả tiến trình (tránh mở quá nhiều kết nối khi dev hot-reload).
const g = globalThis as unknown as { __hnDb?: ReturnType<typeof createDb> };
export function getDb() {
  g.__hnDb ??= createDb();
  return g.__hnDb.db;
}
