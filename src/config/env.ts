import "dotenv/config";
import { resolve } from "node:path";
 
type NodeEnv = "development" | "test" | "production";
 
function parsePort(value: string | undefined): number {
  const port = Number(value ?? "3000");
 
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }
 
  return port;
}
 
function parseNodeEnv(value: string | undefined): NodeEnv {
  const nodeEnv = value ?? "development";
 
  if (
    nodeEnv !== "development" &&
    nodeEnv !== "test" &&
    nodeEnv !== "production"
  ) {
    throw new Error("NODE_ENV must be development, test, or production");
  }
 
  return nodeEnv;
}
 
function parseMaxFileSizeBytes(value: string | undefined): number {
  const maxFileSizeMb = Number(value ?? "50");
 
  if (!Number.isFinite(maxFileSizeMb) || maxFileSizeMb <= 0) {
    throw new Error("MAX_FILE_SIZE_MB must be a positive number");
  }
 
  const maxFileSizeBytes = Math.floor(maxFileSizeMb * 1024 * 1024);
 
  if (!Number.isSafeInteger(maxFileSizeBytes) || maxFileSizeBytes < 1) {
    throw new Error("MAX_FILE_SIZE_MB is outside the supported range");
  }
 
  return maxFileSizeBytes;
}
 
const jwtSecret = process.env.JWT_SECRET?.trim();
 
if (!jwtSecret) {
  throw new Error("JWT_SECRET must be set to a non-empty value");
}
 
const jwtExpiresIn = process.env.JWT_EXPIRES_IN?.trim() || "1h";

export const env = {
  port: parsePort(process.env.PORT),
  nodeEnv: parseNodeEnv(process.env.NODE_ENV),
  jwtSecret,
  jwtExpiresIn,
  storageDir: resolve(process.env.STORAGE_DIR ?? "./storage"),
  maxFileSizeBytes: parseMaxFileSizeBytes(process.env.MAX_FILE_SIZE_MB),
} as const;