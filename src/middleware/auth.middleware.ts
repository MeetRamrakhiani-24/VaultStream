import type { NextFunction, Request, RequestHandler, Response } from "express";
import { UserRole } from "../types/models";
import { verifyAccessToken } from "../utils/jwt";
import { ForbiddenError, UnauthorizedError } from "../errors/app-error";

export const authenticate: RequestHandler = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const authorization = req.get("Authorization");

  if (!authorization) {
    next(new UnauthorizedError("Authorization header is required"));
    return;
  }

  const match = /^Bearer\s+(\S+)$/i.exec(authorization);

  if (!match) {
    next(new UnauthorizedError("Invalid Authorization header"));
    return;
  }

  const token = match[1];

  if (!token) {
    next(new UnauthorizedError("Invalid access token"));
    return;
  }

  try {
    req.user = verifyAccessToken(token);
    next();
  } catch (error: unknown) {
    next(error);
  }
};

export function authorizeRoles(
  ...allowedRoles: UserRole[]
): RequestHandler {
  return (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): void => {
    if (!req.user) {
      next(new UnauthorizedError("Authentication required"));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError("Insufficient permissions"));
      return;
    }

    next();
  };
}
