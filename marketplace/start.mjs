import { cpSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const externalPort = process.env.PORT;
const marketplaceRoot = dirname(fileURLToPath(import.meta.url));
const rootEnvFile = resolve(marketplaceRoot, "..", ".env");
if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

const standaloneRoot = resolve(marketplaceRoot, ".next", "standalone");
cpSync(resolve(marketplaceRoot, ".next", "static"), resolve(standaloneRoot, ".next", "static"), { recursive: true, force: true });
cpSync(resolve(marketplaceRoot, "public"), resolve(standaloneRoot, "public"), { recursive: true, force: true });

process.env.HOSTNAME ||= "0.0.0.0";
process.env.PORT = externalPort || process.env.MARKETPLACE_PORT || "4300";

await import("./.next/standalone/server.js");
