import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots.js";

const lowMemoryBuild = process.env.NEXT_LOW_MEMORY_BUILD === "true";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Google requires canonicals in the HTML head. Keep Next's default bot list
  // and emit blocking metadata for Googlebot on dynamic catalogue URLs as well.
  htmlLimitedBots: new RegExp(
    `${HTML_LIMITED_BOT_UA_RE.source}|\\bGooglebot\\b`,
    HTML_LIMITED_BOT_UA_RE.flags
  ),
  serverExternalPackages: ["@react-pdf/renderer"],
  ...(process.env.NEXT_STANDALONE === "true" ? { output: "standalone" } : {}),
  // Private synthetic previews are installed separately on local/preview runtimes.
  outputFileTracingExcludes:{"/**":["./artifacts/royal-sample-previews/**/*"]},
  outputFileTracingIncludes:Object.fromEntries([
    "/api/report-requests","/api/report-requests/*/retry","/api/admin/report-requests/**","/api/cron/report-delivery","/api/digital-packages/**","/reports/*/sample","/reports/*/sample/*"
  ].map(route=>[route,["./assets/report-fonts/*.woff","./vendor/harfbuzzjs-1.6.4/package.json","./vendor/harfbuzzjs-1.6.4/dist/index.mjs","./vendor/harfbuzzjs-1.6.4/dist/harfbuzz.js","./vendor/harfbuzzjs-1.6.4/dist/harfbuzz.wasm","./vendor/harfbuzzjs-1.6.4/LICENSE","./public/report-design/royal/*.pdf","./public/fonts/*.ttf","./node_modules/@fontsource/noto-sans/files/noto-sans-latin-{400,700}-normal.woff","./node_modules/@fontsource/noto-serif/files/noto-serif-latin-700-normal.woff","./node_modules/@fontsource/noto-serif-devanagari/files/noto-serif-devanagari-devanagari-700-normal.woff"]])),
  ...(lowMemoryBuild ? {
    webpack(config) {
      config.cache = false;
      return config;
    }
  } : {}),
  experimental: {
    ...(lowMemoryBuild ? { webpackMemoryOptimizations: true, webpackBuildWorker: true } : {}),
    serverActions: {
      bodySizeLimit: "2mb"
    }
  },
  images: {
    qualities: [72, 75, 76, 85],
    localPatterns: [{ pathname: "/**" }],
    minimumCacheTTL: 60,
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "cdn.pixabay.com" },
      { protocol: "https", hostname: "thumb.wikimedia.org" },
      { protocol: "https", hostname: "upload.wikimedia.org" }
    ]
  },
  async rewrites() {
    return { beforeFiles: [{
      source: "/",
      has: [{ type: "header", key: "x-naksharix-public-site", value: ".+" }],
      destination: "/api/partner-site"
    }], afterFiles: [], fallback: [] };
  },
  async redirects() {
    return [
      // Search Console: use actual HTTP 308, not streamed Next.js HTML meta refresh.
      { source: "/hi/daily-horoscope", destination: "/hi/aaj-ka-rashifal", permanent: true },
      // Legacy catalogue aliases must resolve to the one priced report, not duplicate pages.
      { source: "/reports/kundli-pro", destination: "/reports/premium-kundli", permanent: true },
      { source: "/reports/marriage-report", destination: "/reports/couple-kundli", permanent: true },
      { source: "/reports/finance-report", destination: "/reports/wealth-report", permanent: true },
      { source: "/reports/health-report", destination: "/reports/premium-kundli", permanent: true },
      { source: "/reports/yearly-ai", destination: "/reports/yearly-horoscope-report", permanent: true },
      { source: "/reports/numerology-report", destination: "/reports/numerology-lo-shu-report", permanent: true },
      { source: "/yearly-horoscope-2026", destination: "/yearly-horoscope", permanent: true },
      { source: "/astrology/astrology", destination: "/astrology", permanent: true },
      { source: "/astrology/horoscope", destination: "/horoscope", permanent: true },
      { source: "/astrology/kundli", destination: "/kundli", permanent: true },
      { source: "/astrology/numerology", destination: "/numerology", permanent: true },
      { source: "/astrology/tarot-reading", destination: "/tarot", permanent: true },
      { source: "/astrology/panchang", destination: "/panchang", permanent: true },
      { source: "/auth/login", destination: "/login", permanent: true },
      { source: "/auth/signup", destination: "/signup", permanent: true },
      { source: "/terms", destination: "/terms-and-conditions", permanent: true },
      { source: "/privacy", destination: "/privacy-policy", permanent: true },
      { source: "/match-making", destination: "/matchmaking", permanent: true },
      { source: "/talk-to-kundli", destination: "/ai-astrologer", permanent: true },
      { source: "/chatbot", destination: "/ai-astrologer", permanent: true }
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(self), payment=(self)" }
        ]
      }
    ];
  }
};

export default nextConfig;
