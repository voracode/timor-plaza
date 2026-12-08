/**
 * Typed HTTP errors. Throw these anywhere in a route handler, server action or
 * service; `route()` / `handleError()` turn them into a consistent JSON body:
 *
 *   { "error": { "code": "VALIDATION_FAILED", "message": "…", "fields": { "email": ["…"] } } }
 */

export type ErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "VALIDATION_FAILED"
  | "RATE_LIMITED"
  | "INTERNAL";

export interface ErrorDetails {
  fields?: Record<string, string[]>;
  retryAfterSec?: number;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details: ErrorDetails = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const Errors = {
  badRequest: (message = "Bad request") => new ApiError(400, "BAD_REQUEST", message),
  unauthenticated: (message = "Authentication required") =>
    new ApiError(401, "UNAUTHENTICATED", message),
  forbidden: (message = "You do not have permission to do that") =>
    new ApiError(403, "FORBIDDEN", message),
  notFound: (what = "Resource") => new ApiError(404, "NOT_FOUND", `${what} not found`),
  conflict: (message: string) => new ApiError(409, "CONFLICT", message),
  payloadTooLarge: (maxBytes: number) =>
    new ApiError(
      413,
      "PAYLOAD_TOO_LARGE",
      `Request body is too large (max ${Math.floor(maxBytes / 1024 / 1024) || 1} MB)`,
    ),
  unsupportedMediaType: (message: string) => new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", message),
  validation: (fields: Record<string, string[]>, message = "Some fields are invalid") =>
    new ApiError(422, "VALIDATION_FAILED", message, { fields }),
  tooManyRequests: (retryAfterSec: number) =>
    new ApiError(429, "RATE_LIMITED", "Too many requests, please try again later", {
      retryAfterSec,
    }),
  internal: () => new ApiError(500, "INTERNAL", "Something went wrong"),
} as const;
