import type { RequestHandler } from "express";
import type { Role } from "../models/user.model.js";
import { ForbiddenError, UnauthorizedError } from "../utils/http-error.js";

/**
 * Allows the request only if req.user has one of the given roles (403 otherwise).
 * Must run after `authenticate`.
 */
export function authorize(...allowed: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(new UnauthorizedError());
    if (!allowed.includes(req.user.role)) {
      return next(new ForbiddenError(`This action requires role: ${allowed.join(" or ")}`));
    }
    next();
  };
}
