import { basename } from "node:path";
import { ValidationError } from "../errors/app-error";
import { FILE_STATUSES, FileStatus } from "../types/models";

export const SORT_FIELDS = ["createdAt", "updatedAt", "originalName", "sizeBytes"] as const;
export type SortField = (typeof SORT_FIELDS)[number];

export const SORT_ORDERS = ["asc", "desc"] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export const MAX_FILE_NAME_LENGTH = 255;
export const MAX_TAGS_PER_FILE = 20;
export const MAX_TAG_LENGTH = 50;

const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 100;

export interface ListFilesQuery {
  page: number;
  limit: number;
  search?: string;
  tag?: string;
  status?: FileStatus;
  sortBy: SortField;
  order: SortOrder;
}

export interface FileUpdateInput {
  originalName?: string;
  status?: FileStatus;
  tags?: string[];
}

export interface UploadMetadata {
  originalName: string;
  mimeType: string;
  tags: string[];
}

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isOneOf<T extends string>(allowed: readonly T[], value: string): value is T {
  return (allowed as readonly string[]).includes(value);
}

function parseEnum<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  if (typeof value === "string" && isOneOf(allowed, value)) {
    return value;
  }

  throw new ValidationError(`${field} must be one of: ${allowed.join(", ")}`);
}

function parseIntParam(value: unknown, field: string, fallback: number, max: number): number {
  if (value === undefined) {
    return fallback;
  }

  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    throw new ValidationError(`${field} must be a positive integer`);
  }

  const parsed = Number(value);

  if (parsed < 1 || parsed > max) {
    throw new ValidationError(`${field} must be between 1 and ${max}`);
  }

  return parsed;
}

function parseOptionalString(value: unknown, field: string): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new ValidationError(`${field} must be a single string value`);
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function normalizeTags(values: readonly string[]): string[] {
  const unique = new Set<string>();

  for (const raw of values) {
    const tag = raw.trim().toLowerCase();

    if (tag.length === 0) {
      continue;
    }

    if (tag.length > MAX_TAG_LENGTH) {
      throw new ValidationError(`Each tag must be at most ${MAX_TAG_LENGTH} characters`);
    }

    unique.add(tag);
  }

  if (unique.size > MAX_TAGS_PER_FILE) {
    throw new ValidationError(`A file can have at most ${MAX_TAGS_PER_FILE} tags`);
  }

  return [...unique];
}

export function parseTagsHeader(raw: string | undefined): string[] {
  if (raw === undefined || raw.trim().length === 0) {
    return [];
  }

  return normalizeTags(raw.split(","));
}

export function parseFileName(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ValidationError("File name must be a non-empty string");
  }

  const name = basename(value.trim());

  if (name.length === 0 || name === "." || name === "..") {
    throw new ValidationError("File name is invalid");
  }

  if (name.length > MAX_FILE_NAME_LENGTH) {
    throw new ValidationError(`File name must be at most ${MAX_FILE_NAME_LENGTH} characters`);
  }

  return name;
}

export function parseListFilesQuery(query: unknown): ListFilesQuery {
  const params: Record<string, unknown> = isJsonObject(query) ? query : {};

  return {
    page: parseIntParam(params.page, "page", 1, Number.MAX_SAFE_INTEGER),
    limit: parseIntParam(params.limit, "limit", DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE),
    search: parseOptionalString(params.search, "search"),
    tag: parseOptionalString(params.tag, "tag")?.toLowerCase(),
    status:
      params.status === undefined
        ? undefined
        : parseEnum(params.status, FILE_STATUSES, "status"),
    sortBy:
      params.sortBy === undefined
        ? "createdAt"
        : parseEnum(params.sortBy, SORT_FIELDS, "sortBy"),
    order:
      params.order === undefined
        ? "desc"
        : parseEnum(params.order, SORT_ORDERS, "order"),
  };
}

export function parseFileUpdateBody(body: unknown): FileUpdateInput {
  if (!isJsonObject(body)) {
    throw new ValidationError("Request body must be a JSON object");
  }

  const input: FileUpdateInput = {};

  if (body.originalName !== undefined) {
    input.originalName = parseFileName(body.originalName);
  }

  if (body.status !== undefined) {
    input.status = parseEnum(body.status, FILE_STATUSES, "status");
  }

  if (body.tags !== undefined) {
    if (!isStringArray(body.tags)) {
      throw new ValidationError("tags must be an array of strings");
    }

    input.tags = normalizeTags(body.tags);
  }

  if (Object.keys(input).length === 0) {
    throw new ValidationError("At least one of originalName, status, or tags is required");
  }

  return input;
}
