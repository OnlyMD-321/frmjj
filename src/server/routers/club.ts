import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../trpc";
import { assertClubApproved, nameKey } from "../club-guard";
import { athleteStatusOf, clubStatusOf, activeSuspensionWhere } from "@/lib/status";

/**
 * Club portal (CLUB_ADMIN, scoped to their own club). Business rules confirmed
 * 2026-12-12: only an APPROVED club may add athletes, request licences or
 * request transfers; licences are requested by the club every season.
 */
const clubProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "CLUB_ADMIN" || !ctx.user.clubId) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Club portal only" });
  }
  return next({ ctx: { ...ctx, clubId: ctx.user.clubId } });
});

export const clubRouter = router({
  /** The club, its season status, and every athlete with their status. */
  overview: clubProcedure.query(async ({ ctx }) => {
    const season = await ctx.prisma.season.findFirst({ where: { isActive: true } });
    const seasonId = season?.id ?? "__none__";
    const club = await ctx.prisma.club.findUniqueOrThrow({
      where: { id: ctx.clubId },
      include: {
        league: { select: { name: true } },
        seasonAffiliations: { where: { seasonId }, select: { status: true, note: true } },
        athletes: {
          orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
          include: {
            licenses: { where: { seasonId }, select: { status: true } },
            suspensions: { where: activeSuspensionWhere(), select: { startDate: true, endDate: true } },
            sportdataProfile: { select: { id: true } },
          },
        },
      },
    });
    const transfers = await ctx.prisma.transferRequest.findMany({
      where: { toClubId: ctx.clubId },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        athlete: { select: { firstName: true, lastName: true } },
        fromClub: { select: { name: true } },
      },
    });
    return {
      season,
      club: { id: club.id, name: club.name, city: club.city, league: club.league.name },
      clubStatus: clubStatusOf(club.seasonAffiliations[0]),
      suspensionNote: club.seasonAffiliations[0]?.note ?? null,
      athletes: club.athletes.map((a) => ({
        id: a.id,
        firstName: a.firstName,
        lastName: a.lastName,
        dateOfBirth: a.dateOfBirth,
        licenseNo: a.licenseNo,
        gradingSystem: a.gradingSystem,
        currentBelt: a.currentBelt,
        status: athleteStatusOf(a.licenses[0], a.suspensions),
        licenseRequested: a.licenses[0]?.status === "REQUESTED",
        hasSeasonLicense: !!a.licenses[0],
        fromSportdata: !!a.sportdataProfile,
      })),
      transfers: transfers.map((t) => ({
        id: t.id,
        status: t.status,
        createdAt: t.createdAt,
        athlete: `${t.athlete.firstName} ${t.athlete.lastName}`,
        fromClub: t.fromClub.name,
      })),
    };
  }),

  /**
   * Same-name athletes already affiliated to OTHER clubs, for each name given.
   * Shown to the club so it can ask for a transfer instead of creating a
   * duplicate. Returns one list per input row (same order).
   */
  findMatches: clubProcedure
    .input(
      z.object({
        people: z
          .array(z.object({ firstName: z.string().min(1), lastName: z.string().min(1) }))
          .min(1)
          .max(500),
      }),
    )
    .query(async ({ ctx, input }) => {
      const found = await ctx.prisma.athlete.findMany({
        where: {
          clubId: { not: ctx.clubId },
          OR: input.people.map((p) => ({
            firstName: { equals: p.firstName.trim(), mode: "insensitive" as const },
            lastName: { equals: p.lastName.trim(), mode: "insensitive" as const },
          })),
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          dateOfBirth: true,
          club: { select: { name: true, league: { select: { name: true } } } },
        },
        take: 2000,
      });
      const byKey = new Map<string, typeof found>();
      for (const a of found) {
        const k = nameKey(a.firstName, a.lastName);
        byKey.set(k, [...(byKey.get(k) ?? []), a]);
      }
      return input.people.map((p) =>
        (byKey.get(nameKey(p.firstName, p.lastName)) ?? []).map((a) => ({
          id: a.id,
          firstName: a.firstName,
          lastName: a.lastName,
          birthYear: a.dateOfBirth.getUTCFullYear(),
          club: a.club.name,
          league: a.club.league.name,
        })),
      );
    }),

  /** Request this season's licence for athletes of the club (skips athletes
   *  that already have a licence row for the season). */
  requestLicenses: clubProcedure
    .input(z.object({ athleteIds: z.array(z.string()).min(1).max(500) }))
    .mutation(async ({ ctx, input }) =>
      ctx.prisma.$transaction(async (tx) => {
        const season = await assertClubApproved(tx, ctx.clubId);
        const athletes = await tx.athlete.findMany({
          where: { id: { in: input.athleteIds }, clubId: ctx.clubId },
          select: { id: true, licenses: { where: { seasonId: season.id }, select: { id: true } } },
        });
        if (athletes.length !== new Set(input.athleteIds).size) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Some athletes are not in your club" });
        }
        const toCreate = athletes.filter((a) => a.licenses.length === 0);
        await tx.athleteLicense.createMany({
          data: toCreate.map((a) => ({
            athleteId: a.id,
            seasonId: season.id,
            clubId: ctx.clubId,
            requestedById: ctx.user.userId,
          })),
        });
        return { requested: toCreate.length, skipped: athletes.length - toCreate.length };
      }),
    ),

  /** Ask the federation to transfer an athlete from another club to this one. */
  requestTransfer: clubProcedure
    .input(z.object({ athleteId: z.string() }))
    .mutation(async ({ ctx, input }) =>
      ctx.prisma.$transaction(async (tx) => {
        await assertClubApproved(tx, ctx.clubId);
        const athlete = await tx.athlete.findUnique({ where: { id: input.athleteId } });
        if (!athlete) throw new TRPCError({ code: "NOT_FOUND" });
        if (athlete.clubId === ctx.clubId) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "This athlete is already in your club" });
        }
        const existing = await tx.transferRequest.findFirst({
          where: { athleteId: athlete.id, toClubId: ctx.clubId, status: "PENDING" },
        });
        if (existing) {
          throw new TRPCError({ code: "CONFLICT", message: "A transfer request for this athlete is already pending" });
        }
        const t = await tx.transferRequest.create({
          data: {
            athleteId: athlete.id,
            fromClubId: athlete.clubId,
            toClubId: ctx.clubId,
            requestedById: ctx.user.userId,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: ctx.user.userId,
            action: "transfer.request",
            entityType: "Athlete",
            entityId: athlete.id,
            metadata: { transferId: t.id, fromClubId: athlete.clubId, toClubId: ctx.clubId },
          },
        });
        return { id: t.id };
      }),
    ),
});
