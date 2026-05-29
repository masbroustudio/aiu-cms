import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@aiu/db", "@aiu/ai", "@aiu/billing", "@aiu/ui"],
};

export default nextConfig;
