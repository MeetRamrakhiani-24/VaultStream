import type { NextFunction, Request, RequestHandler, Response } from "express";
import { isAppError } from "../errors/app-error";
import { getClientIp } from "../utils/client-ip";
import { AuthService } from "../services/auth.service";
import { DashboardService } from "../services/dashboard.service";
import { UserRepository } from "../repositories/user.repository";
import { UserRole } from "../types/models";
import { clearAdminCookie, buildAdminCookie } from "../utils/cookies";
import { formatBytes } from "../utils/format";

function readField(body: unknown, field: string): string {
  if (typeof body !== "object" || body === null) {
    return "";
  }

  const value = (body as Record<string, unknown>)[field];
  return typeof value === "string" ? value : "";
}

export class AdminController {
  constructor(
    private readonly authService: AuthService = new AuthService(new UserRepository()),
    private readonly dashboardService: DashboardService = new DashboardService(),
  ) {}

  showLogin: RequestHandler = (_req: Request, res: Response): void => {
    res.render("login", { error: null });
  };

  login: RequestHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.authService.login({
        email: readField(req.body, "email"),
        password: readField(req.body, "password"),
        ipAddress: getClientIp(req),
      });

      if (result.user.role !== UserRole.ADMIN) {
        res.status(403).render("login", { error: "Only administrators can open the dashboard." });
        return;
      }

      res.setHeader("Set-Cookie", buildAdminCookie(result.token));
      res.redirect("/admin/dashboard");
    } catch (error: unknown) {
      if (isAppError(error) && error.statusCode === 401) {
        res.status(401).render("login", { error: "Invalid email or password." });
        return;
      }

      next(error);
    }
  };

  logout: RequestHandler = (_req: Request, res: Response): void => {
    res.setHeader("Set-Cookie", clearAdminCookie());
    res.redirect("/admin/login");
  };

  dashboard: RequestHandler = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const metrics = await this.dashboardService.getMetrics();

      res.render("dashboard", {
        metrics,
        formatBytes,
      });
    } catch (error: unknown) {
      next(error);
    }
  };
}
