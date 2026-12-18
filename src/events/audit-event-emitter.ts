import { EventEmitter } from "node:events";
import type { IAuditEntry } from "../types/models";

export const AUDIT_ENTRY_RECORDED = "audit:entry-recorded";

export type AuditListener = (entry: IAuditEntry) => void;

/**
 * Decouples HTTP handlers and services from audit persistence: producers
 * publish entries, and listeners decide how (and whether) to store them.
 */
export class AuditEventEmitter extends EventEmitter {
  publish(entry: IAuditEntry): void {
    this.emit(AUDIT_ENTRY_RECORDED, entry);
  }

  subscribe(listener: AuditListener): () => void {
    this.on(AUDIT_ENTRY_RECORDED, listener);

    return (): void => {
      this.off(AUDIT_ENTRY_RECORDED, listener);
    };
  }
}

export const auditEmitter = new AuditEventEmitter();
