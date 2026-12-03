import { randomUUID } from "node:crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import { ROLES, type AuthUser, type User } from "../models/user.model.js";
import { UnauthorizedError } from "../utils/http-error.js";

const ALGORITHM = "HS256";

interface AccessPayload {
  sub: string;
  role: AuthUser["role"];
  type: "access";
}

interface RefreshPayload {
  sub: string;
  jti: string;
  type: "refresh";
}

/**
 * Refresh tokens that are still valid, by their jti (JWT ID).
 * A refresh token is accepted only if its jti is in here, so deleting it (logout, or rotation
 * on refresh) invalidates the token even though its signature and expiry are still fine.
 */
const activeRefreshTokens = new Map<string, { userId: string; expiresAt: number }>();

type ExpiresIn = NonNullable<SignOptions["expiresIn"]>;

export function signAccessToken(user: User): string {
  const payload: AccessPayload = { sub: user.id, role: user.role, type: "access" };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as ExpiresIn,
  });
}

export function signRefreshToken(user: User): string {
  const payload: RefreshPayload = { sub: user.id, jti: randomUUID(), type: "refresh" };
  const token = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as ExpiresIn,
  });
  const { exp } = jwt.decode(token) as { exp: number };
  activeRefreshTokens.set(payload.jti, { userId: user.id, expiresAt: exp * 1000 });
  pruneExpired();
  return token;
}

/** Verifies an access token. Throws 401 if it is missing, malformed, tampered with or expired. */
export function verifyAccessToken(token: string): AuthUser {
  let decoded: unknown;
  try {
    decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: [ALGORITHM] });
  } catch (err) {
    throw new UnauthorizedError(
      err instanceof jwt.TokenExpiredError ? "Access token expired" : "Invalid access token",
    );
  }
  const payload = decoded as Partial<AccessPayload>;
  if (
    payload.type !== "access" ||
    typeof payload.sub !== "string" ||
    !ROLES.includes(payload.role as AuthUser["role"])
  ) {
    throw new UnauthorizedError("Invalid access token");
  }
  return { id: payload.sub, role: payload.role as AuthUser["role"] };
}

/** Verifies a refresh token's signature, expiry and that it has not been revoked. Returns its payload. */
export function verifyRefreshToken(token: string): RefreshPayload {
  let decoded: unknown;
  try {
    decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: [ALGORITHM] });
  } catch (err) {
    throw new UnauthorizedError(
      err instanceof jwt.TokenExpiredError ? "Refresh token expired" : "Invalid refresh token",
    );
  }
  const payload = decoded as Partial<RefreshPayload>;
  if (payload.type !== "refresh" || typeof payload.sub !== "string" || typeof payload.jti !== "string") {
    throw new UnauthorizedError("Invalid refresh token");
  }
  const stored = activeRefreshTokens.get(payload.jti);
  if (!stored || stored.userId !== payload.sub) {
    throw new UnauthorizedError("Refresh token has been revoked");
  }
  return payload as RefreshPayload;
}

export function revokeRefreshToken(jti: string): void {
  activeRefreshTokens.delete(jti);
}

/** Drops expired entries so the in-memory store does not grow forever. */
function pruneExpired(): void {
  const now = Date.now();
  for (const [jti, { expiresAt }] of activeRefreshTokens) {
    if (expiresAt <= now) activeRefreshTokens.delete(jti);
  }
}
