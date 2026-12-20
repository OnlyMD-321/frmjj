import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure, permissionProcedure } from "../trpc";
import { canAccessLeague } from "@/lib/rbac";
import { slugify } from "@/lib/utils";

export const clubsRouter = router({
  /** Public: clubs for a league portal. */
  byLeague: publicProcedure
    .input(z.object({ leagueId: z.string() }))
    .query(({ ctx, input }) =>
      ctx.prisma.club.findMany({
        where: { leagueId: input.leagueId, isActive: true },
        orderBy: { name: "asc" },
      }),
    ),

  /** Clubs the caller may pick from in selects (scoped for league admins). */
  options: protectedProcedure.query(({ ctx }) => {
    const where =
      ctx.user.role === "LEAGUE_ADMIN" && ctx.user.leagueId
        ? { leagueId: ctx.user.leagueId }
        : ctx.user.role === "CLUB_ADMIN" && ctx.user.clubId
          ? { id: ctx.user.clubId }
          : {};
    return ctx.prisma.club.findMany({
      where,
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true, leagueId: true },
    });
  }),

  create: permissionProcedure("league:manage")
    .input(
      z.object({
        name: z.string().min(2),
        leagueId: z.string(),
        city: z.string().optional(),
        email: z.string().email().optional(),
        president: z.string().optional(),
        coach: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!canAccessLeague(ctx.user, input.leagueId)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Cannot add clubs to this league" });
      }
      return ctx.prisma.club.create({
        data: { ...input, slug: `${slugify(input.name)}-${Date.now().toString(36)}` },
      });
    }),
});
