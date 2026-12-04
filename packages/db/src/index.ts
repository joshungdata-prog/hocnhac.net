import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

export { schema };
export type Db = ReturnType<typeof createDb>["db"];

/** Tạo kết nối MySQL/MariaDB. Hostinger dùng MariaDB, tương thích MySQL. */
export function createDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("Thiếu DATABASE_URL");
  const pool = mysql.createPool({ uri: url, connectionLimit: 5, charset: "utf8mb4" });
  return { db: drizzle(pool, { schema, mode: "default" }), pool };
}
