import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";
import path from "node:path";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const nextConfig: NextConfig = {
  transpilePackages: ["@hocnhac/db", "@hocnhac/music-engine"],
  poweredByHeader: false,
  // Bản "standalone": tự chứa server.js + node_modules cần thiết, chạy được bằng `node server.js` trên Hostinger.
  output: "standalone",
  outputFileTracingRoot: repoRoot,
};

export default nextConfig;
