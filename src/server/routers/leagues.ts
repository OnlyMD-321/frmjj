import { z } from "zod";
import { router, publicProcedure, permissionProcedure } from "../trpc";

const localeEnum = z.enum(["FR", "AR", "EN"]);

export const leaguesRouter = router({
  /** Public: list active leagues for the leagues index / portal switcher. */
  list: publicProcedure.query(({ ctx }) =>
    ctx.prisma.league.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      include: { translations: true, _count: { select: { clubs: true } } },
    }),
  ),

  /** Public: a single league portal by slug, with localized content. */
  bySlug: publicProcedure
    .input(z.object({ slug: z.string() }))
    .query(({ ctx, input }) =>
      ctx.prisma.league.findUnique({
        where: { slug: input.slug },
        include: {
          translations: true,
          clubs: { where: { isActive: true }, orderBy: { name: "asc" } },
        },
      }),
    ),

  upsert: permissionProcedure("league:manage")
    .input(
      z.object({
        id: z.string().optional(),
        slug: z.string().min(2),
        name: z.string().min(2),
        region: z.string().optional(),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        address: z.string().optional(),
        translations: z
          .array(
            z.object({
              locale: localeEnum,
              displayName: z.string(),
              description: z.string().optional(),
              history: z.string().optional(),
            }),
          )
          .optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, translations, ...data } = input;
      const league = id
        ? await ctx.prisma.league.update({ where: { id }, data })
        : await ctx.prisma.league.create({ data });

      if (translations) {
        await Promise.all(
          translations.map((t) =>
            ctx.prisma.leagueTranslation.upsert({
              where: { leagueId_locale: { leagueId: league.id, locale: t.locale } },
              create: { leagueId: league.id, ...t },
              update: t,
            }),
          ),
        );
      }
      return league;
    }),
});
