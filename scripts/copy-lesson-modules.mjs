// Chép module cũ của V10.14F (đã nằm trong repo ở legacy/) vào apps/web/public/lesson-modules để web mới nhúng nguyên.
// Chạy tự động trước `next build` và `next dev`. Không commit bản chép (đã có trong .gitignore).
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "legacy/v10.14f/lesson-modules");
const dest = path.join(root, "apps/web/public/lesson-modules");
/** Module đã chuyển sang web mới. Thêm dần khi kiểm xong từng module. */
const MODULES = ["solfege"];

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
const manifest = {};
for (const id of MODULES) {
  const dir = path.join(src, id);
  const meta = JSON.parse(readFileSync(path.join(dir, "module.json"), "utf8"));
  const entry = meta.entry || "index.js";
  if (meta.id !== id || !/^[A-Za-z0-9_-]+\.js$/.test(entry) || !existsSync(path.join(dir, entry))) throw new Error(`Module ${id} không hợp lệ`);
  // Không chép trang quản trị/thư viện media cũ của module (web mới có thư viện riêng).
  cpSync(dir, path.join(dest, id), { recursive: true, filter: (f) => !/[\\/](admin|admin-media)\.js$/.test(f) });
  const hash = createHash("sha256").update(readFileSync(path.join(dir, entry))).digest("hex").slice(0, 16);
  manifest[id] = { entry, version: String(meta.version ?? ""), hash };
}
writeFileSync(path.join(dest, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`Đã chép module cũ: ${MODULES.join(", ")}`);
