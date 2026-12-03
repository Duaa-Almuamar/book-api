import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import type { PublicUser, User } from "../models/user.model.js";
import type { LoginInput, RegisterInput } from "../schemas/auth.schema.js";
import { UnauthorizedError } from "../utils/http-error.js";
import * as tokenService from "./token.service.js";
import * as userService from "./user.service.js";

export interface AuthTokens {
  tokenType: "Bearer";
  accessToken: string;
  accessTokenExpiresIn: string;
  refreshToken: string;
  refreshTokenExpiresIn: string;
}

/**
 * Hash compared against when the email is unknown, so a login for a missing user takes about as
 * long as one with a wrong password (no timing hint about which emails exist).
 */
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", 10);

function issueTokens(user: User): AuthTokens {
  return {
    tokenType: "Bearer",
    accessToken: tokenService.signAccessToken(user),
    accessTokenExpiresIn: env.JWT_ACCESS_EXPIRES_IN,
    refreshToken: tokenService.signRefreshToken(user),
    refreshTokenExpiresIn: env.JWT_REFRESH_EXPIRES_IN,
  };
}

export async function register({ email, password }: RegisterInput): Promise<PublicUser> {
  const user = await userService.create(email, password, "USER");
  return userService.toPublicUser(user);
}

export async function login({ email, password }: LoginInput): Promise<AuthTokens & { user: PublicUser }> {
  const user = userService.findByEmail(email);
  const valid = user
    ? await userService.verifyPassword(user, password)
    : await bcrypt.compare(password, DUMMY_HASH);
  // Same message for "no such user" and "wrong password".
  if (!user || !valid) throw new UnauthorizedError("Invalid email or password");
  return { ...issueTokens(user), user: userService.toPublicUser(user) };
}

/**
 * Exchanges a valid refresh token for a new access token AND a new refresh token (rotation).
 * The old refresh token is revoked, so each one can be used only once.
 */
export function refresh(refreshToken: string): AuthTokens {
  const payload = tokenService.verifyRefreshToken(refreshToken);
  tokenService.revokeRefreshToken(payload.jti);
  const user = userService.findById(payload.sub);
  if (!user) throw new UnauthorizedError("User no longer exists");
  return issueTokens(user);
}

/** Revokes the refresh token. The (short-lived) access token simply expires on its own. */
export function logout(refreshToken: string): void {
  const payload = tokenService.verifyRefreshToken(refreshToken);
  tokenService.revokeRefreshToken(payload.jti);
}
