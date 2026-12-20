import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PublicShell } from "@/components/public-shell";
import { LOGOS } from "@/config/logos";
import { DISCIPLINES, FEDERATION } from "@/config/federation";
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
      {/* Hero — black, zellige dissolving downwards, melting into the page */}
      <section className="relative overflow-hidden bg-frmjj-greenink text-cream">
        <div className="zellige-bg zellige-fade absolute inset-0 opacity-[0.22]" aria-hidden />
        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_35%,rgba(201,162,74,0.18),transparent_55%)]"
          aria-hidden
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-36 pt-20 md:grid-cols-[1fr_300px] md:pt-24">
          <div className="text-center md:text-start">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-frmjj-gold">
              {FEDERATION.nameFr}
            </p>
            <p className="font-kufi mt-4 text-3xl text-frmjj-gold sm:text-4xl" lang="ar">
              {FEDERATION.nameAr}
            </p>
            <h1 className="mt-3 text-balance text-4xl leading-[1.12] text-white sm:text-5xl">
              {t("heroTitle")}
            </h1>
            <div className="mx-auto my-6 h-px w-16 bg-frmjj-gold md:mx-0" aria-hidden />
            <p className="mx-auto max-w-xl text-lg text-[#b9b3a6] md:mx-0">{t("heroSubtitle")}</p>
            <div className="mt-9 flex flex-wrap justify-center gap-3 md:justify-start">
              <Link href="/tournaments" className="rounded bg-frmjj-red px-6 py-2.5 font-semibold text-white transition hover:brightness-110">
                {t("upcomingEvents")}
              </Link>
              <Link href="/leagues" className="rounded border border-frmjj-gold/70 px-6 py-2.5 font-medium text-frmjj-gold transition hover:bg-frmjj-gold/10">
                {t("ourLeagues")}
              </Link>
            </div>
          </div>
          <Image
            src={LOGOS.federation.main}
            alt="FRMJJ"
            width={260}
            height={260}
            className="mx-auto hidden drop-shadow-[0_10px_40px_rgba(201,162,74,0.25)] md:block"
            priority
          />
        </div>
        <div className="fade-to-page absolute inset-x-0 bottom-0 h-40" aria-hidden />
      </section>

      {/* Stats — sit inside the hero fade */}
      <section className="relative z-10 mx-auto -mt-24 max-w-5xl px-4">
        <div className="grid grid-cols-3 gap-4 text-center">
          <Stat value={leagues} label={t("statLeagues")} />
          <Stat value={clubs} label={t("statClubs")} />
          <Stat value={athletes} label={t("statAthletes")} />
        </div>
      </section>

      {/* About */}
      <section className="mx-auto max-w-4xl px-4 pb-4 pt-16 text-center">
        <h2 className="gold-rule text-3xl font-bold text-frmjj-greenink">{t("aboutTitle")}</h2>
        <p className="mx-auto mt-6 max-w-2xl leading-relaxed text-neutral-700">{t("aboutText")}</p>
      </section>

      {/* Disciplines */}
      <section className="band-soft relative py-20">
        <div className="relative mx-auto max-w-6xl px-4">
          <h2 className="gold-rule text-center text-3xl font-bold text-frmjj-greenink">
            {t("disciplinesTitle")}
          </h2>
          <p className="mx-auto mb-10 mt-6 max-w-xl text-center text-sm text-neutral-500">
            {t("disciplinesText")}
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {DISCIPLINES.map((d) => (
              <div key={d.key} className="surface lift border-t-frmjj-gold p-6">
                <h3 className="font-display text-xl text-frmjj-green">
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
                      <div className="h-full w-full bg-frmjj-greenink"><div className="zellige-bg zellige-fade h-full w-full opacity-30" /></div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-display text-lg text-ink">{tr?.title}</h3>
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
                <span className="rounded-full bg-frmjj-green/10 px-2.5 py-0.5 text-xs font-medium text-frmjj-green">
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
    <div className="surface border-t-2 border-t-frmjj-gold p-6 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.45)]">
      <p className="figure text-4xl text-frmjj-green">{value}</p>
      <p className="mt-1 text-sm font-medium text-neutral-600">{label}</p>
    </div>
  );
}

async function Partners() {
  const t = await getTranslations("footer");
  const partners = [LOGOS.federation.jjif, LOGOS.federation.jjau, LOGOS.federation.unajj];
  return (
    <section className="py-12">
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
