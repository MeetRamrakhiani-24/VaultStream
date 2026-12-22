import type { NextFunction, Request, RequestHandler, Response } from "express";
import { ValidationError } from "../errors/app-error";
import { AuditLogQuery, AuditLogService } from "../services/log.service";
import { paginatedResponse } from "../utils/api-response";
import { AuditAction } from "../types/models";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_ACTOR_ID_LENGTH = 64;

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

function parseAction(value: unknown): AuditAction {
  const actions = Object.values(AuditAction) as string[];

  if (typeof value !== "string" || !actions.includes(value)) {
    throw new ValidationError(`action must be one of: ${actions.join(", ")}`);
  }

  return value as AuditAction;
}

function parseActorId(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > MAX_ACTOR_ID_LENGTH) {
    throw new ValidationError(`actorId must be a non-empty string of at most ${MAX_ACTOR_ID_LENGTH} characters`);
  }

  return value.trim();
}

export function parseAuditLogQuery(raw: unknown): AuditLogQuery {
  const params: Record<string, unknown> =
    typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};

  return {
    page: parseIntParam(params.page, "page", 1, Number.MAX_SAFE_INTEGER),
    limit: parseIntParam(params.limit, "limit", DEFAULT_LIMIT, MAX_LIMIT),
    action: params.action === undefined ? undefined : parseAction(params.action),
    actorId: params.actorId === undefined ? undefined : parseActorId(params.actorId),
  };
}

export class LogController {
  constructor(private readonly auditLogService: AuditLogService = new AuditLogService()) {}

  list: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = parseAuditLogQuery(req.query);
      const result = await this.auditLogService.query(query);

      res.status(200).json(
        paginatedResponse(
          "Audit logs retrieved successfully",
          { entries: result.items },
          {
            page: query.page,
            limit: query.limit,
            total: result.total,
            totalPages: Math.ceil(result.total / query.limit),
          },
        ),
      );
    } catch (error: unknown) {
      next(error);
    }
  };
}
