import express from "express";
import { join } from "node:path";
import { NotFoundError } from "./errors/app-error";
import { errorHandler } from "./middleware/error-handler";
import { createRateLimiter } from "./middleware/rate-limiter.middleware";
import adminRouter from "./routes/admin.routes";
import authRouter from "./routes/auth.routes";
import fileRouter from "./routes/file.routes";
import logRouter from "./routes/log.routes";

const app = express();
const projectRoot = join(__dirname, "..");

app.disable("x-powered-by");
app.set("view engine", "ejs");
app.set("views", join(projectRoot, "src", "views"));
app.use("/public", express.static(join(projectRoot, "public")));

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

app.use("/api", requestLimiter);
app.use("/admin/login", requestLimiter);

app.use("/api/auth", express.json(), authRouter);
app.use("/api/files", fileRouter);
app.use("/api/logs", logRouter);
app.use("/admin", adminRouter);

app.use((_req, _res, next) => {
  next(new NotFoundError("Route not found"));
});

app.use(errorHandler);

export default app;