import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PublicShell } from "@/components/public-shell";
import { PageHeader } from "@/components/page-header";
import { prisma } from "@/lib/db";

type Params = { locale: string; slug: string };

const LEVEL_KEY = {
  REGIONAL: "regional",
  NATIONAL: "national",
  THRONE_CUP: "throneCup",
  INTERNATIONAL: "international",
} as const;

async function load(slug: string) {
  return prisma.tournament.findUnique({
    where: { slug },
    include: {
      league: { select: { name: true } },
      season: { select: { name: true } },
      divisions: {
        orderBy: { name: "asc" },
        include: {
          matches: { orderBy: [{ round: "asc" }, { matchNumber: "asc" }], include: { score: true } },
        },
      },
    },
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const t = await load(slug);
  if (!t || t.status === "DRAFT") return {};
  return { title: t.name };
}

export default async function PublicTournamentPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug, locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("tournaments");
  const tournament = await load(slug);
  // Drafts are not public (same rule as the competitions list and articles).
  if (!tournament || tournament.status === "DRAFT") notFound();

  // Resolve athlete names across all matches in one query.
  const ids = [
    ...new Set(
      tournament.divisions
        .flatMap((d) => d.matches)
        .flatMap((m) => [m.athleteAId, m.athleteBId])
        .filter(Boolean) as string[],
    ),
  ];
  const athletes = await prisma.athlete.findMany({
    where: { id: { in: ids } },
    select: { id: true, firstName: true, lastName: true },
  });
  const nameOf = (id: string | null) => {
    if (!id) return "BYE";
    const a = athletes.find((x) => x.id === id);
    return a ? `${a.firstName} ${a.lastName}` : "—";
  };
  const tag = locale === "ar" ? "ar-MA" : locale === "en" ? "en-GB" : "fr-MA";

  return (
    <PublicShell>
      <PageHeader
        kicker={t(LEVEL_KEY[tournament.level])}
        title={tournament.name}
        subtitle={
          <>
            {[tournament.league?.name, tournament.city].filter(Boolean).join(" · ")}
            {(tournament.league || tournament.city) && " · "}
            {tournament.startDate.toLocaleDateString(tag)}
            {tournament.endDate.getTime() !== tournament.startDate.getTime() &&
              ` – ${tournament.endDate.toLocaleDateString(tag)}`}
          </>
        }
      />
      <div className="mx-auto max-w-5xl px-4 pb-12">
        {tournament.description && (
          <p className="max-w-2xl text-neutral-600">{tournament.description}</p>
        )}

        <h2 className="mt-10 text-xl font-semibold">{t("divisions")}</h2>
        <div className="mt-4 space-y-8">
          {tournament.divisions.map((d) => (
            <div key={d.id}>
              <h3 className="mb-3 font-medium">{d.name}</h3>
              {d.matches.length === 0 ? (
                <p className="text-sm text-neutral-400">—</p>
              ) : (
                <div className="flex gap-6 overflow-x-auto">
                  {[...new Set(d.matches.map((m) => m.round))]
                    .sort((a, b) => a - b)
                    .map((round) => (
                      <div key={round} className="min-w-[180px] space-y-3">
                        <p className="text-xs font-semibold uppercase text-neutral-400">
                          {t("bracket")} · R{round}
                        </p>
                        {d.matches
                          .filter((m) => m.round === round)
                          .map((m) => (
                            <div key={m.id} className="rounded border p-2 text-sm">
                              {[m.athleteAId, m.athleteBId].map((aid, idx) => (
                                <div
                                  key={idx}
                                  className={`flex justify-between px-1 py-0.5 ${
                                    m.winnerAthleteId === aid ? "font-semibold text-frmjj-green" : ""
                                  }`}
                                >
                                  <span>{nameOf(aid)}</span>
                                  {m.winnerAthleteId === aid && <span>✓</span>}
                                </div>
                              ))}
                            </div>
                          ))}
                      </div>
                    ))}
                </div>
              )}
            </div>
          ))}
          {tournament.divisions.length === 0 && (
            <p className="text-neutral-400">—</p>
          )}
        </div>
      </div>
    </PublicShell>
  );
}
