import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker / VPS deployment (Phase 5).
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      // YouTube facade thumbnails (About + Careers videos, cinema trailers).
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "img.youtube.com" },
    ],
  },
  async headers() {
    return [
      {
        // Baseline hardening for every response. (A full Content-Security-Policy is added at the
        // reverse proxy in Phase 5, where the YouTube / Google Maps embeds can be allow-listed.)
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
    ];
  },
  // The generated Prisma client is only ever imported on the server.
  serverExternalPackages: ["pg", "@node-rs/argon2"],
  // Pin the workspace root so a lockfile in a parent folder is never picked up.
  turbopack: { root: process.cwd() },
};

export default withNextIntl(nextConfig);
