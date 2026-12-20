import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { authenticateRequest, AuthError, type JWTPayload } from "@/lib/auth";

export const AUTH_COOKIE = "frmjj-token";
const SEVEN_DAYS = 60 * 60 * 24 * 7;

/** Set-Cookie value for the session token. HttpOnly: never readable by page JS. */
export function sessionCookie(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${AUTH_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SEVEN_DAYS}${secure}`;
}

/** Set-Cookie value that removes the session cookie. */
export function clearedSessionCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${AUTH_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

/**
 * Re-check a verified token against the database: a deactivated or deleted
 * account is rejected immediately (not only when its 7-day token expires), and
 * role/scope come from the DB so changes apply without re-login.
 */
export async function refreshSessionUser(payload: JWTPayload): Promise<JWTPayload | null> {
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, email: true, role: true, leagueId: true, clubId: true, isActive: true },
  });
  if (!user || !user.isActive) return null;
  return {
    ...payload,
    email: user.email,
    role: user.role,
    leagueId: user.leagueId,
    clubId: user.clubId,
  };
}

/** For route handlers: verified token + live account check. Throws AuthError. */
export async function requireSessionUser(req: NextRequest): Promise<JWTPayload> {
  const payload = authenticateRequest(req);
  const user = await refreshSessionUser(payload);
  if (!user) throw new AuthError("Account inactive or not found");
  return user;
}
