import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  // The public landing page (D-153): plain files in `out/`, served from the bare domain; Fusion is at `app.`.
  output: "export",
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
  distDir: dev ? ".next-dev" : ".next",
  images: { unoptimized: true },
  transpilePackages: ["@repo/ds"],
  experimental: { globalNotFound: true },
};

export default nextConfig;
