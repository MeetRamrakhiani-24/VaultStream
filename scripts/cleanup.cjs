#!/usr/bin/env node
"use strict";

/*
 * Cleanup for ARCHIVED files older than 30 days.
 *
 *   node scripts/cleanup.cjs              dry run (default): shows what would happen, changes nothing
 *   node scripts/cleanup.cjs --archive    moves the physical files into storage/archive/
 *   node scripts/cleanup.cjs --delete    deletes the physical files and their records
 *
 * Stop the server before running with --archive or --delete, because the server
 * also writes files.json.
 */

require("dotenv").config({ quiet: true });

const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const ARCHIVE_AFTER_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const storageDir = path.resolve(process.env.STORAGE_DIR || "./storage");
const uploadsDir = path.join(storageDir, "uploads");
const archiveDir = path.join(storageDir, "archive");
const filesPath = path.join(storageDir, "files.json");
const auditPath = path.join(storageDir, "audit.log");

function parseMode(argv) {
  const wantsArchive = argv.includes("--archive");
  const wantsDelete = argv.includes("--delete");

  if (wantsArchive && wantsDelete) {
    throw new Error("Use either --archive or --delete, not both.");
  }

  if (wantsDelete) {
    return "delete";
  }

  if (wantsArchive) {
    return "archive";
  }

  return "dry-run";
}

function isMissing(error) {
  return Boolean(error) && error.code === "ENOENT";
}

async function readRecords() {
  const raw = await fs.readFile(filesPath, "utf8");
  const parsed = JSON.parse(raw);

  if (!Array.isArray(parsed)) {
    throw new Error(`${filesPath} must contain a JSON array.`);
  }

  return parsed;
}

async function writeRecords(records) {
  const temporaryPath = `${filesPath}.${process.pid}.tmp`;
  await fs.writeFile(temporaryPath, `${JSON.stringify(records, null, 2)}\n`, "utf8");
  await fs.rename(temporaryPath, filesPath);
}

async function appendAudit(action, record, mode) {
  const entry = {
    id: randomUUID(),
    timestamp: new Date().toISOString(),
    action,
    actorId: null,
    targetId: record.id,
    ipAddress: "cli",
    metadata: {
      fileName: record.originalName,
      source: "cleanup",
      mode,
    },
  };

  await fs.appendFile(auditPath, `${JSON.stringify(entry)}\n`, "utf8");
}

function isCandidate(record, cutoff) {
  const lastChanged = Date.parse(record.updatedAt || record.createdAt);

  return (
    record.status === "ARCHIVED" &&
    (record.deletedAt === null || record.deletedAt === undefined) &&
    Number.isFinite(lastChanged) &&
    lastChanged < cutoff
  );
}

async function archiveFile(record) {
  await fs.mkdir(archiveDir, { recursive: true });

  try {
    await fs.rename(
      path.join(uploadsDir, record.storedName),
      path.join(archiveDir, record.storedName),
    );
  } catch (error) {
    if (!isMissing(error)) {
      throw error;
    }
  }
}

async function deleteFile(record) {
  try {
    await fs.unlink(path.join(uploadsDir, record.storedName));
  } catch (error) {
    if (!isMissing(error)) {
      throw error;
    }
  }
}

async function main(argv) {
  const mode = parseMode(argv);
  const records = await readRecords();
  const cutoff = Date.now() - ARCHIVE_AFTER_DAYS * DAY_MS;
  const candidates = records.filter((record) => isCandidate(record, cutoff));

  console.log(`Mode: ${mode}`);
  console.log(`Storage: ${storageDir}`);
  console.log(`Found ${candidates.length} ARCHIVED file(s) older than ${ARCHIVE_AFTER_DAYS} days.`);

  if (mode === "dry-run") {
    for (const record of candidates) {
      console.log(`  would process: ${record.originalName} (${record.id})`);
    }

    console.log("Dry run: nothing was changed. Run with --archive or --delete to apply.");
    return;
  }

  let remaining = records;

  for (const record of candidates) {
    if (mode === "archive") {
      await archiveFile(record);
      await appendAudit("FILE_UPDATE", record, mode);
    } else {
      await deleteFile(record);
      remaining = remaining.filter((candidate) => candidate.id !== record.id);
      await appendAudit("FILE_DELETE", record, mode);
    }

    console.log(`  ${mode === "archive" ? "archived" : "deleted"}: ${record.originalName} (${record.id})`);
  }

  if (mode === "delete" && candidates.length > 0) {
    await writeRecords(remaining);
  }

  console.log(`Done. ${candidates.length} file(s) processed.`);
}

module.exports = { parseMode, isCandidate, main, ARCHIVE_AFTER_DAYS };

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error("Cleanup failed:", error.message);
    process.exitCode = 1;
  });
}
