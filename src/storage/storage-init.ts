import { access, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { env } from "../config/env";

function hasErrorCode(error: unknown, code: string): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    error.code === code
  );
}

async function ensureFile(filePath: string, initialContent: string): Promise<void> {
  try {
    await access(filePath);
    return;
  } catch (error: unknown) {
    if (!hasErrorCode(error, "ENOENT")) {
      throw error;
    }
  }

  try {
    await writeFile(filePath, initialContent, {
      encoding: "utf8",
      flag: "wx",
    });
  } catch (error: unknown) {
    if (!hasErrorCode(error, "EEXIST")) {
      throw error;
    }
  }
}

export async function initializeStorage(): Promise<void> {
  const uploadsDir = join(env.storageDir, "uploads");

  await mkdir(env.storageDir, { recursive: true });
  await mkdir(uploadsDir, { recursive: true });

  await Promise.all([
    ensureFile(join(env.storageDir, "users.json"), "[]\n"),
    ensureFile(join(env.storageDir, "files.json"), "[]\n"),
    ensureFile(join(env.storageDir, "audit.log"), ""),
  ]);
}