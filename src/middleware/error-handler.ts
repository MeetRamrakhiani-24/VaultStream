import type { ErrorRequestHandler } from "express";
import { isAppError } from "../errors/app-error";

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (isAppError(error)) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
      data: null,
      meta: null,
      error: {
        code: error.code,
        details: null,
      },
    });
    return;
  }

  console.error("Unhandled request error", error);

  res.status(500).json({
    success: false,
    message: "Internal server error",
    data: null,
    meta: null,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      details: null,
    },
  });
};