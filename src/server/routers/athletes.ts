import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure, permissionProcedure } from "../trpc";
import type { Prisma } from "@prisma/client";
import type { JWTPayload } from "@/lib/auth";
import { assertClubApproved } from "../club-guard";
import { licenceCheckUrl, qrDataUrl } from "@/lib/qr";
import { canAccessClub, canReadClub, isFederationStaff } from "@/lib/rbac";
import { BELT_VALUES, GRADING_SYSTEM_VALUES } from "@/lib/belt-values";

const beltEnum = z.enum(BELT_VALUES);
const gradingSystemEnum = z.enum(GRADING_SYSTEM_VALUES);

export const athletesRouter = router({
  /** List athletes the caller may see: federation → all, league admin → own
   *  league, club admin → own club, anyone else → none. */
  list: protectedProcedure
    .input(z.object({ clubId: z.string().optional(), query: z.string().optional() }).optional())
    .query(({ ctx, input }) => {
      const u = ctx.user;
      let scope: Prisma.AthleteWhereInput;
      if (isFederationStaff(u)) scope = input?.clubId ? { clubId: input.clubId } : {};
      else if (u.role === "LEAGUE_ADMIN" && u.leagueId)
        scope = { club: { leagueId: u.leagueId }, ...(input?.clubId ? { clubId: input.clubId } : {}) };
      else if (u.role === "CLUB_ADMIN" && u.clubId) scope = { clubId: u.clubId };
      else return [];
      return ctx.prisma.athlete.findMany({
        where: {
          ...scope,
          OR: input?.query
            ? [
                { firstName: { contains: input.query, mode: "insensitive" } },
                { lastName: { contains: input.query, mode: "insensitive" } },
                { licenseNo: { contains: input.query, mode: "insensitive" } },
              ]
            : undefined,
        },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        include: { club: { select: { name: true, slug: true } } },
        take: 100,
      });
    }),

  /** Full master profile with historical timelines. */
  byId: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const athlete = await ctx.prisma.athlete.findUnique({
        where: { id: input.id },
        include: {
          club: true,
          affiliations: { orderBy: { startDate: "desc" }, include: { club: { select: { name: true } } } },
          promotions: { orderBy: { createdAt: "desc" } },
          danExams: { orderBy: { scheduledAt: "desc" } },
          insurances: { orderBy: { startDate: "desc" }, include: { season: true } },
          idCards: { orderBy: { issuedAt: "desc" } },
        },
      });
      if (!athlete) throw new TRPCError({ code: "NOT_FOUND" });
      if (!canReadClub(ctx.user, athlete.club)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      return athlete;
    }),

  /**
   * The athlete's public licence-check QR code (the ONLY way to reach the
   * public check). For the club / federation to print or hand to the athlete.
   * Requires a licence number (assigned on the first approved licence).
   */
  licenceQr: protectedProcedure
    .input(z.object({ athleteId: z.string() }))
    .query(async ({ ctx, input }) => {
      const athlete = await ctx.prisma.athlete.findUnique({
        where: { id: input.athleteId },
        select: { id: true, licenseNo: true, club: { select: { id: true, leagueId: true } } },
      });
      if (!athlete) throw new TRPCError({ code: "NOT_FOUND" });
      if (!canReadClub(ctx.user, athlete.club)) throw new TRPCError({ code: "FORBIDDEN" });
      if (!athlete.licenseNo) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "No licence number yet — approve a licence first" });
      }
      const url = licenceCheckUrl(athlete.id);
      return { url, dataUrl: await qrDataUrl(url), licenseNo: athlete.licenseNo };
    }),

  create: permissionProcedure("athlete:write")
    .input(
      z.object({
        firstName: z.string().min(1),
        lastName: z.string().min(1),
        firstNameAr: z.string().optional(),
        lastNameAr: z.string().optional(),
        dateOfBirth: z.coerce.date(),
        gender: z.enum(["MALE", "FEMALE"]),
        clubId: z.string(),
        gradingSystem: gradingSystemEnum.default("TRADITIONAL"),
        currentBelt: beltEnum.default("WHITE"),
        nationalId: z.string().optional(),
        phone: z.string().optional(),
        email: z.string().email().optional(),
        weight: z.number().positive().optional(),
        /** Added from the Sportdata register: links that entry to the new athlete. */
        sportdataProfileId: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!canAccessClub(ctx.user, input.clubId)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Cannot add athletes to this club" });
      }
      const { sportdataProfileId, ...fields } = input;
      return ctx.prisma.$transaction(async (tx) => {
        const seasonId = await seasonForNewAthletes(tx, ctx.user, input.clubId);
        const athlete = await tx.athlete.create({
          data: {
            ...fields,
            affiliations: { create: { clubId: input.clubId } }, // open current affiliation
            // New athletes are INACTIVE until the federation approves this
            // season's licence, which is requested on creation.
            ...(seasonId && {
              licenses: {
                create: { seasonId, clubId: input.clubId, requestedById: ctx.user.userId },
              },
            }),
          },
        });
        if (sportdataProfileId) {
          // Claim the register entry only if no club has it yet (atomic).
          const claimed = await tx.sportdataProfile.updateMany({
            where: { id: sportdataProfileId, athleteId: null, retiredAs: null },
            data: { athleteId: athlete.id },
          });
          if (claimed.count === 0) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "This Sportdata athlete has already been added to a club. Search again to request a transfer.",
            });
          }
        }
        return athlete;
      });
    }),

  /** Bulk registration for a club (e.g. season roster import). All rows must
   *  target a club the caller can access. */
  createBulk: permissionProcedure("athlete:write")
    .input(
      z.object({
        clubId: z.string(),
        gradingSystem: gradingSystemEnum.default("TRADITIONAL"),
        athletes: z
          .array(
            z.object({
              firstName: z.string().min(1),
              lastName: z.string().min(1),
              dateOfBirth: z.coerce.date(),
              gender: z.enum(["MALE", "FEMALE"]),
              currentBelt: beltEnum.default("WHITE"),
            }),
          )
          .min(1)
          .max(500),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!canAccessClub(ctx.user, input.clubId)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Cannot add athletes to this club" });
      }
      // One transaction: each athlete also gets an opening ClubAffiliation row
      // and this season's licence request (createMany can't nest relations).
      return ctx.prisma.$transaction(
        async (tx) => {
          const seasonId = await seasonForNewAthletes(tx, ctx.user, input.clubId);
          for (const a of input.athletes) {
            await tx.athlete.create({
              data: {
                ...a,
                gradingSystem: input.gradingSystem,
                clubId: input.clubId,
                affiliations: { create: { clubId: input.clubId } },
                ...(seasonId && {
                  licenses: {
                    create: { seasonId, clubId: input.clubId, requestedById: ctx.user.userId },
                  },
                }),
              },
            });
          }
          return { count: input.athletes.length };
        },
        { timeout: 60_000 },
      );
    }),
});

/**
 * Club admins may only add athletes while their club is APPROVED for the
 * active season (returns that season). Federation staff are not blocked; the
 * licence request is still created when a season is active.
 */
async function seasonForNewAthletes(
  tx: Prisma.TransactionClient,
  user: JWTPayload,
  clubId: string,
): Promise<string | null> {
  if (user.role === "CLUB_ADMIN") return (await assertClubApproved(tx, clubId)).id;
  const season = await tx.season.findFirst({ where: { isActive: true }, select: { id: true } });
  return season?.id ?? null;
}
