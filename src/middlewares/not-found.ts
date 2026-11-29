import type { RequestHandler } from "express";
import { NotFoundError } from "../utils/http-error.js";

/** Catches any request that no route matched. */
export const notFound: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
};
