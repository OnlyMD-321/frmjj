import { z } from "zod";
import { router, publicProcedure, permissionProcedure } from "../trpc";
import { slugify } from "@/lib/utils";

const localeEnum = z.enum(["FR", "AR", "EN"]);

export const contentRouter = router({
  /** Public news feed. `leagueId` null => federation-global posts. */
  listPosts: publicProcedure
    .input(
      z.object({
        leagueId: z.string().nullish(),
        limit: z.number().min(1).max(50).default(12),
        cursor: z.string().nullish(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const items = await ctx.prisma.post.findMany({
        where: { status: "PUBLISHED", leagueId: input.leagueId ?? null },
        orderBy: { publishedAt: "desc" },
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
        include: { translations: true, league: { select: { slug: true, name: true } } },
      });
      let nextCursor: string | undefined;
      if (items.length > input.limit) nextCursor = items.pop()!.id;
      return { items, nextCursor };
    }),

  /** Admin: all posts incl. drafts. */
  adminListPosts: permissionProcedure("content:manage").query(({ ctx }) =>
    ctx.prisma.post.findMany({
      orderBy: { createdAt: "desc" },
      include: { translations: true, league: { select: { name: true } } },
    }),
  ),

  postBySlug: publicProcedure
    .input(z.object({ slug: z.string() }))
    .query(({ ctx, input }) =>
      ctx.prisma.post.findUnique({
        where: { slug: input.slug },
        include: { translations: true, author: { select: { name: true } } },
      }),
    ),

  upsertPost: permissionProcedure("content:manage")
    .input(
      z.object({
        id: z.string().optional(),
        slug: z.string().optional(),
        status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
        leagueId: z.string().nullish(),
        coverUrl: z.string().url().optional(),
        translations: z.array(
          z.object({
            locale: localeEnum,
            title: z.string().min(1),
            excerpt: z.string().optional(),
            body: z.string(),
          }),
        ),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const baseTitle = input.translations[0]?.title ?? "post";
      const slug = input.slug ?? `${slugify(baseTitle)}-${Date.now().toString(36)}`;
      const publishedAt = input.status === "PUBLISHED" ? new Date() : null;

      const post = input.id
        ? await ctx.prisma.post.update({
            where: { id: input.id },
            data: { status: input.status, leagueId: input.leagueId ?? null, coverUrl: input.coverUrl, publishedAt },
          })
        : await ctx.prisma.post.create({
            data: {
              slug,
              status: input.status,
              leagueId: input.leagueId ?? null,
              coverUrl: input.coverUrl,
              authorId: ctx.user.userId,
              publishedAt,
            },
          });

      await Promise.all(
        input.translations.map((t) =>
          ctx.prisma.postTranslation.upsert({
            where: { postId_locale: { postId: post.id, locale: t.locale } },
            create: { postId: post.id, ...t },
            update: t,
          }),
        ),
      );
      return post;
    }),
});
