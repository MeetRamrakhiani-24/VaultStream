import { randomUUID } from "node:crypto";
import { appendFile } from "node:fs/promises";
import { join } from "node:path";
import { env } from "../config/env";
import { auditEmitter, AuditEventEmitter } from "../events/audit-event-emitter";
import { AuditAction, AuditMetadata } from "../types/models";

export interface AuditRecord {
  action: AuditAction;
  actorId: string | null;
  targetId: string | null;
  ipAddress: string;
  metadata: AuditMetadata;
}

/** Publishes an audit entry. Returns immediately; persistence happens in the listener. */
export function recordAudit(
  record: AuditRecord,
  emitter: AuditEventEmitter = auditEmitter,
): void {
  emitter.publish({
    id: randomUUID(),
    timestamp: new Date().toISOString(),
    ...record,
  });
}

/**
 * Subscribes an NDJSON writer to audit entries. Writes are serialised so
 * lines never interleave, and failures are logged without crashing the server.
 */
export function attachAuditWriter(
  emitter: AuditEventEmitter = auditEmitter,
  filePath: string = join(env.storageDir, "audit.log"),
): () => void {
  let queue: Promise<void> = Promise.resolve();

  return emitter.subscribe((entry) => {
    const line = `${JSON.stringify(entry)}\n`;

    queue = queue
      .then(() => appendFile(filePath, line, "utf8"))
      .catch((error: unknown) => {
        console.error("Failed to write audit entry", error);
      });
  });
}
