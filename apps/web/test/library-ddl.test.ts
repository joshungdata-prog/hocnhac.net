import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ getDb: () => { throw new Error("không dùng DB trong test"); } }));
vi.mock("@/lib/media", () => ({ localMediaRoot: () => null }));

const { isDuplicateIndex, runLibraryDdl } = await import("../lib/library/server");

const dup = () => Object.assign(new Error("Failed query: CREATE INDEX ..."), { cause: Object.assign(new Error("Duplicate key name"), { code: "ER_DUP_KEYNAME", errno: 1061 }) });

describe("tạo bảng thư viện khi khởi động lại", () => {
  it("nhận ra lỗi trùng chỉ mục kể cả khi bị Drizzle bọc", () => {
    expect(isDuplicateIndex(dup())).toBe(true);
    expect(isDuplicateIndex(Object.assign(new Error("x"), { errno: 1061 }))).toBe(true);
    expect(isDuplicateIndex(new Error("Table doesn't exist"))).toBe(false);
  });
  it("chạy lại DDL lần hai không lỗi", async () => {
    const seen = new Set<string>();
    const exec = async (q: string) => {
      if (/^CREATE (UNIQUE |FULLTEXT )?INDEX/i.test(q) && seen.has(q)) throw dup();
      seen.add(q);
    };
    await runLibraryDdl(exec);
    expect(seen.size).toBeGreaterThan(30);
    await expect(runLibraryDdl(exec)).resolves.toBeUndefined();
  });
  it("lỗi khác vẫn được báo", async () => {
    await expect(runLibraryDdl(async () => { throw new Error("Access denied"); })).rejects.toThrow("Access denied");
  });
});
