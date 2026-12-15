export class AppError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly code: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message = "Request validation failed") {
    super(message, 400, "VALIDATION_ERROR");
  }
}

export class AuthError extends AppError {
  constructor(message = "Authentication required") {
    super(message, 401, "AUTH_ERROR");
  }
}

export class UnauthorizedError extends AuthError {
  constructor(message = "Authentication required") {
    super(message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Access forbidden") {
    super(message, 403, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, 404, "NOT_FOUND");
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Too many requests") {
    super(message, 429, "RATE_LIMITED");
  }
}

export class TooManyRequestsError extends RateLimitError {
  constructor(message = "Too many requests") {
    super(message);
  }
}

export class DuplicateError extends AppError {
  constructor(message = "Resource already exists") {
    super(message, 409, "DUPLICATE");
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(message = "File size exceeds maximum allowed limit") {
    super(message, 413, "PAYLOAD_TOO_LARGE");
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}