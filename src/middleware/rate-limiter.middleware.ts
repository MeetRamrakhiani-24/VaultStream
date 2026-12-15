import type { NextFunction, Request, RequestHandler, Response } from "express";
import { TooManyRequestsError } from "../errors/app-error";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
}

export function createRateLimiter(options: RateLimiterOptions): RequestHandler {
  const windows = new Map<string, RateLimitEntry>();

  if (
    !Number.isFinite(options.windowMs) ||
    options.windowMs <= 0 ||
    !Number.isInteger(options.maxRequests) ||
    options.maxRequests <= 0
  ) {
    throw new Error("Invalid rate limiter options");
  }

  const cleanup = setInterval((): void => {
    const now = Date.now();

    for (const [ip, entry] of windows) {
      if (entry.resetAt <= now) {
        windows.delete(ip);
      }
    }
  }, options.windowMs);
  cleanup.unref();

  return (
    req: Request,
    res: Response,
    next: NextFunction,
  ): void => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const existing = windows.get(ip);

    let entry: RateLimitEntry;

    if (!existing || existing.resetAt <= now) {
      entry = {
        count: 1,
        resetAt: now + options.windowMs,
      };
      windows.set(ip, entry);
    } else {
      entry = existing;
      entry.count += 1;
    }

    const resetSeconds = Math.ceil(entry.resetAt / 1000);
    const remaining = Math.max(options.maxRequests - entry.count, 0);

    res.setHeader("X-RateLimit-Limit", String(options.maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(resetSeconds));

    if (entry.count > options.maxRequests) {
      const retryAfterSeconds = Math.max(
        Math.ceil((entry.resetAt - now) / 1000),
        1,
      );
      res.setHeader("Retry-After", String(retryAfterSeconds));
      next(new TooManyRequestsError("Too many requests"));
      return;
    }

    next();
  };
}
