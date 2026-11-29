import type { ErrorRequestHandler } from "express";
import { HttpError } from "../utils/http-error.js";

/** Errors from body-parser (express.json) carry a `type` and `status`, e.g. for malformed JSON. */
function isBodyParserError(err: unknown): err is { type: string; status: number } {
  return typeof err === "object" && err !== null && "type" in err && "status" in err;
}

/**
 * Central error handler. Every error ends up here and becomes a consistent JSON response:
 *   { "error": { "status": 400, "message": "...", "details": [...] } }
 * Express identifies error handlers by their four parameters, so `next` must stay.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({
      error: { status: err.status, message: err.message, ...(err.details && { details: err.details }) },
    });
    return;
  }

  if (isBodyParserError(err) && err.type === "entity.parse.failed") {
    res.status(400).json({ error: { status: 400, message: "Malformed JSON in request body" } });
    return;
  }

  if (isBodyParserError(err) && err.status >= 400 && err.status < 500) {
    const message = err instanceof Error ? err.message : "Bad request";
    res.status(err.status).json({ error: { status: err.status, message } });
    return;
  }

  // Unexpected error: log the details on the server but never leak them to the client.
  console.error(err);
  res.status(500).json({ error: { status: 500, message: "Internal server error" } });
};
