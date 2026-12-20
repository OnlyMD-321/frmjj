import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PublicShell } from "@/components/public-shell";
import { LOGOS } from "@/config/logos";
import { DISCIPLINES } from "@/config/federation";
import { prisma } from "@/lib/db";
import { pickTranslation } from "@/lib/i18n-content";

// ISR: serve static, refresh content (stats/news/events) at most once a minute.
export const revalidate = 60;

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const tCommon = await getTranslations("common");

  const [clubs, leagues, athletes, news, events] = await Promise.all([
    prisma.club.count({ where: { isActive: true } }),
    prisma.league.count({ where: { isActive: true } }),
    prisma.athlete.count({ where: { isActive: true } }),
    prisma.post.findMany({
      where: { status: "PUBLISHED", leagueId: null },
      orderBy: { publishedAt: "desc" },
      take: 3,
      include: { translations: true },
    }),
    prisma.tournament.findMany({
      where: { status: { not: "DRAFT" }, endDate: { gte: new Date() } },
      orderBy: { startDate: "asc" },
      take: 3,
    }),
  ]);

  return (
    <PublicShell>
      {/* Hero */}
      <section className="relative overflow-hidden bg-frmjj-greenink text-cream">
        <div className="zellige-bg absolute inset-0 opacity-[0.10]" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-frmjj-gold to-transparent" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 py-16 text-center sm:py-20">
          <Image
            src={LOGOS.federation.main}
            alt="FRMJJ"
            width={84}
            height={84}
            className="mx-auto mb-6 rounded-full bg-white/95 p-2 shadow-lg"
            priority
          />
          <h1 className="text-balance font-display text-4xl font-bold leading-[1.15] text-white sm:text-5xl">
            {t("heroTitle")}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-cream/80">{t("heroSubtitle")}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-4">
            <Link href="/leagues" className="rounded-md bg-frmjj-gold px-6 py-2.5 font-semibold text-frmjj-greenink shadow transition hover:brightness-105">
              {t("ourLeagues")}
            </Link>
            <Link href="/tournaments" className="rounded-md border border-cream/40 px-6 py-2.5 font-medium text-cream transition hover:bg-white/10">
              {t("upcomingEvents")}
            </Link>
          </div>
        </div>
      </section>

      {/* Stats — relative z-10 so the cards sit above the relative hero they overlap */}
      <section className="relative z-10 mx-auto -mt-12 max-w-5xl px-4">
        <div className="grid grid-cols-3 gap-4 text-center">
          <Stat value={leagues} label={t("statLeagues")} />
          <Stat value={clubs} label={t("statClubs")} />
          <Stat value={athletes} label={t("statAthletes")} />
        </div>
      </section>

      {/* About */}
      <section className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h2 className="gold-rule text-3xl font-bold text-frmjj-greenink">{t("aboutTitle")}</h2>
        <p className="mx-auto mt-6 max-w-2xl leading-relaxed text-neutral-700">{t("aboutText")}</p>
      </section>

      {/* Disciplines */}
      <section className="relative border-y border-frmjj-gold/20 bg-white py-16">
        <div className="zellige-bg pointer-events-none absolute inset-0 opacity-[0.04]" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4">
          <h2 className="gold-rule text-center text-3xl font-bold text-frmjj-greenink">
            {t("disciplinesTitle")}
          </h2>
          <p className="mx-auto mb-10 mt-6 max-w-xl text-center text-sm text-neutral-500">
            {t("disciplinesText")}
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {DISCIPLINES.map((d) => (
              <div key={d.key} className="surface lift p-6">
                <h3 className="font-display text-lg font-bold text-frmjj-green">
                  {locale === "ar" ? d.labelAr : locale === "en" ? d.labelEn : d.labelFr}
                </h3>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-neutral-600">
                  {locale === "ar" ? d.descAr : locale === "en" ? d.descEn : d.descFr}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-8 text-center">
            <Link href="/disciplines" className="font-medium text-frmjj-red hover:underline">
              {t("disciplinesMore")} →
            </Link>
          </div>
        </div>
      </section>

      {/* Latest news */}
      {news.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className="mb-8 flex items-end justify-between">
            <h2 className="text-3xl font-bold text-frmjj-greenink">{t("latestNews")}</h2>
            <Link href="/news" className="text-sm font-medium text-frmjj-red hover:underline">
              {tCommon("viewAll")} →
            </Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-3">
            {news.map((p) => {
              const tr = pickTranslation(p.translations, locale);
              return (
                <Link key={p.id} href={`/news/${p.slug}`} className="surface lift overflow-hidden">
                  <div className="relative h-40 w-full overflow-hidden bg-frmjj-greenink/5">
                    {p.coverUrl ? (
                      <Image src={p.coverUrl} alt="" fill className="object-cover" />
                    ) : (
                      <div className="zellige-bg h-full w-full opacity-20" />
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-display font-bold text-frmjj-greenink">{tr?.title}</h3>
                    <p className="mt-1 line-clamp-2 text-sm text-neutral-500">{tr?.excerpt}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Upcoming events */}
      {events.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-16">
          <h2 className="mb-8 text-3xl font-bold text-frmjj-greenink">{t("upcomingEvents")}</h2>
          <div className="space-y-3">
            {events.map((e) => (
              <Link
                key={e.id}
                href={`/tournaments/${e.slug}`}
                className="surface lift flex items-center justify-between p-4"
              >
                <div>
                  <p className="font-medium">{e.name}</p>
                  <p className="text-sm text-neutral-500">
                    {e.city ?? ""} · {e.startDate.toLocaleDateString(localeTag(locale))}
                  </p>
                </div>
                <span className="rounded bg-frmjj-green/10 px-2 py-1 text-xs text-frmjj-green">
                  {e.level}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Partners / affiliations */}
      <Partners />
    </PublicShell>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="surface p-6 shadow-sm">
      <p className="font-display text-4xl font-bold text-frmjj-gold">{value}</p>
      <p className="mt-1 text-sm font-medium text-neutral-600">{label}</p>
    </div>
  );
}

async function Partners() {
  const t = await getTranslations("footer");
  const partners = [LOGOS.federation.jjif, LOGOS.federation.jjau, LOGOS.federation.unajj];
  return (
    <section className="border-t py-12">
      <h2 className="mb-6 text-center text-sm font-semibold uppercase tracking-wide text-neutral-500">
        {t("partners")}
      </h2>
      <div className="flex flex-wrap items-center justify-center gap-10">
        {partners.map((src) => (
          <Image key={src} src={src} alt="" width={64} height={64} className="opacity-80" />
        ))}
      </div>
    </section>
  );
}

function localeTag(locale: string): string {
  return locale === "ar" ? "ar-MA" : locale === "en" ? "en-GB" : "fr-MA";
}
