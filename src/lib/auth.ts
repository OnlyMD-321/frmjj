import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { NextRequest } from "next/server";
import type { UserRole } from "@prisma/client";

import { readSecret } from "./secrets";

const jwtSecret = () => readSecret(["JWT_SECRET"]);

export interface JWTPayload {
  userId: string;
  email: string;
  role: UserRole;
  /** Scope: present for LEAGUE_ADMIN. */
  leagueId?: string | null;
  /** Scope: present for CLUB_ADMIN / REFEREE. */
  clubId?: string | null;
  iat?: number;
  exp?: number;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export async function hashPassword(password: string): Promise<string> {
  const rounds = parseInt(process.env.BCRYPT_ROUNDS || "12", 10);
  return bcrypt.hash(password, rounds);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateToken(payload: Omit<JWTPayload, "iat" | "exp">): string {
  return jwt.sign(payload, jwtSecret(), { expiresIn: "7d", algorithm: "HS256" });
}

export function verifyToken(token: string): JWTPayload {
  const secret = jwtSecret(); // a missing secret is a server error, not "invalid token"
  try {
    return jwt.verify(token, secret, { algorithms: ["HS256"] }) as JWTPayload;
  } catch {
    throw new AuthError("Invalid or expired token");
  }
}

export function getTokenFromRequest(req: NextRequest): string | null {
  const header = req.headers.get("authorization");
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return req.cookies.get("frmjj-token")?.value ?? null;
}

export function authenticateRequest(req: NextRequest): JWTPayload {
  const token = getTokenFromRequest(req);
  if (!token) throw new AuthError("No token provided");
  return verifyToken(token);
}
