import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PublicShell } from "@/components/public-shell";
import { PageHeader } from "@/components/page-header";
import { FEDERATION } from "@/config/federation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "about" });
  return { title: t("title") };
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("about");

  return (
    <PublicShell>
      <PageHeader
        kicker={FEDERATION.acronym}
        title={t("title")}
        subtitle={<>{t("presidentLabel")}: <strong className="font-medium text-white">{FEDERATION.president}</strong></>}
      />
      <div className="mx-auto max-w-3xl px-4 pb-12">

        <section className="mt-10">
          <h2 className="text-xl font-semibold">{t("missionTitle")}</h2>
          <p className="mt-2 text-neutral-600">{t("mission")}</p>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-semibold">{t("historyTitle")}</h2>
          <p className="mt-2 text-neutral-600">{t("history")}</p>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-semibold">{t("valuesTitle")}</h2>
          <p className="mt-2 font-medium text-frmjj-red">{t("values")}</p>
        </section>
      </div>
    </PublicShell>
  );
}
