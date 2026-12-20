import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure, permissionProcedure } from "../trpc";
import { canAccessClub, canReadClub } from "@/lib/rbac";
import type { Context } from "../trpc";

/** Throws unless the caller may read this athlete's club data. */
async function assertCanReadAthlete(ctx: Context & { user: NonNullable<Context["user"]> }, athleteId: string) {
  const athlete = await ctx.prisma.athlete.findUnique({
    where: { id: athleteId },
    select: { club: { select: { id: true, leagueId: true } } },
  });
  if (!athlete) throw new TRPCError({ code: "NOT_FOUND" });
  if (!canReadClub(ctx.user, athlete.club)) throw new TRPCError({ code: "FORBIDDEN" });
}

export const insuranceRouter = router({
  /** Real-time status for an athlete: the row for the active season, if any. */
  statusForAthlete: protectedProcedure
    .input(z.object({ athleteId: z.string() }))
    .query(async ({ ctx, input }) => {
      await assertCanReadAthlete(ctx, input.athleteId);
      const activeSeason = await ctx.prisma.season.findFirst({ where: { isActive: true } });
      if (!activeSeason) return { status: "NO_ACTIVE_SEASON" as const };
      const insurance = await ctx.prisma.insurance.findUnique({
        where: { athleteId_seasonId: { athleteId: input.athleteId, seasonId: activeSeason.id } },
      });
      return {
        status: insurance?.status ?? ("NONE" as const),
        insurance,
        season: activeSeason,
      };
    }),

  /** Immutable historical ledger of all insurance records for an athlete. */
  ledger: protectedProcedure
    .input(z.object({ athleteId: z.string() }))
    .query(async ({ ctx, input }) => {
      await assertCanReadAthlete(ctx, input.athleteId);
      return ctx.prisma.insurance.findMany({
        where: { athleteId: input.athleteId },
        orderBy: { startDate: "desc" },
        include: { season: true },
      });
    }),

  /** Club submits an annual insurance renewal for federation approval. */
  submit: permissionProcedure("insurance:submit")
    .input(z.object({ athleteId: z.string(), seasonId: z.string(), amount: z.number().positive() }))
    .mutation(async ({ ctx, input }) => {
      const athlete = await ctx.prisma.athlete.findUnique({ where: { id: input.athleteId } });
      if (!athlete) throw new TRPCError({ code: "NOT_FOUND" });
      if (!canAccessClub(ctx.user, athlete.clubId)) throw new TRPCError({ code: "FORBIDDEN" });

      const season = await ctx.prisma.season.findUniqueOrThrow({ where: { id: input.seasonId } });
      return ctx.prisma.insurance.upsert({
        where: { athleteId_seasonId: { athleteId: input.athleteId, seasonId: input.seasonId } },
        create: {
          athleteId: input.athleteId,
          seasonId: input.seasonId,
          amount: input.amount,
          status: "PENDING",
          startDate: season.startDate,
          expiresAt: season.endDate,
          submittedBy: ctx.user.userId,
        },
        update: { amount: input.amount, status: "PENDING", submittedBy: ctx.user.userId },
      });
    }),

  /**
   * Direct renewal: activate an athlete's insurance for the active season in one
   * step (no submit→approve workflow). Idempotent per athlete/season.
   */
  renew: permissionProcedure("insurance:approve")
    .input(z.object({ athleteId: z.string(), amount: z.number().positive().default(150) }))
    .mutation(async ({ ctx, input }) => {
      const season = await ctx.prisma.season.findFirst({ where: { isActive: true } });
      if (!season) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "No active season set" });
      }
      return ctx.prisma.insurance.upsert({
        where: { athleteId_seasonId: { athleteId: input.athleteId, seasonId: season.id } },
        create: {
          athleteId: input.athleteId,
          seasonId: season.id,
          status: "ACTIVE",
          amount: input.amount,
          startDate: season.startDate,
          expiresAt: season.endDate,
          paidAt: new Date(),
          approvedBy: ctx.user.userId,
        },
        update: {
          status: "ACTIVE",
          paidAt: new Date(),
          expiresAt: season.endDate,
          approvedBy: ctx.user.userId,
        },
      });
    }),

  /** Federation queue: insurance renewals awaiting approval. */
  pendingApprovals: permissionProcedure("insurance:approve").query(({ ctx }) =>
    ctx.prisma.insurance.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: {
        season: { select: { name: true } },
        athlete: {
          select: {
            firstName: true,
            lastName: true,
            licenseNo: true,
            club: { select: { name: true } },
          },
        },
      },
    }),
  ),

  /** Federation approves a renewal, activating coverage. */
  approve: permissionProcedure("insurance:approve")
    .input(z.object({ id: z.string(), policyNo: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      // Only a PENDING renewal can be approved (atomic guard against double
      // approval or approving a cancelled/expired row).
      const { count } = await ctx.prisma.insurance.updateMany({
        where: { id: input.id, status: "PENDING" },
        data: {
          status: "ACTIVE",
          paidAt: new Date(),
          policyNo: input.policyNo,
          approvedBy: ctx.user.userId,
        },
      });
      if (count === 0) {
        throw new TRPCError({ code: "CONFLICT", message: "This renewal is no longer pending" });
      }
      return ctx.prisma.insurance.findUniqueOrThrow({ where: { id: input.id } });
    }),
});
