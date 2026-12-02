import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  // Standalone output bundles everything needed to run with `node server.js`
  // Required by the Dockerfile's multi-stage build.
  output: "standalone",
  allowedDevOrigins: ["*.freebuff.site", "*.agent37.app", "dwehzao78m-3000.agent37.app"],
  devIndicators: false,
};

export default nextConfig;
