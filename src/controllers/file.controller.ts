import { createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import {
  UnauthorizedError,
  ValidationError,
} from "../errors/app-error";
import { readUploadMetadata } from "../middleware/upload.middleware";
import { FileActor, FileService } from "../services/file.service";
import { paginatedResponse, successResponse } from "../utils/api-response";
import { getClientIp } from "../utils/client-ip";
import { parseFileUpdateBody, parseListFilesQuery } from "../utils/file-input";

function buildAttachmentDisposition(fileName: string): string {
  const asciiFallback = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export class FileController {
  constructor(private readonly fileService: FileService = new FileService()) {}

  private extractActor(req: Request): FileActor {
    if (!req.user) {
      throw new UnauthorizedError("Authentication required");
    }

    return {
      id: req.user.id,
      email: req.user.email,
      role: req.user.role,
      ipAddress: getClientIp(req),
    };
  }

  private extractFileId(req: Request): string {
    const fileId: unknown = req.params.id;

    if (typeof fileId !== "string" || fileId.trim().length === 0) {
      throw new ValidationError("File ID is required");
    }

    return fileId;
  }

  upload: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const actor = this.extractActor(req);
      const metadata = readUploadMetadata(req);
      const file = await this.fileService.uploadFile(req, metadata, actor);

      res
        .status(201)
        .json(successResponse("File uploaded successfully", { file }));
    } catch (error: unknown) {
      next(error);
    }
  };

  list: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = parseListFilesQuery(req.query);
      const result = await this.fileService.listFiles(query);

      res
        .status(200)
        .json(
          paginatedResponse(
            "Files retrieved successfully",
            { files: result.items },
            result.meta,
          ),
        );
    } catch (error: unknown) {
      next(error);
    }
  };

  getById: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const fileId = this.extractFileId(req);
      const file = await this.fileService.getFileById(fileId);

      res
        .status(200)
        .json(successResponse("File retrieved successfully", { file }));
    } catch (error: unknown) {
      next(error);
    }
  };

  download: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const actor = this.extractActor(req);
      const fileId = this.extractFileId(req);
      const { file, absolutePath, sizeBytes } = await this.fileService.prepareDownload(
        fileId,
        actor,
      );

      res.setHeader("Content-Type", file.mimeType);
      res.setHeader("Content-Length", String(sizeBytes));
      res.setHeader("Content-Disposition", buildAttachmentDisposition(file.originalName));

      await pipeline(createReadStream(absolutePath), res);
    } catch (error: unknown) {
      if (res.headersSent) {
        res.destroy();
        return;
      }

      res.removeHeader("Content-Type");
      res.removeHeader("Content-Length");
      res.removeHeader("Content-Disposition");
      next(error);
    }
  };

  update: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const actor = this.extractActor(req);
      const fileId = this.extractFileId(req);
      const input = parseFileUpdateBody(req.body);
      const file = await this.fileService.updateFile(fileId, input, actor);

      res
        .status(200)
        .json(successResponse("File updated successfully", { file }));
    } catch (error: unknown) {
      next(error);
    }
  };

  delete: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const actor = this.extractActor(req);
      const fileId = this.extractFileId(req);
      const file = await this.fileService.deleteFile(fileId, actor);

      res
        .status(200)
        .json(successResponse("File deleted successfully", { file }));
    } catch (error: unknown) {
      next(error);
    }
  };
}
