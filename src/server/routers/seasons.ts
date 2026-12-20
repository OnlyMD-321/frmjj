import { z } from "zod";
import { router, protectedProcedure, permissionProcedure } from "../trpc";

export const seasonsRouter = router({
  list: protectedProcedure.query(({ ctx }) =>
    ctx.prisma.season.findMany({ orderBy: { startDate: "desc" } }),
  ),

  active: protectedProcedure.query(({ ctx }) =>
    ctx.prisma.season.findFirst({ where: { isActive: true } }),
  ),

  /** Create a season and (optionally) make it the single active one. */
  create: permissionProcedure("federation:manage")
    .input(
      z.object({
        name: z.string().min(4),
        startDate: z.coerce.date(),
        endDate: z.coerce.date(),
        makeActive: z.boolean().default(false),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { makeActive, ...data } = input;
      return ctx.prisma.$transaction(async (tx) => {
        if (makeActive) {
          await tx.season.updateMany({ data: { isActive: false }, where: { isActive: true } });
        }
        return tx.season.create({ data: { ...data, isActive: makeActive } });
      });
    }),
});
