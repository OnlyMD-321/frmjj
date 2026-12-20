import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../trpc";
import { isFederationStaff } from "@/lib/rbac";

export const statsRouter = router({
  /** Headline counts for the admin dashboard (federation staff only). */
  dashboard: protectedProcedure.query(async ({ ctx }) => {
    if (!isFederationStaff(ctx.user)) throw new TRPCError({ code: "FORBIDDEN" });
    const [athletes, clubs, leagues, pendingPromotions, pendingInsurance, tournaments] =
      await Promise.all([
        ctx.prisma.athlete.count(),
        ctx.prisma.club.count(),
        ctx.prisma.league.count(),
        ctx.prisma.beltPromotion.count({ where: { status: "PENDING" } }),
        ctx.prisma.insurance.count({ where: { status: "PENDING" } }),
        ctx.prisma.tournament.count({ where: { status: { not: "DRAFT" } } }),
      ]);
    return { athletes, clubs, leagues, pendingPromotions, pendingInsurance, tournaments };
  }),
});
