import { createRequire } from "node:module";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
};

const withBundleAnalyzer =
  process.env.ANALYZE === "true"
    ? createRequire(import.meta.url)("@next/bundle-analyzer")({
        enabled: true,
        openAnalyzer: false,
      })
    : (config: NextConfig) => config;

export default withBundleAnalyzer(nextConfig);
