import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, permissionProcedure } from "../trpc";
import type { JWTPayload } from "@/lib/auth";
import { canReadClub, isFederationStaff } from "@/lib/rbac";
import { athleteStatusOf, clubStatusOf, activeSuspensionWhere, startOfToday } from "@/lib/status";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/** Federation sees all active leagues; a LEAGUE_ADMIN only their own; any
 *  other role (club admin, referee) has no access to the federation tree. */
function leagueScope(user: JWTPayload) {
  if (isFederationStaff(user)) return { isActive: true };
  if (user.role === "LEAGUE_ADMIN" && user.leagueId) return { id: user.leagueId };
  throw new TRPCError({ code: "FORBIDDEN" });
}

/** Classify an athlete's insurance for the active season. */
function coverageOf(
  insurances: { status: string; expiresAt: Date }[],
  now: number,
): "active" | "expiring" | "uninsured" {
  const ins = insurances[0];
  if (ins?.status === "ACTIVE") {
    return ins.expiresAt.getTime() - now < THIRTY_DAYS_MS ? "expiring" : "active";
  }
  return "uninsured";
}

export const orgRouter = router({
  /**
   * League → club tree with insurance-coverage aggregates and alert counts for
   * the active season. `uninsured` drives red alerts, `expiring` amber warnings.
   */
  leaguesOverview: permissionProcedure("athlete:read").query(async ({ ctx }) => {
    const season = await ctx.prisma.season.findFirst({ where: { isActive: true } });
    const seasonId = season?.id ?? "__none__";
    const now = Date.now();

    const leagues = await ctx.prisma.league.findMany({
      where: leagueScope(ctx.user),
      orderBy: { name: "asc" },
      include: {
        clubs: {
          orderBy: { name: "asc" },
          include: {
            athletes: {
              select: {
                id: true,
                insurances: {
                  where: { seasonId },
                  select: { status: true, expiresAt: true },
                },
              },
            },
          },
        },
      },
    });

    const data = leagues.map((l) => {
      const clubs = l.clubs.map((c) => {
        let active = 0,
          expiring = 0,
          uninsured = 0;
        for (const a of c.athletes) {
          const cov = coverageOf(a.insurances, now);
          if (cov === "active") active++;
          else if (cov === "expiring") expiring++;
          else uninsured++;
        }
        return {
          id: c.id,
          name: c.name,
          city: c.city,
          athleteCount: c.athletes.length,
          active,
          expiring,
          uninsured,
        };
      });
      const sum = clubs.reduce(
        (s, c) => ({
          athletes: s.athletes + c.athleteCount,
          active: s.active + c.active,
          expiring: s.expiring + c.expiring,
          uninsured: s.uninsured + c.uninsured,
        }),
        { athletes: 0, active: 0, expiring: 0, uninsured: 0 },
      );
      return {
        id: l.id,
        name: l.name,
        region: l.region,
        slug: l.slug,
        clubCount: l.clubs.length,
        ...sum,
        clubs,
      };
    });

    return { season, leagues: data };
  }),

  /** A single club with its athletes and each one's active-season coverage. */
  clubDetail: permissionProcedure("athlete:read")
    .input(z.object({ clubId: z.string() }))
    .query(async ({ ctx, input }) => {
      const season = await ctx.prisma.season.findFirst({ where: { isActive: true } });
      const seasonId = season?.id ?? "__none__";
      const now = Date.now();

      const club = await ctx.prisma.club.findUnique({
        where: { id: input.clubId },
        include: {
          league: { select: { id: true, name: true } },
          seasonAffiliations: { where: { seasonId }, select: { status: true } },
          athletes: {
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
            include: {
              insurances: {
                where: { seasonId },
                select: { status: true, expiresAt: true, amount: true },
              },
              licenses: { where: { seasonId }, select: { status: true } },
              suspensions: { where: activeSuspensionWhere(), select: { startDate: true, endDate: true } },
            },
          },
        },
      });
      if (!club) throw new TRPCError({ code: "NOT_FOUND" });
      if (!canReadClub(ctx.user, { id: club.id, leagueId: club.league.id })) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      const athletes = club.athletes.map((a) => ({
        id: a.id,
        firstName: a.firstName,
        lastName: a.lastName,
        licenseNo: a.licenseNo,
        gradingSystem: a.gradingSystem,
        currentBelt: a.currentBelt,
        coverage: coverageOf(a.insurances, now),
        status: athleteStatusOf(a.licenses[0], a.suspensions),
        licenseRequested: a.licenses[0]?.status === "REQUESTED",
      }));
      return { club, season, athletes, clubStatus: clubStatusOf(club.seasonAffiliations[0]) };
    }),

  /**
   * Full athlete profile + a single chronological timeline merging affiliations,
   * promotions, Dan exams, insurance records and ID cards (oldest → newest).
   */
  athleteTimeline: permissionProcedure("athlete:read")
    .input(z.object({ athleteId: z.string() }))
    .query(async ({ ctx, input }) => {
      const season = await ctx.prisma.season.findFirst({ where: { isActive: true } });
      const a = await ctx.prisma.athlete.findUnique({
        where: { id: input.athleteId },
        include: {
          club: { include: { league: { select: { id: true, name: true } } } },
          affiliations: { include: { club: { select: { name: true } } } },
          promotions: true,
          danExams: true,
          insurances: { include: { season: { select: { name: true } } } },
          idCards: { orderBy: { issuedAt: "desc" } },
          licenses: { include: { season: { select: { name: true } }, club: { select: { name: true } } } },
          suspensions: true,
          transfers: {
            include: { fromClub: { select: { name: true } }, toClub: { select: { name: true } } },
          },
        },
      });
      if (!a) throw new TRPCError({ code: "NOT_FOUND" });
      if (!canReadClub(ctx.user, { id: a.club.id, leagueId: a.club.league.id })) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      type Tone = "good" | "warn" | "bad" | "neutral";
      type Event = { date: Date; kind: string; title: string; detail?: string; tone: Tone };
      const events: Event[] = [];

      for (const af of a.affiliations) {
        events.push({
          date: af.startDate,
          kind: "affiliation",
          title: `Affiliation — ${af.club.name}`,
          detail: af.endDate ? `Jusqu'au ${af.endDate.toLocaleDateString("fr-MA")}` : "En cours",
          tone: "neutral",
        });
      }
      for (const p of a.promotions) {
        const tone: Tone = p.status === "APPROVED" ? "good" : p.status === "REJECTED" ? "bad" : "warn";
        events.push({
          date: p.promotedAt ?? p.createdAt,
          kind: "promotion",
          title: `Grade — ${p.toBelt}`,
          detail:
            p.status === "APPROVED"
              ? "Validé par la fédération"
              : p.status === "PENDING"
                ? "En attente de validation"
                : "Rejeté",
          tone,
        });
      }
      for (const e of a.danExams) {
        events.push({
          date: e.scheduledAt,
          kind: "exam",
          title: `Examen Dan — ${e.targetBelt}`,
          detail: e.status,
          tone: e.status === "PASSED" ? "good" : e.status === "FAILED" ? "bad" : "warn",
        });
      }
      for (const ins of a.insurances) {
        const tone: Tone =
          ins.status === "ACTIVE" ? "good" : ins.status === "PENDING" ? "warn" : "bad";
        events.push({
          date: ins.startDate,
          kind: "insurance",
          title: `Assurance ${ins.season.name}`,
          detail: `${ins.status} · ${ins.amount.toFixed(0)} ${ins.currency}`,
          tone,
        });
      }
      for (const c of a.idCards) {
        events.push({
          date: c.issuedAt,
          kind: "idcard",
          title: `Carte délivrée — ${c.cardNo}`,
          detail: c.revoked ? "Révoquée" : `Valide jusqu'au ${c.expiresAt.toLocaleDateString("fr-MA")}`,
          tone: c.revoked ? "bad" : "neutral",
        });
      }
      for (const l of a.licenses) {
        events.push({
          date: l.approvedAt ?? l.requestedAt,
          kind: "license",
          title: `Licence ${l.season.name} — ${l.club.name}`,
          detail: l.status === "ACTIVE" ? "Validée par la fédération" : "Demande en attente",
          tone: l.status === "ACTIVE" ? "good" : "warn",
        });
      }
      for (const s of a.suspensions) {
        events.push({
          date: s.startDate,
          kind: "suspension",
          title: "Suspension",
          detail: `Jusqu'au ${s.endDate.toLocaleDateString("fr-MA")}${s.reason ? ` · ${s.reason}` : ""}`,
          tone: "bad",
        });
      }
      for (const t of a.transfers) {
        events.push({
          date: t.reviewedAt ?? t.createdAt,
          kind: "transfer",
          title: `Transfert — ${t.fromClub.name} → ${t.toClub.name}`,
          detail: t.status === "APPROVED" ? "Approuvé" : t.status === "REJECTED" ? "Rejeté" : "En attente",
          tone: t.status === "APPROVED" ? "good" : t.status === "REJECTED" ? "bad" : "warn",
        });
      }

      events.sort((x, y) => x.date.getTime() - y.date.getTime());

      // Active-season coverage for the page's insurance status + renew button.
      const seasonInsurance = season
        ? a.insurances.filter((i) => i.seasonId === season.id)
        : [];
      const coverage = coverageOf(seasonInsurance, Date.now());
      const seasonLicense = season ? a.licenses.find((l) => l.seasonId === season.id) : undefined;
      const status = athleteStatusOf(seasonLicense, a.suspensions);
      const today = startOfToday();
      const currentSuspension =
        a.suspensions
          .filter((s) => s.startDate <= new Date() && s.endDate >= today)
          .sort((x, y) => y.endDate.getTime() - x.endDate.getTime())[0] ?? null;

      return {
        athlete: a,
        timeline: events,
        season,
        coverage,
        status,
        seasonLicense: seasonLicense ?? null,
        currentSuspension,
      };
    }),
});
