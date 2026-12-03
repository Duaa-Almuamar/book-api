import { z } from "zod";

const bodyOptions = {
  error: (issue: { code: string }) =>
    issue.code === "invalid_type" ? "Request body must be a JSON object" : undefined,
};

const emailField = z
  .string({
    error: (issue) => (issue.input === undefined ? "email is required" : "email must be a string"),
  })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "email must be a valid email address" }).max(254, "email is too long"));

const requiredString = (name: string) =>
  z.string({
    error: (issue) => (issue.input === undefined ? `${name} is required` : `${name} must be a string`),
  });

/**
 * bcrypt only uses the first 72 bytes of a password, so longer ones are rejected
 * instead of being silently truncated.
 */
const newPasswordField = requiredString("password")
  .min(8, "password must be at least 8 characters")
  .refine((p) => Buffer.byteLength(p, "utf8") <= 72, "password must be at most 72 bytes");

/** POST /auth/register. Role is never accepted from the client: new users are always USER. */
export const registerSchema = z.strictObject({ email: emailField, password: newPasswordField }, bodyOptions);

/** POST /auth/login. Password rules are not re-checked here, so the error never hints at them. */
export const loginSchema = z.strictObject(
  { email: emailField, password: requiredString("password").min(1, "password is required") },
  bodyOptions,
);

/** POST /auth/refresh and POST /auth/logout. */
export const refreshTokenSchema = z.strictObject(
  { refreshToken: requiredString("refreshToken").min(1, "refreshToken is required") },
  bodyOptions,
);

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
