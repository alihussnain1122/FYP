import { createRequire } from "node:module";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(self), notifications=(self)",
          },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

const withBundleAnalyzer =
  process.env.ANALYZE === "true"
    ? createRequire(import.meta.url)("@next/bundle-analyzer")({
        enabled: true,
        openAnalyzer: false,
      })
    : (config: NextConfig) => config;

export default withBundleAnalyzer(nextConfig);
