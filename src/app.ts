import express from "express";
import { NotFoundError } from "./errors/app-error";
import { errorHandler } from "./middleware/error-handler";
import authRouter from "./routes/auth.routes";
import fileRouter from "./routes/file.routes";
import { createRateLimiter } from "./middleware/rate-limiter.middleware";

const app = express();

app.disable("x-powered-by");
app.use(express.json());

app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "VaultStream server is healthy",
    data: {
      status: "UP",
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

export const requestLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
});

app.use(requestLimiter);
app.use("/api/auth", authRouter);
app.use("/api/files", fileRouter);

app.use((_req, _res, next) => {
  next(new NotFoundError("Route not found"));
});

app.use(errorHandler);

export default app;