import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, permissionProcedure } from "../trpc";
import { canAccessClub } from "@/lib/rbac";
import { BELT_VALUES } from "@/lib/belt-values";

const beltEnum = z.enum(BELT_VALUES);

export const gradingRouter = router({
  /** Club submits a (typically lower-belt) promotion for federation review. */
  submitPromotion: permissionProcedure("promotion:submit")
    .input(
      z.object({
        athleteId: z.string(),
        toBelt: beltEnum,
        documentUrl: z.string().url().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const athlete = await ctx.prisma.athlete.findUnique({ where: { id: input.athleteId } });
      if (!athlete) throw new TRPCError({ code: "NOT_FOUND" });
      if (!canAccessClub(ctx.user, athlete.clubId)) throw new TRPCError({ code: "FORBIDDEN" });

      return ctx.prisma.beltPromotion.create({
        data: {
          athleteId: athlete.id,
          fromBelt: athlete.currentBelt,
          toBelt: input.toBelt,
          documentUrl: input.documentUrl,
          submittedBy: ctx.user.userId,
          status: "PENDING",
        },
      });
    }),

  /** Federation validates or rejects a promotion; on approval the athlete's
   *  denormalized current belt is updated atomically. */
  reviewPromotion: permissionProcedure("promotion:approve")
    .input(
      z.object({
        id: z.string(),
        decision: z.enum(["APPROVED", "REJECTED"]),
        note: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const promotion = await ctx.prisma.beltPromotion.findUnique({ where: { id: input.id } });
      if (!promotion) throw new TRPCError({ code: "NOT_FOUND" });

      return ctx.prisma.$transaction(async (tx) => {
        // Only a PENDING promotion can be decided (atomic: a second review of
        // the same request finds count 0 and is refused).
        const { count } = await tx.beltPromotion.updateMany({
          where: { id: promotion.id, status: "PENDING" },
          data: {
            status: input.decision,
            reviewedById: ctx.user.userId,
            reviewedAt: new Date(),
            reviewNote: input.note,
            promotedAt: input.decision === "APPROVED" ? new Date() : null,
          },
        });
        if (count === 0) {
          throw new TRPCError({ code: "CONFLICT", message: "This promotion was already reviewed" });
        }
        if (input.decision === "APPROVED") {
          await tx.athlete.update({
            where: { id: promotion.athleteId },
            data: { currentBelt: promotion.toBelt },
          });
        }
        return tx.beltPromotion.findUniqueOrThrow({ where: { id: promotion.id } });
      });
    }),

  /** Schedule a Black-belt (Dan) examination with its documentation dossier. */
  scheduleDanExam: permissionProcedure("promotion:approve")
    .input(
      z.object({
        athleteId: z.string(),
        targetBelt: beltEnum,
        scheduledAt: z.coerce.date(),
        location: z.string().optional(),
        juryPresident: z.string().optional(),
        dossierUrl: z.string().url().optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.prisma.danExam.create({ data: { ...input, status: "SCHEDULED" } }),
    ),

  pendingPromotions: permissionProcedure("promotion:approve").query(({ ctx }) =>
    ctx.prisma.beltPromotion.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: { athlete: { include: { club: { select: { name: true } } } } },
    }),
  ),
});
