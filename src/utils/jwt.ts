import jwt, { JsonWebTokenError, TokenExpiredError } from "jsonwebtoken";
import type { SignOptions } from "jsonwebtoken";
import { env } from "../config/env";
import { UnauthorizedError } from "../errors/app-error";
import { UserRole } from "../types/models";

export interface TokenPayload {
  id: string;
  email: string;
  role: UserRole;
}

function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    (value === UserRole.ADMIN ||
      value === UserRole.EDITOR ||
      value === UserRole.VIEWER)
  );
}

export function isTokenPayload(value: unknown): value is TokenPayload {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.email === "string" &&
    isUserRole(candidate.role)
  );
}

export function signAccessToken(payload: TokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"],
  };

  return jwt.sign(payload, env.jwtSecret, options);
}

export function verifyAccessToken(token: string): TokenPayload {
  try {
    const decoded: unknown = jwt.verify(token, env.jwtSecret);

    if (!isTokenPayload(decoded)) {
      throw new UnauthorizedError("Invalid access token");
    }

    return {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
    };
  } catch (error: unknown) {
    if (
      error instanceof TokenExpiredError ||
      error instanceof JsonWebTokenError
    ) {
      throw new UnauthorizedError("Invalid or expired access token");
    }

    throw error;
  }
}
