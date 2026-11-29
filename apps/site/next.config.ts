import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

const hasSyncedStudio = fs.existsSync(path.join(process.cwd(), "public/studio/index.html"));

const nextConfig: NextConfig = {
  agentRules: false,
  transpilePackages: ["@ep133/ui", "@ep133/core", "@ep133/hardware"],
  images: {
    unoptimized: true,
  },
  async rewrites() {
    if (!hasSyncedStudio) return { beforeFiles: [], afterFiles: [], fallback: [] };
    return {
      beforeFiles: [{ source: "/studio", destination: "/studio/index.html" }],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
