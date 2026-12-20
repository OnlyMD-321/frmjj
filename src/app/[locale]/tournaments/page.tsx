import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PublicShell } from "@/components/public-shell";
import { PageHeader } from "@/components/page-header";
import { prisma } from "@/lib/db";

export const revalidate = 60;

const LEVEL_KEY = {
  REGIONAL: "regional",
  NATIONAL: "national",
  THRONE_CUP: "throneCup",
  INTERNATIONAL: "international",
} as const;

export default async function TournamentsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("tournaments");
  const now = new Date();

  const tournaments = await prisma.tournament.findMany({
    where: { status: { not: "DRAFT" } },
    orderBy: { startDate: "desc" },
    include: { league: { select: { name: true } } },
  });
  const upcoming = tournaments.filter((x) => x.endDate >= now);
  const past = tournaments.filter((x) => x.endDate < now);

  return (
    <PublicShell>
      <PageHeader kicker="FRMJJ" title={t("title")} />
      <div className="mx-auto max-w-5xl px-4 pb-12">

        {tournaments.length === 0 && <p className="text-neutral-400">{t("noEvents")}</p>}

        {upcoming.length > 0 && (
          <Section title={t("upcoming")} items={upcoming} t={t} locale={locale} />
        )}
        {past.length > 0 && <Section title={t("past")} items={past} t={t} locale={locale} />}
      </div>
    </PublicShell>
  );
}

function Section({
  title,
  items,
  t,
  locale,
}: {
  title: string;
  items: { id: string; slug: string; name: string; level: keyof typeof LEVEL_KEY; city: string | null; startDate: Date; league: { name: string } | null }[];
  t: (k: string) => string;
  locale: string;
}) {
  const tag = locale === "ar" ? "ar-MA" : locale === "en" ? "en-GB" : "fr-MA";
  return (
    <section className="mb-10">
      <h2 className="mb-4 text-lg font-semibold text-neutral-700">{title}</h2>
      <div className="space-y-3">
        {items.map((e) => (
          <Link
            key={e.id}
            href={`/tournaments/${e.slug}`}
            className="flex items-center justify-between rounded-lg border p-4 hover:shadow-md"
          >
            <div>
              <p className="font-medium">{e.name}</p>
              <p className="text-sm text-neutral-500">
                {[e.league?.name, e.city].filter(Boolean).join(" · ")} ·{" "}
                {e.startDate.toLocaleDateString(tag)}
              </p>
            </div>
            <span className="rounded bg-frmjj-green/10 px-2 py-1 text-xs text-frmjj-green">
              {t(LEVEL_KEY[e.level])}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
