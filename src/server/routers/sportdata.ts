import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../trpc";
import { canReadClub, isFederationStaff } from "@/lib/rbac";

/**
 * Sportdata register: public JJIF profiles of Moroccan competitors
 * (prisma/data/sportdata-mar.json). Clubs search it to add an athlete who is
 * not yet in any club; the athlete is then created through athletes.create
 * with `sportdataProfileId` (inactive until the federation approves the
 * licence). Results are shown to the club and the federation only.
 */

export interface SportdataResult {
  date: string;
  event: string;
  hostCountry: string | null;
  eventType: string;
  category: string;
  rank: number | null;
  wins: number | null;
  partner?: string; // Duo / Show only: the other member of the pair
  eventId?: number; // Duo / Show only: Sportdata event id
}

const asResults = (json: unknown) =>
  Array.isArray(json) ? (json as SportdataResult[]) : [];

function medalCounts(results: SportdataResult[]) {
  return {
    gold: results.filter((r) => r.rank === 1).length,
    silver: results.filter((r) => r.rank === 2).length,
    bronze: results.filter((r) => r.rank === 3).length,
  };
}

/** Club admins (to add athletes) and federation staff. */
const registerProcedure = protectedProcedure.use(({ ctx, next }) => {
  const clubAdmin = ctx.user.role === "CLUB_ADMIN" && !!ctx.user.clubId;
  if (!clubAdmin && !isFederationStaff(ctx.user)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Sportdata register: clubs and federation only",
    });
  }
  return next();
});

export const sportdataRouter = router({
  /** Name search; every word typed must appear in the name. */
  search: registerProcedure
    .input(z.object({ query: z.string().trim().min(2).max(80) }))
    .query(async ({ ctx, input }) => {
      const words = input.query
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .split(/[^A-Z]+/)
        .filter((w) => w.length > 0);
      if (words.length === 0) return [];
      const profiles = await ctx.prisma.sportdataProfile.findMany({
        where: { AND: words.map((w) => ({ nameKey: { contains: w } })) },
        orderBy: { fullName: "asc" },
        take: 25,
        include: {
          athlete: {
            select: {
              id: true,
              clubId: true,
              firstName: true,
              lastName: true,
              club: {
                select: { name: true, league: { select: { name: true } } },
              },
            },
          },
        },
      });
      return profiles.map((p) => {
        const results = asResults(p.results);
        const a = p.athlete;
        return {
          id: p.id,
          fullName: p.fullName,
          firstName: p.firstName,
          lastName: p.lastName,
          gender: p.gender,
          events: results.length,
          lastEventDate: results[0]?.date ?? null,
          medals: medalCounts(results),
          retiredAs: p.retiredAs,
          status: !a
            ? p.retiredAs
              ? ("retired" as const)
              : ("free" as const)
            : a.clubId === ctx.user.clubId
              ? ("yourClub" as const)
              : ("otherClub" as const),
          athlete: a
            ? {
                id: a.id,
                name: `${a.firstName} ${a.lastName}`,
                club: a.club.name,
                league: a.club.league.name,
              }
            : null,
        };
      });
    }),

  /** Results of one register entry (public data; for the "add" preview). */
  profileResults: registerProcedure
    .input(z.object({ profileId: z.string() }))
    .query(async ({ ctx, input }) => {
      const p = await ctx.prisma.sportdataProfile.findUnique({
        where: { id: input.profileId },
      });
      if (!p) throw new TRPCError({ code: "NOT_FOUND" });
      return {
        fullName: p.fullName,
        sportdataIds: p.sportdataIds,
        results: asResults(p.results),
      };
    }),

  /** Results of an athlete already added from the register (club / league / federation). */
  forAthlete: protectedProcedure
    .input(z.object({ athleteId: z.string() }))
    .query(async ({ ctx, input }) => {
      const athlete = await ctx.prisma.athlete.findUnique({
        where: { id: input.athleteId },
        select: {
          club: { select: { id: true, leagueId: true } },
          sportdataProfile: {
            select: { fullName: true, sportdataIds: true, results: true },
          },
        },
      });
      if (!athlete) throw new TRPCError({ code: "NOT_FOUND" });
      if (!canReadClub(ctx.user, athlete.club))
        throw new TRPCError({ code: "FORBIDDEN" });
      const p = athlete.sportdataProfile;
      return p
        ? {
            fullName: p.fullName,
            sportdataIds: p.sportdataIds,
            results: asResults(p.results),
          }
        : null;
    }),
});
