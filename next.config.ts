import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Prisma โหลด query engine จาก node_modules — ต้องเก็บ external ไม่แตก bundle
  serverExternalPackages: ["@prisma/client"],
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;
