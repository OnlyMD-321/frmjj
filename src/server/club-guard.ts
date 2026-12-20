import { TRPCError } from "@trpc/server";
import type { Prisma } from "@prisma/client";

/**
 * Rule (confirmed 2026-12-12): only a club whose affiliation is APPROVED for
 * the active season may add athletes, request licences or request transfers.
 * Returns the active season.
 */
export async function assertClubApproved(db: Prisma.TransactionClient, clubId: string) {
  const season = await db.season.findFirst({ where: { isActive: true } });
  if (!season) throw new TRPCError({ code: "BAD_REQUEST", message: "No active season set" });
  const row = await db.clubSeasonAffiliation.findUnique({
    where: { clubId_seasonId: { clubId, seasonId: season.id } },
  });
  if (row?.status !== "APPROVED") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message:
        row?.status === "SUSPENDED"
          ? "Your club is suspended for this season"
          : `Your club is not affiliated for season ${season.name} — contact the federation`,
    });
  }
  return season;
}

/** Normalised "first|last" key for name matching (case/space-insensitive). */
export function nameKey(firstName: string, lastName: string): string {
  const n = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
  return `${n(firstName)}|${n(lastName)}`;
}
