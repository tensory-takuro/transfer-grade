import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    optimizeServerReact: false,
  },
  // ブラウザ拡張機能によるhydrationエラーを軽減
  onDemandEntries: {
    // page will be kept in memory for 25 seconds
    maxInactiveAge: 25 * 1000,
    // number of pages that should be kept simultaneously without being disposed
    pagesBufferLength: 2,
  },
};

export default nextConfig;
