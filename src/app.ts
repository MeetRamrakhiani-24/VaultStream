import express from "express";
import { NotFoundError } from "./errors/app-error";
import { errorHandler } from "./middleware/error-handler";

const app = express();

app.disable("x-powered-by");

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

app.use((_req, _res, next) => {
  next(new NotFoundError("Route not found"));
});

app.use(errorHandler);

export default app;