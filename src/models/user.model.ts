export const ROLES = ["USER", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

/** A stored user. passwordHash never leaves the service layer. */
export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: string;
}

/** The shape returned to clients: everything except the password hash. */
export type PublicUser = Omit<User, "passwordHash">;

/** What the authenticate middleware attaches to req.user. */
export interface AuthUser {
  id: string;
  role: Role;
}
