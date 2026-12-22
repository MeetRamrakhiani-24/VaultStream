import { LogExecution } from "../decorators/log-execution";
import { FileRepository } from "../repositories/file.repository";
import { UserRepository } from "../repositories/user.repository";
import { IAuditEntry } from "../types/models";
import { AuditLogService } from "./log.service";

export const RECENT_AUDIT_COUNT = 15;

export interface DashboardMetrics {
  totalUsers: number;
  activeFiles: number;
  archivedFiles: number;
  totalStorageBytes: number;
  recentAuditEntries: IAuditEntry[];
  generatedAt: string;
}

export class DashboardService {
  constructor(
    private readonly userRepository: UserRepository = new UserRepository(),
    private readonly fileRepository: FileRepository = new FileRepository(),
    private readonly auditLogService: AuditLogService = new AuditLogService(),
  ) {}

  @LogExecution
  async getMetrics(): Promise<DashboardMetrics> {
    const [users, files, recentAuditEntries] = await Promise.all([
      this.userRepository.findAll(),
      this.fileRepository.findAll(),
      this.auditLogService.recent(RECENT_AUDIT_COUNT),
    ]);

    const liveFiles = files.filter((file) => file.deletedAt === null);

    return {
      totalUsers: users.length,
      activeFiles: liveFiles.filter((file) => file.status === "ACTIVE").length,
      archivedFiles: liveFiles.filter((file) => file.status === "ARCHIVED").length,
      totalStorageBytes: liveFiles.reduce((sum, file) => sum + file.sizeBytes, 0),
      recentAuditEntries,
      generatedAt: new Date().toISOString(),
    };
  }
}
