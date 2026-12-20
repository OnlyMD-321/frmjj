import { z } from "zod";
import { TRPCError } from "@trpc/server";
import type { Prisma } from "@prisma/client";
import { router, publicProcedure, permissionProcedure } from "../trpc";
import type { JWTPayload } from "@/lib/auth";
import { isFederationStaff } from "@/lib/rbac";
import { singleElimination } from "@/lib/brackets";
import { slugify } from "@/lib/utils";
import { BELT_VALUES } from "@/lib/belt-values";

const beltEnum = z.enum(BELT_VALUES);

// ---------------------------------------------------------------------------
// Scope: federation staff manage every tournament; a LEAGUE_ADMIN manages only
// tournaments attached to their own league (regional events).
// ---------------------------------------------------------------------------

function tournamentScope(user: JWTPayload): Prisma.TournamentWhereInput {
  if (isFederationStaff(user)) return {};
  if (user.role === "LEAGUE_ADMIN" && user.leagueId) return { leagueId: user.leagueId };
  return { id: "__none__" };
}

function assertTournamentAccess(user: JWTPayload, tournament: { leagueId: string | null }) {
  if (isFederationStaff(user)) return;
  if (user.role === "LEAGUE_ADMIN" && user.leagueId && tournament.leagueId === user.leagueId) return;
  throw new TRPCError({ code: "FORBIDDEN", message: "Tournament outside your scope" });
}

type Db = Prisma.TransactionClient;

async function loadTournament(db: Db, user: JWTPayload, tournamentId: string) {
  const t = await db.tournament.findUnique({ where: { id: tournamentId } });
  if (!t) throw new TRPCError({ code: "NOT_FOUND" });
  assertTournamentAccess(user, t);
  return t;
}

async function loadDivision(db: Db, user: JWTPayload, divisionId: string) {
  const d = await db.division.findUnique({
    where: { id: divisionId },
    include: { tournament: { select: { leagueId: true } } },
  });
  if (!d) throw new TRPCError({ code: "NOT_FOUND" });
  assertTournamentAccess(user, d.tournament);
  return d;
}

/**
 * Place a winner into the next-round match. Bracket position decides the slot:
 * matches 2k and 2k+1 feed match k, so an even matchNumber fills slot A and an
 * odd one fills slot B (independent of which bout finishes first).
 */
async function advanceWinner(
  db: Db,
  match: { matchNumber: number; nextMatchId: string | null },
  winnerAthleteId: string,
) {
  if (!match.nextMatchId) return;
  await db.match.update({
    where: { id: match.nextMatchId },
    data: match.matchNumber % 2 === 0 ? { athleteAId: winnerAthleteId } : { athleteBId: winnerAthleteId },
  });
}

export const tournamentsRouter = router({
  /** Public listing, filterable by level (REGIONAL / NATIONAL / THRONE_CUP). */
  list: publicProcedure
    .input(
      z
        .object({
          level: z.enum(["REGIONAL", "NATIONAL", "THRONE_CUP", "INTERNATIONAL"]).optional(),
        })
        .optional(),
    )
    .query(({ ctx, input }) =>
      ctx.prisma.tournament.findMany({
        where: { level: input?.level, status: { not: "DRAFT" } },
        orderBy: { startDate: "desc" },
        include: { league: { select: { name: true, slug: true } } },
      }),
    ),

  bySlug: publicProcedure
    .input(z.object({ slug: z.string() }))
    .query(({ ctx, input }) =>
      ctx.prisma.tournament.findUnique({
        where: { slug: input.slug },
        include: {
          season: true,
          league: true,
          divisions: { include: { _count: { select: { registrations: true } } } },
        },
      }),
    ),

  // -------------------------------------------------------------------------
  // Admin management
  // -------------------------------------------------------------------------

  /** Tournaments incl. drafts, limited to the caller's scope. */
  adminList: permissionProcedure("tournament:manage").query(({ ctx }) =>
    ctx.prisma.tournament.findMany({
      where: tournamentScope(ctx.user),
      orderBy: { startDate: "desc" },
      include: { season: { select: { name: true } }, _count: { select: { divisions: true } } },
    }),
  ),

  /** Full tournament with divisions + their registration counts. */
  adminGet: permissionProcedure("tournament:manage")
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const t = await ctx.prisma.tournament.findUnique({
        where: { id: input.id },
        include: {
          season: true,
          divisions: {
            orderBy: { name: "asc" },
            include: { _count: { select: { registrations: true, matches: true } } },
          },
        },
      });
      if (!t) return null;
      assertTournamentAccess(ctx.user, t);
      return t;
    }),

  create: permissionProcedure("tournament:manage")
    .input(
      z.object({
        name: z.string().min(3),
        level: z.enum(["REGIONAL", "NATIONAL", "THRONE_CUP", "INTERNATIONAL"]),
        seasonId: z.string(),
        leagueId: z.string().nullish(),
        startDate: z.coerce.date(),
        endDate: z.coerce.date(),
        city: z.string().optional(),
        entryFee: z.number().min(0).default(0),
      }),
    )
    .mutation(({ ctx, input }) => {
      let leagueId = input.leagueId ?? null;
      if (!isFederationStaff(ctx.user)) {
        // League admins may only create REGIONAL events for their own league.
        if (input.level !== "REGIONAL" || !ctx.user.leagueId) {
          throw new TRPCError({ code: "FORBIDDEN", message: "League admins can only create regional tournaments" });
        }
        leagueId = ctx.user.leagueId;
      }
      return ctx.prisma.tournament.create({
        data: {
          ...input,
          leagueId,
          slug: `${slugify(input.name)}-${Date.now().toString(36)}`,
          status: "DRAFT",
        },
      });
    }),

  createDivision: permissionProcedure("tournament:manage")
    .input(
      z.object({
        tournamentId: z.string(),
        name: z.string().min(2),
        gender: z.enum(["MALE", "FEMALE"]),
        beltMin: beltEnum,
        beltMax: beltEnum,
        weightMin: z.number().positive().optional(),
        weightMax: z.number().positive().optional(),
        bracketType: z.enum(["SINGLE_ELIMINATION", "DOUBLE_ELIMINATION", "ROUND_ROBIN"]).default("SINGLE_ELIMINATION"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await loadTournament(ctx.prisma, ctx.user, input.tournamentId);
      return ctx.prisma.division.create({ data: input });
    }),

  /** Register & confirm an athlete into a division (federation/league desk). */
  registerAthlete: permissionProcedure("tournament:manage")
    .input(z.object({ divisionId: z.string(), athleteId: z.string(), seed: z.number().int().optional() }))
    .mutation(async ({ ctx, input }) => {
      await loadDivision(ctx.prisma, ctx.user, input.divisionId);
      const athlete = await ctx.prisma.athlete.findUnique({
        where: { id: input.athleteId },
        include: { club: { select: { leagueId: true } } },
      });
      if (!athlete) throw new TRPCError({ code: "NOT_FOUND" });
      if (!isFederationStaff(ctx.user) && athlete.club.leagueId !== ctx.user.leagueId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Athlete is not from your league" });
      }
      return ctx.prisma.registration.upsert({
        where: { divisionId_athleteId: { divisionId: input.divisionId, athleteId: input.athleteId } },
        create: {
          divisionId: input.divisionId,
          athleteId: input.athleteId,
          clubId: athlete.clubId,
          seed: input.seed,
          status: "CONFIRMED",
        },
        update: { status: "CONFIRMED", seed: input.seed },
      });
    }),

  listDivisionRegistrations: permissionProcedure("tournament:manage")
    .input(z.object({ divisionId: z.string() }))
    .query(async ({ ctx, input }) => {
      await loadDivision(ctx.prisma, ctx.user, input.divisionId);
      return ctx.prisma.registration.findMany({
        where: { divisionId: input.divisionId },
        orderBy: [{ seed: "asc" }, { createdAt: "asc" }],
        include: { athlete: { select: { firstName: true, lastName: true, currentBelt: true } } },
      });
    }),

  /** Bracket view for a division (rounds with match pairings). */
  divisionBracket: publicProcedure
    .input(z.object({ divisionId: z.string() }))
    .query(async ({ ctx, input }) => {
      const matches = await ctx.prisma.match.findMany({
        where: { divisionId: input.divisionId },
        orderBy: [{ round: "asc" }, { matchNumber: "asc" }],
        include: { score: true },
      });
      // athleteAId/athleteBId are denormalized ids (no FK), so resolve names here.
      const ids = [
        ...new Set(matches.flatMap((m) => [m.athleteAId, m.athleteBId]).filter(Boolean) as string[]),
      ];
      const athletes = await ctx.prisma.athlete.findMany({
        where: { id: { in: ids } },
        select: { id: true, firstName: true, lastName: true },
      });
      const names = Object.fromEntries(
        athletes.map((a) => [a.id, `${a.firstName} ${a.lastName}`]),
      );
      return { matches, names };
    }),

  /**
   * Generate (or regenerate) a single-elimination bracket for a division from
   * its CONFIRMED registrations. Wipes any prior matches for that division.
   * First-round byes are resolved immediately (walkover, winner advanced).
   */
  generateBracket: permissionProcedure("tournament:manage")
    .input(z.object({ divisionId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await loadDivision(ctx.prisma, ctx.user, input.divisionId);
      const regs = await ctx.prisma.registration.findMany({
        where: { divisionId: input.divisionId, status: "CONFIRMED" },
        select: { id: true, athleteId: true, seed: true },
      });
      if (regs.length < 2) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Need at least 2 confirmed athletes" });
      }

      const generated = singleElimination(
        regs.map((r) => ({ registrationId: r.id, seed: r.seed })),
      );
      const regToAthlete = new Map(regs.map((r) => [r.id, r.athleteId]));

      return ctx.prisma.$transaction(async (tx) => {
        await tx.match.deleteMany({ where: { divisionId: input.divisionId } });
        const created = await Promise.all(
          generated.map((m) =>
            tx.match.create({
              data: {
                divisionId: input.divisionId,
                round: m.round,
                matchNumber: m.matchNumber,
                athleteAId: m.registrationA ? regToAthlete.get(m.registrationA) : null,
                athleteBId: m.registrationB ? regToAthlete.get(m.registrationB) : null,
                status: "SCHEDULED",
              },
            }),
          ),
        );
        // Link winners to their next-round match.
        const byKey = new Map(created.map((c) => [`${c.round}:${c.matchNumber}`, c.id]));
        const nextOf = new Map<string, string>();
        await Promise.all(
          generated.map((m) => {
            const nextId = byKey.get(`${m.round + 1}:${m.feedsIntoMatchNumber}`);
            const self = byKey.get(`${m.round}:${m.matchNumber}`);
            if (nextId && self) {
              nextOf.set(self, nextId);
              return tx.match.update({ where: { id: self }, data: { nextMatchId: nextId } });
            }
            return Promise.resolve();
          }),
        );
        // Resolve first-round byes: a lone athlete wins by walkover and moves on.
        for (const m of created) {
          if (m.round !== 1) continue;
          const lone = m.athleteAId && !m.athleteBId ? m.athleteAId : !m.athleteAId && m.athleteBId ? m.athleteBId : null;
          if (!lone) continue;
          await tx.match.update({
            where: { id: m.id },
            data: { status: "WALKOVER", winnerAthleteId: lone },
          });
          await advanceWinner(tx, { matchNumber: m.matchNumber, nextMatchId: nextOf.get(m.id) ?? null }, lone);
        }
        return { matches: created.length };
      });
    }),

  /** Assign a credentialed referee to a tournament (optionally a tatami). */
  assignOfficial: permissionProcedure("tournament:manage")
    .input(
      z.object({
        tournamentId: z.string(),
        refereeId: z.string(),
        tatamiNumber: z.number().int().optional(),
        role: z.enum(["REFEREE", "JUDGE", "TABLE", "HEAD"]).default("REFEREE"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await loadTournament(ctx.prisma, ctx.user, input.tournamentId);
      return ctx.prisma.officialAssignment.create({ data: input });
    }),

  /** Referee records the final score for a match and advances the winner. */
  recordScore: permissionProcedure("tournament:score")
    .input(
      z.object({
        matchId: z.string(),
        pointsA: z.number().int().min(0),
        pointsB: z.number().int().min(0),
        winnerAthleteId: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const match = await ctx.prisma.match.findUnique({ where: { id: input.matchId } });
      if (!match) throw new TRPCError({ code: "NOT_FOUND" });
      if (!match.athleteAId || !match.athleteBId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Both athletes must be known before scoring" });
      }
      if (input.winnerAthleteId !== match.athleteAId && input.winnerAthleteId !== match.athleteBId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Winner must be one of the two athletes" });
      }
      if (match.status === "COMPLETED" || match.status === "WALKOVER") {
        throw new TRPCError({ code: "CONFLICT", message: "This match is already finalized" });
      }

      return ctx.prisma.$transaction(async (tx) => {
        await tx.matchScore.upsert({
          where: { matchId: input.matchId },
          create: {
            matchId: input.matchId,
            pointsA: input.pointsA,
            pointsB: input.pointsB,
            recordedBy: ctx.user.userId,
            finalizedAt: new Date(),
          },
          update: { pointsA: input.pointsA, pointsB: input.pointsB, finalizedAt: new Date() },
        });
        const updated = await tx.match.update({
          where: { id: input.matchId },
          data: { status: "COMPLETED", winnerAthleteId: input.winnerAthleteId },
        });
        await advanceWinner(tx, match, input.winnerAthleteId);
        return updated;
      });
    }),
});
