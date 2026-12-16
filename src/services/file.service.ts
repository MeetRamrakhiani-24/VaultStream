import { constants } from "node:fs";
import { access, unlink } from "node:fs/promises";
import { join } from "node:path";
import { env } from "../config/env";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../errors/app-error";
import { FileRepository } from "../repositories/file.repository";
import { AuditService } from "./audit.service";
import { AuditAction, IFile, UserRole } from "../types/models";

export interface FileActor {
  id: string;
  email: string;
  role: UserRole;
}

export interface DownloadableFile {
  file: IFile;
  absolutePath: string;
}

function hasErrorCode(error: unknown, code: string): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    error.code === code
  );
}

export class FileService {
  constructor(
    private readonly fileRepository: FileRepository = new FileRepository(),
    private readonly auditService: AuditService = new AuditService(),
    private readonly uploadsDir: string = join(env.storageDir, "uploads"),
  ) {}

  async uploadFile(
    uploadedFile: Express.Multer.File | undefined,
    actor: FileActor,
  ): Promise<IFile> {
    if (!uploadedFile) {
      throw new ValidationError("File is required");
    }

    try {
      const createdFile = await this.fileRepository.create({
        originalName: uploadedFile.originalname,
        storedName: uploadedFile.filename,
        mimeType: uploadedFile.mimetype,
        sizeBytes: uploadedFile.size,
        uploadedBy: actor.id,
      });

      await this.auditService.log({
        action: AuditAction.UPLOAD,
        userId: actor.id,
        userEmail: actor.email,
        userRole: actor.role,
        fileId: createdFile.id,
        fileName: createdFile.originalName,
      });

      return createdFile;
    } catch (error: unknown) {
      try {
        await unlink(join(this.uploadsDir, uploadedFile.filename));
      } catch {
        // Preserve the original metadata or audit failure.
      }

      throw error;
    }
  }

  async listFiles(): Promise<IFile[]> {
    return this.fileRepository.findAll();
  }

  async getFileById(fileId: string): Promise<IFile> {
    const file = await this.fileRepository.findById(fileId);

    if (!file) {
      throw new NotFoundError("File not found");
    }

    return file;
  }

  async prepareDownload(
    fileId: string,
    actor: FileActor,
  ): Promise<DownloadableFile> {
    const file = await this.getFileById(fileId);
    const absolutePath = join(this.uploadsDir, file.storedName);

    try {
      await access(absolutePath, constants.R_OK);
    } catch {
      throw new NotFoundError("File binary not found on disk");
    }

    await this.auditService.log({
      action: AuditAction.DOWNLOAD,
      userId: actor.id,
      userEmail: actor.email,
      userRole: actor.role,
      fileId: file.id,
      fileName: file.originalName,
    });

    return { file, absolutePath };
  }

  async deleteFile(fileId: string, actor: FileActor): Promise<IFile> {
    const file = await this.getFileById(fileId);

    if (
      actor.role !== UserRole.ADMIN &&
      !(actor.role === UserRole.EDITOR && file.uploadedBy === actor.id)
    ) {
      throw new ForbiddenError(
        "You do not have permission to delete this file",
      );
    }

    const deletedFile = await this.fileRepository.deleteById(fileId);

    if (!deletedFile) {
      throw new NotFoundError("File not found");
    }

    try {
      await unlink(join(this.uploadsDir, file.storedName));
    } catch (error: unknown) {
      if (!hasErrorCode(error, "ENOENT")) {
        throw error;
      }
    }

    await this.auditService.log({
      action: AuditAction.DELETE,
      userId: actor.id,
      userEmail: actor.email,
      userRole: actor.role,
      fileId: file.id,
      fileName: file.originalName,
    });

    return file;
  }
}
