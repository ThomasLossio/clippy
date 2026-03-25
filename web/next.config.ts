import type { NextConfig } from "next";

const apiBaseUrl = (process.env.API_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/knowledge-base/:path*",
        destination: `${apiBaseUrl}/knowledge-base/:path*`,
      },
    ];
  },
};

export default nextConfig;
