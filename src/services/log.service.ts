import { createReadStream } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { env } from "../config/env";
import { LogExecution } from "../decorators/log-execution";
import { AuditAction, IAuditEntry } from "../types/models";

export interface AuditLogQuery {
  action?: AuditAction;
  actorId?: string;
  page: number;
  limit: number;
}

export interface AuditLogPage {
  items: IAuditEntry[];
  total: number;
}

const AUDIT_ACTIONS: ReadonlySet<string> = new Set(Object.values(AuditAction));

export function isAuditEntry(value: unknown): value is IAuditEntry {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.id === "string" &&
    typeof candidate.action === "string" &&
    AUDIT_ACTIONS.has(candidate.action) &&
    typeof candidate.timestamp === "string" &&
    typeof candidate.ipAddress === "string" &&
    (candidate.actorId === null || typeof candidate.actorId === "string") &&
    (candidate.targetId === null || typeof candidate.targetId === "string") &&
    typeof candidate.metadata === "object" &&
    candidate.metadata !== null
  );
}

function hasErrorCode(error: unknown, code: string): boolean {
  return error instanceof Error && "code" in error && error.code === code;
}

function matches(entry: IAuditEntry, query: AuditLogQuery): boolean {
  return (
    (query.action === undefined || entry.action === query.action) &&
    (query.actorId === undefined || entry.actorId === query.actorId)
  );
}

/** Reads storage/audit.log one line at a time. Bad lines are skipped. */
async function scanAuditLog(onEntry: (entry: IAuditEntry) => void): Promise<void> {
  const logPath = join(env.storageDir, "audit.log");

  try {
    const lines = createInterface({
      input: createReadStream(logPath, { encoding: "utf8" }),
      crlfDelay: Infinity,
    });

    for await (const line of lines) {
      const trimmed = line.trim();

      if (trimmed.length === 0) {
        continue;
      }

      let parsed: unknown;

      try {
        parsed = JSON.parse(trimmed) as unknown;
      } catch {
        continue;
      }

      if (isAuditEntry(parsed)) {
        onEntry(parsed);
      }
    }
  } catch (error: unknown) {
    if (!hasErrorCode(error, "ENOENT")) {
      throw error;
    }
  }
}

export class AuditLogService {
  /**
   * Returns one page of matching entries, newest first.
   * Two streaming passes: the first counts matches, the second keeps only the requested page.
   * Memory use stays bounded by the page size, not by the size of the log.
   */
  @LogExecution
  async query(query: AuditLogQuery): Promise<AuditLogPage> {
    let total = 0;

    await scanAuditLog((entry) => {
      if (matches(entry, query)) {
        total += 1;
      }
    });

    const skip = (query.page - 1) * query.limit;
    const items: IAuditEntry[] = [];
    let index = 0;

    await scanAuditLog((entry) => {
      if (!matches(entry, query)) {
        return;
      }

      const fromNewest = total - 1 - index;
      index += 1;

      if (fromNewest >= skip && fromNewest < skip + query.limit) {
        items.push(entry);
      }
    });

    return { items, total };
  }

  async recent(count: number): Promise<IAuditEntry[]> {
    const page = await this.query({ page: 1, limit: count });
    return page.items;
  }
}
