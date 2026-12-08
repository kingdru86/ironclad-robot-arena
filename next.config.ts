import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.IRONCLAD_SELF_HOSTED === '1' ? { output: 'standalone' as const } : {}),
};

export default nextConfig;
