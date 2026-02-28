import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Allow server components to import from packages/db
  },
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  images: {
    remotePatterns: [],
  },
};

export default nextConfig;
