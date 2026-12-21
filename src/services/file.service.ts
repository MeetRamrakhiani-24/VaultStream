import type { Stats } from "node:fs";
import { createWriteStream } from "node:fs";
import { unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { extname, join } from "node:path";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { env } from "../config/env";
import {
  ForbiddenError,
  isAppError,
  NotFoundError,
  ValidationError,
} from "../errors/app-error";
import { FileRepository } from "../repositories/file.repository";
import type { PaginationMeta } from "../utils/api-response";
import { getFileStats } from "../utils/callback-fs";
import {
  FileUpdateInput,
  ListFilesQuery,
  SortField,
  UploadMetadata,
} from "../utils/file-input";
import { UploadInspector } from "../utils/upload-inspector";
import { recordAudit } from "./audit.service";
import {
  AuditAction,
  AuditMetadata,
  FileStatus,
  IFile,
  UserRole,
} from "../types/models";
import { LogExecution } from "../decorators/log-execution";

export interface FileActor {
  id: string;
  email: string;
  role: UserRole;
  ipAddress: string;
}

export interface DownloadableFile {
  file: IFile;
  absolutePath: string;
  sizeBytes: number;
}

export interface PaginatedFiles {
  items: IFile[];
  meta: PaginationMeta;
}

const SAFE_EXTENSION = /^\.[a-z0-9]{1,10}$/;

const SORT_COMPARATORS: Record<SortField, (left: IFile, right: IFile) => number> = {
  createdAt: (left, right) => left.createdAt.localeCompare(right.createdAt),
  updatedAt: (left, right) => left.updatedAt.localeCompare(right.updatedAt),
  originalName: (left, right) => left.originalName.localeCompare(right.originalName),
  sizeBytes: (left, right) => left.sizeBytes - right.sizeBytes,
};

function hasErrorCode(error: unknown, code: string): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    error.code === code
  );
}

function safeExtension(originalName: string): string {
  const extension = extname(originalName).toLowerCase();
  return SAFE_EXTENSION.test(extension) ? extension : "";
}

function actorMetadata(actor: FileActor, fileName: string): AuditMetadata {
  return {
    fileName,
    actorEmail: actor.email,
    actorRole: actor.role,
  };
}

function toUploadError(error: unknown): unknown {
  if (isAppError(error)) {
    return error;
  }

  if (
    hasErrorCode(error, "ERR_STREAM_PREMATURE_CLOSE") ||
    hasErrorCode(error, "ECONNRESET")
  ) {
    return new ValidationError("Upload was interrupted before completion");
  }

  return error;
}

async function removeFileIfExists(filePath: string): Promise<void> {
  try {
    await unlink(filePath);
  } catch (error: unknown) {
    if (!hasErrorCode(error, "ENOENT")) {
      console.error("Failed to remove file", filePath, error);
    }
  }
}

export class FileService {
  constructor(
    private readonly fileRepository: FileRepository = new FileRepository(),
    private readonly uploadsDir: string = join(env.storageDir, "uploads"),
  ) {}

  @LogExecution
  async uploadFile(
    source: Readable,
    metadata: UploadMetadata,
    actor: FileActor,
  ): Promise<IFile> {
    const storedName = `${randomUUID()}${safeExtension(metadata.originalName)}`;
    const absolutePath = join(this.uploadsDir, storedName);

    try {
      await pipeline(
        source,
        new UploadInspector(env.maxFileSizeBytes),
        createWriteStream(absolutePath, { flags: "wx" }),
      );
    } catch (error: unknown) {
      await removeFileIfExists(absolutePath);
      throw toUploadError(error);
    }

    try {
      const stats = await getFileStats(absolutePath);
      const file = await this.fileRepository.create({
        originalName: metadata.originalName,
        storedName,
        mimeType: metadata.mimeType,
        sizeBytes: stats.size,
        tags: metadata.tags,
        uploadedBy: actor.id,
      });

      recordAudit({
        action: AuditAction.FILE_UPLOAD,
        actorId: actor.id,
        targetId: file.id,
        ipAddress: actor.ipAddress,
        metadata: actorMetadata(actor, file.originalName),
      });

      return file;
    } catch (error: unknown) {
      await removeFileIfExists(absolutePath);
      throw error;
    }
  }

  @LogExecution
  async listFiles(query: ListFilesQuery): Promise<PaginatedFiles> {
    const all = await this.fileRepository.findAll();
    const search = query.search?.toLowerCase();

    const filtered = all.filter((file) => {
      if (file.deletedAt !== null) {
        return false;
      }

      if (search !== undefined && !file.originalName.toLowerCase().includes(search)) {
        return false;
      }

      if (query.tag !== undefined && !file.tags.includes(query.tag)) {
        return false;
      }

      if (query.status !== undefined && file.status !== query.status) {
        return false;
      }

      return true;
    });

    const direction = query.order === "asc" ? 1 : -1;
    const compare = SORT_COMPARATORS[query.sortBy];
    const sorted = [...filtered].sort((left, right) => compare(left, right) * direction);

    const total = sorted.length;
    const start = (query.page - 1) * query.limit;

    return {
      items: sorted.slice(start, start + query.limit),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getFileById(fileId: string): Promise<IFile> {
    const file = await this.fileRepository.findById(fileId);

    if (!file || file.deletedAt !== null) {
      throw new NotFoundError("File not found");
    }

    return file;
  }

  async prepareDownload(fileId: string, actor: FileActor): Promise<DownloadableFile> {
    const file = await this.getFileById(fileId);
    const absolutePath = join(this.uploadsDir, file.storedName);

    let stats: Stats;

    try {
      stats = await getFileStats(absolutePath);
    } catch {
      throw new NotFoundError("File binary not found on disk");
    }

    if (!stats.isFile()) {
      throw new NotFoundError("File binary not found on disk");
    }

    recordAudit({
      action: AuditAction.FILE_DOWNLOAD,
      actorId: actor.id,
      targetId: file.id,
      ipAddress: actor.ipAddress,
      metadata: actorMetadata(actor, file.originalName),
    });

    return { file, absolutePath, sizeBytes: stats.size };
  }

  async updateFile(
    fileId: string,
    input: FileUpdateInput,
    actor: FileActor,
  ): Promise<IFile> {
    const file = await this.getFileById(fileId);

    if (
      actor.role !== UserRole.ADMIN &&
      !(actor.role === UserRole.EDITOR && file.uploadedBy === actor.id)
    ) {
      throw new ForbiddenError("You do not have permission to modify this file");
    }

    const changes: { originalName?: string; status?: FileStatus; tags?: string[] } = {};

    if (input.originalName !== undefined) {
      changes.originalName = input.originalName;
    }

    if (input.status !== undefined) {
      changes.status = input.status;
    }

    if (input.tags !== undefined) {
      changes.tags = input.tags;
    }

    const updatedAt = new Date().toISOString();
    const updated = await this.fileRepository.updateById(fileId, (current) => ({
      ...current,
      ...changes,
      updatedAt,
    }));

    if (!updated) {
      throw new NotFoundError("File not found");
    }

    recordAudit({
      action: AuditAction.FILE_UPDATE,
      actorId: actor.id,
      targetId: file.id,
      ipAddress: actor.ipAddress,
      metadata: {
        ...actorMetadata(actor, updated.originalName),
        changedFields: Object.keys(changes).join(","),
      },
    });

    return updated;
  }

  @LogExecution
  async deleteFile(fileId: string, actor: FileActor): Promise<IFile> {
    const file = await this.getFileById(fileId);

    if (
      actor.role !== UserRole.ADMIN &&
      !(actor.role === UserRole.EDITOR && file.uploadedBy === actor.id)
    ) {
      throw new ForbiddenError("You do not have permission to delete this file");
    }

    const deletedAt = new Date().toISOString();
    const deleted = await this.fileRepository.updateById(fileId, (current) => ({
      ...current,
      deletedAt,
      updatedAt: deletedAt,
    }));

    if (!deleted) {
      throw new NotFoundError("File not found");
    }

    recordAudit({
      action: AuditAction.FILE_DELETE,
      actorId: actor.id,
      targetId: file.id,
      ipAddress: actor.ipAddress,
      metadata: {
        ...actorMetadata(actor, file.originalName),
        softDelete: true,
      },
    });

    return deleted;
  }
}
