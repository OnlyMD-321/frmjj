import type { UserRole } from "@prisma/client";
import type { JWTPayload } from "./auth";

/**
 * Centralised permission model. Permissions are coarse capabilities; scoping
 * (which league/club a user may touch) is enforced separately via the helpers
 * at the bottom of this file using the JWT's leagueId/clubId.
 */
export type Permission =
  | "federation:manage" // global CRUD, settings, seasons
  | "content:manage" // posts, pages, blocks (federation-wide)
  | "league:manage" // a league's content, clubs, contacts
  | "club:manage" // a club's athletes & submissions
  | "athlete:read"
  | "athlete:write"
  | "insurance:submit" // club submits renewals
  | "insurance:approve" // federation approves
  | "promotion:submit" // club submits lower-belt grades
  | "promotion:approve" // federation validates grades / Dan
  | "tournament:manage"
  | "tournament:score" // referee live scoring
  | "affiliation:approve"; // federation: club affiliations, licences, suspensions, transfers

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  SUPER_ADMIN: [
    "federation:manage",
    "content:manage",
    "league:manage",
    "club:manage",
    "athlete:read",
    "athlete:write",
    "insurance:submit",
    "insurance:approve",
    "promotion:submit",
    "promotion:approve",
    "tournament:manage",
    "tournament:score",
    "affiliation:approve",
  ],
  FEDERATION_ADMIN: [
    "content:manage",
    "league:manage",
    "club:manage",
    "athlete:read",
    "athlete:write",
    "insurance:submit",
    "insurance:approve",
    "promotion:submit",
    "promotion:approve",
    "tournament:manage",
    "affiliation:approve",
  ],
  // Strictly read-only: league admins view their league's clubs/athletes only.
  LEAGUE_ADMIN: ["athlete:read"],
  CLUB_ADMIN: [
    "club:manage",
    "athlete:read",
    "athlete:write",
    "insurance:submit",
    "promotion:submit",
  ],
  REFEREE: ["athlete:read", "tournament:score"],
};

export function permissionsFor(role: UserRole): Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function can(role: UserRole, permission: Permission): boolean {
  return permissionsFor(role).includes(permission);
}

/** Federation staff see and manage everything (no league/club scope). */
export function isFederationStaff(user: JWTPayload): boolean {
  return user.role === "SUPER_ADMIN" || user.role === "FEDERATION_ADMIN";
}

/**
 * READ scope for a club's data (athletes, insurance, history). Federation staff
 * see all; a LEAGUE_ADMIN sees clubs of their league (read-only); a CLUB_ADMIN
 * sees only their own club. Use canAccessClub for anything that writes.
 */
export function canReadClub(user: JWTPayload, club: { id: string; leagueId: string }): boolean {
  if (isFederationStaff(user)) return true;
  if (user.role === "LEAGUE_ADMIN") return !!user.leagueId && user.leagueId === club.leagueId;
  if (user.role === "CLUB_ADMIN") return user.clubId === club.id;
  return false;
}

/** True if the user may WRITE resources belonging to `clubId`. */
export function canAccessClub(user: JWTPayload, clubId: string): boolean {
  if (user.role === "SUPER_ADMIN" || user.role === "FEDERATION_ADMIN") return true;
  if (user.role === "CLUB_ADMIN") return user.clubId === clubId;
  return false;
}

/** True if the user may act on resources belonging to `leagueId`. */
export function canAccessLeague(user: JWTPayload, leagueId: string): boolean {
  if (user.role === "SUPER_ADMIN" || user.role === "FEDERATION_ADMIN") return true;
  if (user.role === "LEAGUE_ADMIN") return user.leagueId === leagueId;
  return false;
}
