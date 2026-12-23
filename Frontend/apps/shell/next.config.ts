import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Reads the language from NEXT_LOCALE through `src/i18n/request.ts`.
const withNextIntl = createNextIntlPlugin();

const frontendWorkspaceRoot = path.resolve(process.cwd(), "../..");
const output =
  process.env.NEXT_STANDALONE === "true" ? "standalone" : undefined;

const nextConfig: NextConfig = {
  // `next build` only compiles: lint and type-check run on their own first (the commit hook, CI, and
  // `pnpm --filter <app> build:checked`), one at a time, so a build on the 13.9 GB dev machine isn't killed for memory.
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
  output,
  // `pnpm build` is `turbo build` across every app, and a production build
  // writes the same `.next` a running `next dev` is serving from — which
  // replaces the dev server's chunks with hashed production ones it never asks
  // for, so every stylesheet and script 404s until dev is restarted. Separate
  // directories make the two incapable of colliding.
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  outputFileTracingRoot: frontendWorkspaceRoot,
  // Every company signs in at its own address, a subdomain of the shell's (B-542); locally `*.localhost`.
  allowedDevOrigins: ["*.localhost"],
  transpilePackages: ["@repo/ds", "@repo/auth", "@repo/api", "@repo/i18n", "@repo/performance-ui"],
  experimental: {
    // Two page-generation workers instead of one per core: each holds its own copy of the app.
    cpus: 2,
    // `next dev` keeps every compiled route in memory (~1.4 GB per app seen on a 14 GB dev machine);
    // past this soft limit Turbopack evicts and recompiles on demand instead of growing.
    turbopackMemoryLimit: 1024 * 1024 * 1024,
    // The shell reverse-proxies module documents to each MFE via `rewrites()`.
    // Next's rewrite proxy defaults to a 30s timeout; when a Next dev server
    // compiles a route on first hit it can exceed that (measured ~33s for a cold
    // `/performance`), and the proxy then aborts with a socket hang up (ECONNRESET)
    // and renders `/_error` — surfacing an intermittent "Internal Server Error"
    // document on the first visit to an un-compiled MFE route. This is a dev-only
    // trigger (production MFEs are prebuilt and answer in ms), so we raise the
    // proxy timeout only in development to let a slow cold compile finish instead
    // of resetting. Production keeps Next's sane 30s default (fail-fast), so a
    // genuinely slow/hung upstream is not masked there.
    proxyTimeout:
      process.env.NODE_ENV === "development" ? 180_000 : undefined,
  },
  async redirects() {
    // Getting Started is retired: the setup guide lives on Home (B-188). Old links land there.
    return ["/getting-started", "/setup", "/core/getting-started"].map((source) => ({
      source,
      destination: "/",
      permanent: false,
    }));
  },
  async rewrites() {
    const coreUrl = process.env.CORE_MFE_URL || "http://localhost:3002";
    const platformUrl =
      process.env.PLATFORM_MFE_URL || "http://localhost:3007";
    const performanceUrl =
      process.env.PERFORMANCE_MFE_URL || "http://localhost:3004";
    // Hosted, Fusion ships without Recruitment, Interview, Learning and Onboarding (B-547): their addresses are
    // the shell's own "not found".
    const otherModules = output
      ? []
      : [
          {
            source: "/interview/:path*",
            destination: "http://localhost:3001/interview/:path*",
          },
          {
            source: "/learning/:path*",
            destination: "http://localhost:3003/learning/:path*",
          },
          {
            source: "/recruitment/:path*",
            destination: "http://localhost:3005/recruitment/:path*",
          },
          {
            source: "/onboarding/:path*",
            destination: "http://localhost:3006/onboarding/:path*",
          },
        ];
    // `/api/*` is intentionally NOT rewritten here. It is served by the explicit
    // proxy route handler (`src/app/api/[...path]/route.ts`), which preserves full
    // successful-proxy parity and attributes an unreachable Gateway as a typed 503
    // instead of the implicit rewrite's bare, unattributed 500. `_next` asset and
    // module rewrites below are unaffected.
    // The landing page's scripts, fonts and screens (`apps/site`, served at `/` signed out by the middleware).
    const siteUrl = process.env.SITE_URL || "http://localhost:3008";
    return { beforeFiles: [
      {
        source: "/site-static/:path*",
        destination: `${siteUrl}/:path*`,
      },
      {
        source: "/platform/_next/:path*",
        destination: `${platformUrl}/platform/_next/:path*`,
      },
      {
        source: "/platform/:path*",
        destination: `${platformUrl}/platform/:path*`,
      },
      {
        source: "/core/:path*",
        destination: `${coreUrl}/core/:path*`,
      },
      {
        source: "/invite/:path*",
        destination: `${coreUrl}/core/invite/:path*`,
      },
      {
        source: "/performance/_next/:path*",
        destination: `${performanceUrl}/performance/_next/:path*`,
      },
      {
        source: "/performance/:path*",
        destination: `${performanceUrl}/performance/:path*`,
      },
      ...otherModules,
    ] };
  },
};

export default withNextIntl(nextConfig);
