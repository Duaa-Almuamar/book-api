import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { HttpError } from "../utils/http-error.js";

/**
 * Validates req.body against a Zod schema.
 * On success, req.body is replaced with the parsed data (trimmed strings, defaults applied).
 * On failure, a 400 HttpError listing every problem goes to the error handler.
 */
export function validateBody(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join(".") : "body",
        message: issue.message,
      }));
      return next(new HttpError(400, "Validation failed", details));
    }
    req.body = result.data;
    next();
  };
}
