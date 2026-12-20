/**
 * Derived affiliation / licence statuses (business rules confirmed 2026-12-12).
 *
 * Club, for the ACTIVE season:
 *   APPROVED / SUSPENDED → the stored ClubSeasonAffiliation row
 *   EXPIRED              → no row (every club expires when a new season starts)
 *
 * Athlete:
 *   SUSPENDED → an AthleteSuspension covers today (ends automatically)
 *   ACTIVE    → licence ACTIVE for the active season
 *   INACTIVE  → anything else (incl. a licence still REQUESTED)
 */

export type ClubStatus = "APPROVED" | "SUSPENDED" | "EXPIRED";
export type AthleteStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";

export function clubStatusOf(
  affiliation: { status: "APPROVED" | "SUSPENDED" } | null | undefined,
): ClubStatus {
  return affiliation?.status ?? "EXPIRED";
}

/** Start of today (server local time) — suspensions are day-granular. */
export function startOfToday(now = new Date()): Date {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Prisma filter for suspensions that cover today. */
export function activeSuspensionWhere(now = new Date()) {
  const today = startOfToday(now);
  return { startDate: { lte: now }, endDate: { gte: today } };
}

export function isSuspendedNow(
  suspensions: { startDate: Date; endDate: Date }[],
  now = new Date(),
): boolean {
  const today = startOfToday(now);
  return suspensions.some((s) => s.startDate <= now && s.endDate >= today);
}

export function athleteStatusOf(
  seasonLicense: { status: "REQUESTED" | "ACTIVE" } | null | undefined,
  suspensions: { startDate: Date; endDate: Date }[],
  now = new Date(),
): AthleteStatus {
  if (isSuspendedNow(suspensions, now)) return "SUSPENDED";
  return seasonLicense?.status === "ACTIVE" ? "ACTIVE" : "INACTIVE";
}

/** "FRMJJ-0007" from a counter value. */
export function formatLicenseNo(n: number): string {
  return `FRMJJ-${String(n).padStart(4, "0")}`;
}
