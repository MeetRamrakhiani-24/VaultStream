import type { NextFunction, Request, RequestHandler, Response } from "express";
import { getClientIp } from "../utils/client-ip";
import { ValidationError, UnauthorizedError } from "../errors/app-error";
import { AuthService, LoginInput, RegisterInput } from "../services/auth.service";
import { UserRole } from "../types/models";

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getRequiredString(
  body: Record<string, unknown>,
  field: string,
): string {
  const value = body[field];

  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ValidationError(`${field} must be a non-empty string`);
  }

  return value;
}

function getOptionalRole(
  body: Record<string, unknown>,
): UserRole | undefined {
  if (body.role === undefined) {
    return undefined;
  }

  if (
    typeof body.role !== "string" ||
    (body.role !== UserRole.ADMIN &&
      body.role !== UserRole.EDITOR &&
      body.role !== UserRole.VIEWER)
  ) {
    throw new ValidationError("Invalid user role");
  }

  return body.role;
}

function getString(
  body: Record<string, unknown>,
  field: "email" | "password",
): string {
  const value = body[field];

  if (typeof value !== "string") {
    throw new ValidationError(`${field} must be a string`);
  }

  return value;
}

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!isJsonObject(req.body)) {
        throw new ValidationError("Request body must be a JSON object");
      }

      const input: RegisterInput = {
        name: getRequiredString(req.body, "name"),
        email: getRequiredString(req.body, "email"),
        password: getRequiredString(req.body, "password"),
        role: getOptionalRole(req.body),
        ipAddress: getClientIp(req),
      };

      const result = await this.authService.register(input);

      res.status(201).json({
        success: true,
        message: "User registered successfully",
        data: result,
      });
    } catch (error: unknown) {
      next(error);
    }
  };

  login: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!isJsonObject(req.body)) {
        throw new ValidationError("Request body must be a JSON object");
      }

      const input: LoginInput = {
        email: getString(req.body, "email"),
        password: getString(req.body, "password"),
        ipAddress: getClientIp(req),
      };

      const result = await this.authService.login(input);

      res.status(200).json({
        success: true,
        message: "Login successful",
        data: result,
      });
    } catch (error: unknown) {
      next(error);
    }
  };

  me: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError("Authentication required");
      }

      const user = await this.authService.getProfile(req.user.id);

      res.status(200).json({
        success: true,
        message: "User profile retrieved",
        data: user,
      });
    } catch (error: unknown) {
      next(error);
    }
  };
}
