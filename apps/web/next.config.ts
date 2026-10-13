import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// One .env at the repo root is shared by every app and package. Next has already
// loaded apps/web's env files by now and caches the result, so force a reload.
loadEnvConfig(
  path.resolve(__dirname, "../.."),
  process.env.NODE_ENV !== "production",
  console,
  true,
);

const apiUrl = process.env.API_URL ?? "http://localhost:4000";
const imagesUrl = new URL(process.env.S3_PUBLIC_URL ?? "http://localhost:9000/medistore-public");

function isLocalHost(hostname: string) {
  return /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$)/.test(hostname);
}

const nextConfig: NextConfig = {
  transpilePackages: ["@medistore/api-client", "@medistore/ui"],
  images: {
    remotePatterns: [new URL(`${imagesUrl.href.replace(/\/+$/, "")}/**`)],
    // The optimizer refuses private hosts (SSRF protection). When storage is local
    // (RustFS in dev), serve images directly instead of relaxing that check.
    unoptimized: isLocalHost(imagesUrl.hostname),
  },
  // Same-origin API: the browser only ever talks to the web origin, so auth
  // cookies stay first-party (SameSite=Lax) and no CORS setup is needed.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;
