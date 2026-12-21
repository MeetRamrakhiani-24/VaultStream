import type { NextFunction, Request, Response } from "express";
import { UserRole } from "../types/models";
import { verifyAccessToken } from "../utils/jwt";
import { ADMIN_COOKIE_NAME, readCookie } from "../utils/cookies";

/**
 * Browser pages cannot send an Authorization header, so the dashboard reads the
 * JWT from an HTTP-only cookie that was set at /admin/login.
 */
export function requireAdminSession(req: Request, res: Response, next: NextFunction): void {
  const token = readCookie(req.get("cookie"), ADMIN_COOKIE_NAME);

  if (token === undefined) {
    res.redirect("/admin/login");
    return;
  }

  try {
    const payload = verifyAccessToken(token);

    if (payload.role !== UserRole.ADMIN) {
      res.status(403).render("error", { message: "Only administrators can open the dashboard." });
      return;
    }

    req.user = payload;
    next();
  } catch {
    res.redirect("/admin/login");
  }
}
