import { existsSync } from "node:fs";
import { z } from "zod";

// Load .env into process.env (built into Node >= 20.12, no dotenv needed).
// Values already set in the real environment win over the file.
if (existsSync(".env")) process.loadEnvFile(".env");

const secret = (name: string) =>
  z
    .string({ error: `${name} is required` })
    .min(32, `${name} must be at least 32 characters (use a long random string)`);

const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(3000),
    JWT_ACCESS_SECRET: secret("JWT_ACCESS_SECRET"),
    JWT_REFRESH_SECRET: secret("JWT_REFRESH_SECRET"),
    JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
    JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
    ADMIN_EMAIL: z.email({ error: "ADMIN_EMAIL must be a valid email" }).transform((e) => e.toLowerCase()),
    ADMIN_PASSWORD: z.string({ error: "ADMIN_PASSWORD is required" }).min(8, "ADMIN_PASSWORD must be at least 8 characters"),
  })
  .refine((env) => env.JWT_ACCESS_SECRET !== env.JWT_REFRESH_SECRET, {
    message: "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different",
  });

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  // Fail fast at startup: running with missing or weak secrets is never what you want.
  console.error("Invalid environment configuration (see .env.example):");
  for (const issue of parsed.error.issues) console.error(`  - ${issue.message}`);
  process.exit(1);
}

export const env = parsed.data;
