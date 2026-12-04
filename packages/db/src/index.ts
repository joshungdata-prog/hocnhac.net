import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as baseSchema from "./schema";
import * as libSchema from "./library-schema";

const schema = { ...baseSchema, ...libSchema };

export { schema };
export type Db = ReturnType<typeof createDb>["db"];

/**
 * Tạo kết nối MySQL/MariaDB (Hostinger dùng MariaDB, tương thích MySQL).
 * Dùng DATABASE_URL, hoặc các biến tách rời DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME
 * (tiện khi mật khẩu có ký tự đặc biệt, không cần mã hóa URL).
 */
export function createDb(url = process.env.DATABASE_URL) {
  const e = process.env;
  const base = { connectionLimit: 5, charset: "utf8mb4" } as const;
  let pool: mysql.Pool;
  // Bỏ qua DATABASE_URL không phải dạng mysql://… (ví dụ hosting tự điền "localhost").
  if (url && /^mysql:\/\//i.test(url)) pool = mysql.createPool({ uri: url, ...base });
  else if (e.DB_USER && e.DB_NAME) {
    pool = mysql.createPool({ host: e.DB_HOST || "localhost", port: Number(e.DB_PORT || 3306), user: e.DB_USER, password: e.DB_PASSWORD ?? "", database: e.DB_NAME, ...base });
  } else throw new Error("Thiếu cấu hình CSDL: đặt DATABASE_URL hoặc DB_HOST/DB_USER/DB_PASSWORD/DB_NAME");
  return { db: drizzle(pool, { schema, mode: "default" }), pool };
}
export * as librarySchema from "./library-schema";
export { LIBRARY_DDL } from "./library-ddl";
