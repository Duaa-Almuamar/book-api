import type { Request, Response } from "express";
import * as authService from "../services/auth.service.js";
import type { LoginInput, RefreshTokenInput, RegisterInput } from "../schemas/auth.schema.js";

export async function register(req: Request<{}, unknown, RegisterInput>, res: Response): Promise<void> {
  const user = await authService.register(req.body);
  res.status(201).json({ user });
}

export async function login(req: Request<{}, unknown, LoginInput>, res: Response): Promise<void> {
  res.status(200).json(await authService.login(req.body));
}

export function refresh(req: Request<{}, unknown, RefreshTokenInput>, res: Response): void {
  res.status(200).json(authService.refresh(req.body.refreshToken));
}

export function logout(req: Request<{}, unknown, RefreshTokenInput>, res: Response): void {
  authService.logout(req.body.refreshToken);
  res.status(204).end();
}
