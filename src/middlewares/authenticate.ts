import type { RequestHandler } from "express";
import type { AuthUser } from "../models/user.model.js";
import { verifyAccessToken } from "../services/token.service.js";
import { findById } from "../services/user.service.js";
import { UnauthorizedError } from "../utils/http-error.js";

// Adds `req.user` to Express's Request type.
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/**
 * Requires a valid access token in `Authorization: Bearer <token>`.
 * On success sets req.user = { id, role }; otherwise responds 401.
 */
export const authenticate: RequestHandler = (req, res, next) => {
  // Tells the client which scheme to use (RFC 6750). Harmless on success.
  res.setHeader("WWW-Authenticate", 'Bearer realm="book-api"');

  const header = req.headers.authorization;
  const match = header?.match(/^Bearer\s+(\S+)$/i);
  if (!match?.[1]) {
    return next(new UnauthorizedError("Missing or malformed Authorization header (expected 'Bearer <token>')"));
  }

  const user = verifyAccessToken(match[1]);
  // The token may outlive the user (in-memory store resets on restart).
  if (!findById(user.id)) return next(new UnauthorizedError("User no longer exists"));

  res.removeHeader("WWW-Authenticate");
  req.user = user;
  next();
};
