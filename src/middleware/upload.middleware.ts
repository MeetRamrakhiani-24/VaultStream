import { randomUUID } from "node:crypto";
import { join, extname } from "node:path";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import multer from "multer";
import { env } from "../config/env";
import {
  PayloadTooLargeError,
  ValidationError,
} from "../errors/app-error";

const allowedMimeTypes = new Set([
  "application/pdf",
  "text/plain",
  "text/csv",
  "text/markdown",
  "application/json",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/zip",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

const uploadsDirectory = join(env.storageDir, "uploads");

const multerInstance = multer({
  storage: multer.diskStorage({
    destination: (
      _req: Request,
      _file: Express.Multer.File,
      callback: (error: Error | null, destination: string) => void,
    ): void => {
      callback(null, uploadsDirectory);
    },
    filename: (
      _req: Request,
      file: Express.Multer.File,
      callback: (error: Error | null, filename: string) => void,
    ): void => {
      const extension = extname(file.originalname).toLowerCase();
      const safeExtension = /^\.[a-z0-9]{1,10}$/.test(extension)
        ? extension
        : "";

      callback(null, `${randomUUID()}${safeExtension}`);
    },
  }),
  fileFilter: (
    _req: Request,
    file: Express.Multer.File,
    callback: multer.FileFilterCallback,
  ): void => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      callback(
        new ValidationError(`Unsupported file type: ${file.mimetype}`),
      );
      return;
    }

    callback(null, true);
  },
  limits: {
    fileSize: env.maxFileSizeBytes,
    files: 1,
  },
});

export function uploadSingleFile(fieldName = "file"): RequestHandler {
  const singleFileMiddleware = multerInstance.single(fieldName);

  return (
    req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    singleFileMiddleware(req, res, (error: unknown): void => {
      if (!error) {
        next();
        return;
      }

      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          next(
            new PayloadTooLargeError(
              `File exceeds maximum allowed size of ${env.maxFileSizeBytes} bytes`,
            ),
          );
          return;
        }

        next(new ValidationError(`Upload error: ${error.message}`));
        return;
      }

      next(error);
    });
  };
}
