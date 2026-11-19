import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  // The public landing page (D-153): plain files in `out/`, served from the bare domain by a static host.
  output: "export",
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
  distDir: dev ? ".next-dev" : ".next",
  // Locally the shell serves this app at `localhost:3000/` signed out and proxies `/site-static/*` here, prefix
  // removed, so the page's scripts don't collide with the shell's own `/_next`.
  assetPrefix: dev ? "/site-static" : undefined,
  env: { NEXT_PUBLIC_ASSET_PREFIX: dev ? "/site-static" : "" },
  images: { unoptimized: true },
  transpilePackages: ["@repo/ds"],
  experimental: { globalNotFound: true },
};

export default nextConfig;
