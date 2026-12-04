import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@hocnhac/db"],
  poweredByHeader: false,
};

export default nextConfig;
