import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PublicShell } from "@/components/public-shell";
import { DISCIPLINES, AGE_DIVISIONS, AFFILIATIONS, type Discipline } from "@/config/federation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "disciplines" });
  return { title: t("title") };
}

function label(d: Discipline, locale: string) {
  return locale === "ar" ? d.labelAr : locale === "en" ? d.labelEn : d.labelFr;
}
function desc(d: Discipline, locale: string) {
  return locale === "ar" ? d.descAr : locale === "en" ? d.descEn : d.descFr;
}
function pick(o: { fr: string; ar: string; en: string }, locale: string) {
  return locale === "ar" ? o.ar : locale === "en" ? o.en : o.fr;
}

export default async function DisciplinesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("disciplines");

  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl px-4 py-12">
        <h1 className="text-3xl font-bold text-frmjj-green">{t("title")}</h1>
        <p className="mt-2 max-w-3xl text-neutral-600">{t("intro")}</p>

        {/* Disciplines */}
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {DISCIPLINES.map((d, i) => (
            <div key={d.key} className="rounded-lg border p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-frmjj-green">{label(d, locale)}</h2>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-frmjj-green/10 text-sm font-bold text-frmjj-green">
                  {i + 1}
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-neutral-600">{desc(d, locale)}</p>
              {d.since && (
                <p className="mt-3 text-xs text-neutral-400">
                  {t("sinceLabel")} {d.since}
                </p>
              )}
            </div>
          ))}
        </div>

        {/* Age divisions */}
        <section className="mt-12">
          <h2 className="text-2xl font-bold text-frmjj-green">{t("ageTitle")}</h2>
          <p className="mt-1 text-sm text-neutral-500">{t("ageText")}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {AGE_DIVISIONS.map((a) => (
              <span
                key={a.key}
                className="rounded-full border border-frmjj-green/30 bg-frmjj-green/5 px-4 py-1.5 text-sm text-frmjj-green"
              >
                {pick(a, locale)}
              </span>
            ))}
          </div>
        </section>

        {/* Affiliations */}
        <section className="mt-12">
          <h2 className="text-2xl font-bold text-frmjj-green">{t("affiliationsTitle")}</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-3">
            {AFFILIATIONS.map((a) => (
              <div key={a.key} className="flex flex-col items-center gap-3 rounded-lg border p-6 text-center">
                <Image src={a.logo} alt={a.name} width={72} height={72} />
                <p className="text-sm font-medium text-neutral-700">{a.name}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
