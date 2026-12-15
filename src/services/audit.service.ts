import { appendFile } from "node:fs/promises";
import { join } from "node:path";
import { env } from "../config/env";
import { AuditAction, IAuditEntry, UserRole } from "../types/models";

export interface RecordAuditInput {
  action: AuditAction;
  userId: string;
  userEmail: string;
  userRole: UserRole;
  fileId: string;
  fileName: string;
}

export class AuditService {
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(private readonly filePath: string = join(env.storageDir, "audit.log")) {}

  async log(input: RecordAuditInput): Promise<IAuditEntry> {
    const entry: IAuditEntry = {
      timestamp: new Date().toISOString(),
      action: input.action,
      userId: input.userId,
      userEmail: input.userEmail,
      userRole: input.userRole,
      fileId: input.fileId,
      fileName: input.fileName,
    };

    const appendPromise = this.writeQueue.then(() =>
      appendFile(this.filePath, `${JSON.stringify(entry)}\n`, "utf8"),
    );

    this.writeQueue = appendPromise.then(
      () => undefined,
      () => undefined,
    );

    await appendPromise;
    return entry;
  }
}
