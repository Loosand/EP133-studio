import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  transpilePackages: ["@ep133/ui", "@ep133/core", "@ep133/hardware"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
