import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../trpc";
import { athleteStatusOf, clubStatusOf, activeSuspensionWhere } from "@/lib/status";

/**
 * League portal (LEAGUE_ADMIN, READ-ONLY — rule confirmed 2026-12-12): the
 * league's clubs with their affiliation status for the active season, and each
 * club's athletes with their licence status. No mutations here.
 */
const leagueProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "LEAGUE_ADMIN" || !ctx.user.leagueId) {
    throw new TRPCError({ code: "FORBIDDEN", message: "League portal only" });
  }
  return next({ ctx: { ...ctx, leagueId: ctx.user.leagueId } });
});

export const leagueRouter = router({
  overview: leagueProcedure.query(async ({ ctx }) => {
    const season = await ctx.prisma.season.findFirst({ where: { isActive: true } });
    const seasonId = season?.id ?? "__none__";
    const league = await ctx.prisma.league.findUniqueOrThrow({
      where: { id: ctx.leagueId },
      include: {
        clubs: {
          where: { isActive: true },
          orderBy: { name: "asc" },
          include: {
            seasonAffiliations: { where: { seasonId }, select: { status: true } },
            athletes: {
              select: {
                licenses: { where: { seasonId }, select: { status: true } },
                suspensions: { where: activeSuspensionWhere(), select: { startDate: true, endDate: true } },
              },
            },
          },
        },
      },
    });
    const clubs = league.clubs.map((c) => {
      const counts = { ACTIVE: 0, INACTIVE: 0, SUSPENDED: 0 };
      for (const a of c.athletes) counts[athleteStatusOf(a.licenses[0], a.suspensions)]++;
      return {
        id: c.id,
        name: c.name,
        city: c.city,
        status: clubStatusOf(c.seasonAffiliations[0]),
        athleteCount: c.athletes.length,
        ...counts,
      };
    });
    return { season, league: { id: league.id, name: league.name, region: league.region }, clubs };
  }),

  clubDetail: leagueProcedure.input(z.object({ clubId: z.string() })).query(async ({ ctx, input }) => {
    const season = await ctx.prisma.season.findFirst({ where: { isActive: true } });
    const seasonId = season?.id ?? "__none__";
    const club = await ctx.prisma.club.findUnique({
      where: { id: input.clubId },
      include: {
        seasonAffiliations: { where: { seasonId }, select: { status: true } },
        athletes: {
          orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
          select: {
            id: true,
            firstName: true,
            lastName: true,
            dateOfBirth: true,
            licenseNo: true,
            gradingSystem: true,
            currentBelt: true,
            licenses: { where: { seasonId }, select: { status: true } },
            suspensions: { where: activeSuspensionWhere(), select: { startDate: true, endDate: true } },
          },
        },
      },
    });
    if (!club) throw new TRPCError({ code: "NOT_FOUND" });
    if (club.leagueId !== ctx.leagueId) throw new TRPCError({ code: "FORBIDDEN" });
    return {
      season,
      club: { id: club.id, name: club.name, city: club.city },
      clubStatus: clubStatusOf(club.seasonAffiliations[0]),
      athletes: club.athletes.map(({ licenses, suspensions, ...a }) => ({
        ...a,
        status: athleteStatusOf(licenses[0], suspensions),
        licenseRequested: licenses[0]?.status === "REQUESTED",
      })),
    };
  }),
});
