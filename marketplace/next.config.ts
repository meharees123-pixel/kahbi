import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

const rootEnvFile = path.resolve(process.cwd(), "..", ".env");
if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

const nextConfig: NextConfig = {
  output: "standalone",
  basePath: "/marketplace",
  poweredByHeader: false,
  turbopack: { root: process.cwd() },
};

export default nextConfig;
