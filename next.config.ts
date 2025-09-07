// next.config.ts
import type { NextConfig } from "next";
import { config as loadEnv } from "dotenv";

// .env.local を確実に読み込む（なければ .env などへフォールバックしたい場合は別途処理）
loadEnv({ path: ".env.local" });

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    optimizeServerReact: false,
  },
  // ブラウザ拡張機能によるhydrationエラーを軽減
  onDemandEntries: {
    maxInactiveAge: 25 * 1000,
    pagesBufferLength: 2,
  },
  // ESLintエラーでビルドを停止させない
  eslint: {
    ignoreDuringBuilds: true,
  },

  /**
   * ここに書くものは “クライアントに埋め込んで良い値だけ”
   * ＝ NEXT_PUBLIC_ で始まるものだけにする
   */
  env: {
    // 例）クライアントから参照する公開値だけ
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL ?? "",
  },
};

export default nextConfig;