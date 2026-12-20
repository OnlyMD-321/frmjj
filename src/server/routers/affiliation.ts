import { z } from "zod";
import { TRPCError } from "@trpc/server";
import type { Prisma } from "@prisma/client";
import { router, permissionProcedure } from "../trpc";
import { clubStatusOf, formatLicenseNo, startOfToday } from "@/lib/status";

/**
 * Federation workflows (approval is federation-only, confirmed 2026-12-12):
 *  - club affiliation per season (approve after payment / suspend / lift)
 *  - athlete licence requests (approve → ACTIVE, assigns FRMJJ-#### once)
 *  - athlete suspensions (until an end date, then automatic return)
 *  - transfer requests (approve → athlete + current licence move to new club)
 */

const approver = permissionProcedure("affiliation:approve");

async function activeSeasonOrThrow(db: Prisma.TransactionClient) {
  const season = await db.season.findFirst({ where: { isActive: true } });
  if (!season) throw new TRPCError({ code: "BAD_REQUEST", message: "No active season set" });
  return season;
}

function audit(
  db: Prisma.TransactionClient,
  actorId: string,
  action: string,
  entityType: string,
  entityId: string,
  metadata: Prisma.InputJsonValue = {},
) {
  return db.auditLog.create({ data: { actorId, action, entityType, entityId, metadata } });
}

export const affiliationRouter = router({
  /** Counts for the federation dashboard / menu badges. */
  pendingCounts: approver.query(async ({ ctx }) => {
    const season = await ctx.prisma.season.findFirst({ where: { isActive: true } });
    const [licenses, transfers] = await Promise.all([
      season
        ? ctx.prisma.athleteLicense.count({ where: { seasonId: season.id, status: "REQUESTED" } })
        : 0,
      ctx.prisma.transferRequest.count({ where: { status: "PENDING" } }),
    ]);
    return { licenses, transfers };
  }),

  // -------------------------------------------------------------------------
  // Club affiliation (per season)
  // -------------------------------------------------------------------------

  /** Every active club with its affiliation status for the active season. */
  clubs: approver.query(async ({ ctx }) => {
    const season = await ctx.prisma.season.findFirst({ where: { isActive: true } });
    const clubs = await ctx.prisma.club.findMany({
      where: { isActive: true, league: { isActive: true } },
      orderBy: [{ league: { name: "asc" } }, { name: "asc" }],
      include: {
        league: { select: { id: true, name: true } },
        seasonAffiliations: { where: { seasonId: season?.id ?? "__none__" } },
        _count: { select: { athletes: true } },
      },
    });
    return {
      season,
      clubs: clubs.map((c) => {
        const row = c.seasonAffiliations[0];
        return {
          id: c.id,
          name: c.name,
          city: c.city,
          league: c.league,
          athleteCount: c._count.athletes,
          status: clubStatusOf(row),
          approvedAt: row?.approvedAt ?? null,
          note: row?.note ?? null,
        };
      }),
    };
  }),

  /** Approve a club for the active season (fee received), or lift a suspension. */
  approveClub: approver
    .input(z.object({ clubId: z.string() }))
    .mutation(({ ctx, input }) =>
      ctx.prisma.$transaction(async (tx) => {
        const season = await activeSeasonOrThrow(tx);
        const club = await tx.club.findUnique({ where: { id: input.clubId } });
        if (!club) throw new TRPCError({ code: "NOT_FOUND" });
        const row = await tx.clubSeasonAffiliation.upsert({
          where: { clubId_seasonId: { clubId: club.id, seasonId: season.id } },
          create: {
            clubId: club.id,
            seasonId: season.id,
            status: "APPROVED",
            approvedById: ctx.user.userId,
            approvedAt: new Date(),
          },
          update: { status: "APPROVED", approvedById: ctx.user.userId, approvedAt: new Date(), note: null },
        });
        await audit(tx, ctx.user.userId, "club.affiliation.approve", "Club", club.id, { season: season.name });
        return row;
      }),
    ),

  /** Suspend a club that is approved for the active season. */
  suspendClub: approver
    .input(z.object({ clubId: z.string(), note: z.string().max(500).optional() }))
    .mutation(({ ctx, input }) =>
      ctx.prisma.$transaction(async (tx) => {
        const season = await activeSeasonOrThrow(tx);
        const { count } = await tx.clubSeasonAffiliation.updateMany({
          where: { clubId: input.clubId, seasonId: season.id, status: "APPROVED" },
          data: { status: "SUSPENDED", note: input.note ?? null },
        });
        if (count === 0) {
          throw new TRPCError({ code: "CONFLICT", message: "Only a club approved for this season can be suspended" });
        }
        await audit(tx, ctx.user.userId, "club.affiliation.suspend", "Club", input.clubId, {
          season: season.name,
          note: input.note ?? null,
        });
        return { ok: true };
      }),
    ),

  // -------------------------------------------------------------------------
  // Athlete licences (per season)
  // -------------------------------------------------------------------------

  /** Licence requests awaiting federation approval for the active season. */
  licenseRequests: approver.query(async ({ ctx }) => {
    const season = await ctx.prisma.season.findFirst({ where: { isActive: true } });
    if (!season) return { season: null, requests: [] };
    const requests = await ctx.prisma.athleteLicense.findMany({
      where: { seasonId: season.id, status: "REQUESTED" },
      orderBy: { requestedAt: "asc" },
      include: {
        athlete: {
          select: { id: true, firstName: true, lastName: true, dateOfBirth: true, licenseNo: true },
        },
        club: {
          select: {
            id: true,
            name: true,
            league: { select: { name: true } },
            seasonAffiliations: { where: { seasonId: season.id }, select: { status: true } },
          },
        },
      },
    });
    return {
      season,
      requests: requests.map((r) => ({
        id: r.id,
        requestedAt: r.requestedAt,
        athlete: r.athlete,
        club: { id: r.club.id, name: r.club.name, league: r.club.league.name },
        clubStatus: clubStatusOf(r.club.seasonAffiliations[0]),
      })),
    };
  }),

  /** Approve a licence request. The first approval assigns a FRMJJ-#### number. */
  approveLicense: approver
    .input(z.object({ id: z.string() }))
    .mutation(({ ctx, input }) =>
      ctx.prisma.$transaction(async (tx) => {
        const { count } = await tx.athleteLicense.updateMany({
          where: { id: input.id, status: "REQUESTED" },
          data: { status: "ACTIVE", approvedById: ctx.user.userId, approvedAt: new Date() },
        });
        if (count === 0) {
          throw new TRPCError({ code: "CONFLICT", message: "This request is no longer pending" });
        }
        const lic = await tx.athleteLicense.findUniqueOrThrow({
          where: { id: input.id },
          include: { athlete: { select: { id: true, licenseNo: true } } },
        });
        let licenseNo = lic.athlete.licenseNo;
        if (!licenseNo) {
          const counter = await tx.counter.upsert({
            where: { key: "licenseNo" },
            update: { value: { increment: 1 } },
            create: { key: "licenseNo", value: 1 },
          });
          licenseNo = formatLicenseNo(counter.value);
          await tx.athlete.update({ where: { id: lic.athleteId }, data: { licenseNo } });
        }
        await audit(tx, ctx.user.userId, "license.approve", "Athlete", lic.athleteId, {
          licenseId: lic.id,
          licenseNo,
        });
        return { id: lic.id, licenseNo };
      }),
    ),

  // -------------------------------------------------------------------------
  // Suspensions
  // -------------------------------------------------------------------------

  /** Suspend an athlete from today until `endDate` (inclusive). */
  suspendAthlete: approver
    .input(
      z.object({
        athleteId: z.string(),
        endDate: z.coerce.date(),
        reason: z.string().max(500).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.endDate < startOfToday()) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "End date cannot be in the past" });
      }
      const athlete = await ctx.prisma.athlete.findUnique({ where: { id: input.athleteId } });
      if (!athlete) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.prisma.$transaction(async (tx) => {
        const s = await tx.athleteSuspension.create({
          data: {
            athleteId: athlete.id,
            startDate: new Date(),
            endDate: input.endDate,
            reason: input.reason,
            createdById: ctx.user.userId,
          },
        });
        await audit(tx, ctx.user.userId, "athlete.suspend", "Athlete", athlete.id, {
          endDate: input.endDate.toISOString(),
          reason: input.reason ?? null,
        });
        return s;
      });
    }),

  // -------------------------------------------------------------------------
  // Transfers
  // -------------------------------------------------------------------------

  transferRequests: approver.query(({ ctx }) =>
    ctx.prisma.transferRequest.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: {
        athlete: { select: { id: true, firstName: true, lastName: true, dateOfBirth: true, licenseNo: true } },
        fromClub: { select: { id: true, name: true, league: { select: { name: true } } } },
        toClub: { select: { id: true, name: true, league: { select: { name: true } } } },
      },
    }),
  ),

  /**
   * Approve or reject a transfer. On approval the athlete moves to the new
   * club, the club-history timeline is closed/opened, and the athlete's licence
   * for the active season moves with them (no re-approval).
   */
  reviewTransfer: approver
    .input(
      z.object({
        id: z.string(),
        decision: z.enum(["APPROVED", "REJECTED"]),
        note: z.string().max(500).optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.prisma.$transaction(async (tx) => {
        const t = await tx.transferRequest.findUnique({ where: { id: input.id } });
        if (!t) throw new TRPCError({ code: "NOT_FOUND" });

        const { count } = await tx.transferRequest.updateMany({
          where: { id: t.id, status: "PENDING" },
          data: {
            status: input.decision,
            reviewedById: ctx.user.userId,
            reviewedAt: new Date(),
            note: input.note ?? null,
          },
        });
        if (count === 0) {
          throw new TRPCError({ code: "CONFLICT", message: "This transfer was already reviewed" });
        }

        if (input.decision === "APPROVED") {
          const athlete = await tx.athlete.findUniqueOrThrow({ where: { id: t.athleteId } });
          if (athlete.clubId !== t.fromClubId) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "The athlete is no longer in the club this request was made from",
            });
          }
          const now = new Date();
          await tx.athlete.update({ where: { id: athlete.id }, data: { clubId: t.toClubId } });
          await tx.clubAffiliation.updateMany({
            where: { athleteId: athlete.id, endDate: null },
            data: { endDate: now },
          });
          await tx.clubAffiliation.create({
            data: { athleteId: athlete.id, clubId: t.toClubId, startDate: now, note: "Transfert" },
          });
          const season = await tx.season.findFirst({ where: { isActive: true } });
          if (season) {
            await tx.athleteLicense.updateMany({
              where: { athleteId: athlete.id, seasonId: season.id },
              data: { clubId: t.toClubId },
            });
          }
        }
        await audit(tx, ctx.user.userId, `transfer.${input.decision.toLowerCase()}`, "Athlete", t.athleteId, {
          transferId: t.id,
          fromClubId: t.fromClubId,
          toClubId: t.toClubId,
        });
        return { ok: true };
      }),
    ),
});
