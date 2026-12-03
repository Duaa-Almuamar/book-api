import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import type { PublicUser, Role, User } from "../models/user.model.js";
import { ConflictError } from "../utils/http-error.js";

/** bcrypt work factor. Each +1 doubles the hashing time. */
const SALT_ROUNDS = 10;

/** In-memory storage, keyed by id. Data resets every time the server restarts. */
const users = new Map<string, User>();

export function toPublicUser({ passwordHash: _omit, ...user }: User): PublicUser {
  return user;
}

export function findById(id: string): User | undefined {
  return users.get(id);
}

export function findByEmail(email: string): User | undefined {
  const normalized = email.toLowerCase();
  for (const user of users.values()) {
    if (user.email === normalized) return user;
  }
  return undefined;
}

export async function create(email: string, password: string, role: Role = "USER"): Promise<User> {
  const normalized = email.toLowerCase();
  if (findByEmail(normalized)) throw new ConflictError("A user with this email already exists");

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  // Check again: another request may have registered the same email while we were hashing.
  if (findByEmail(normalized)) throw new ConflictError("A user with this email already exists");

  const user: User = {
    id: randomUUID(),
    email: normalized,
    passwordHash,
    role,
    createdAt: new Date().toISOString(),
  };
  users.set(user.id, user);
  return user;
}

export function verifyPassword(user: User, password: string): Promise<boolean> {
  return bcrypt.compare(password, user.passwordHash);
}

/** Creates the ADMIN account from .env at startup (once; the store is empty on every start). */
export async function seedAdmin(email: string, password: string): Promise<User> {
  return findByEmail(email) ?? create(email, password, "ADMIN");
}
