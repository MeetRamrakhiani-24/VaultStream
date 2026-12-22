import type { Request } from "express";
import { env } from "../config/env";
import { PayloadTooLargeError, ValidationError } from "../errors/app-error";
import { parseFileName, parseTagsHeader, UploadMetadata } from "../utils/file-input";

const DEFAULT_MIME_TYPE = "application/octet-stream";

export function readUploadMetadata(req: Request): UploadMetadata {
  const mimeType =
    req.get("content-type")?.split(";")[0]?.trim().toLowerCase() || DEFAULT_MIME_TYPE;

  if (mimeType === "multipart/form-data") {
    throw new ValidationError("Send the raw file as the request body, not as multipart form data");
  }

  const contentLength = req.get("content-length");

  if (contentLength !== undefined) {
    const declared = Number(contentLength);

    if (!Number.isSafeInteger(declared) || declared < 0) {
      throw new ValidationError("Content-Length header is invalid");
    }

    if (declared > env.maxFileSizeBytes) {
      throw new PayloadTooLargeError(
        `File exceeds maximum allowed size of ${env.maxFileSizeBytes} bytes`,
      );
    }
  }

  const rawName = req.get("x-file-name");

  if (rawName === undefined) {
    throw new ValidationError("x-file-name header is required");
  }

  return {
    originalName: parseFileName(rawName),
    mimeType,
    tags: parseTagsHeader(req.get("x-file-tags")),
  };
}
