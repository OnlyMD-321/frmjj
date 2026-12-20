import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PublicShell } from "@/components/public-shell";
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
      <div className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-bold text-frmjj-green">{t("title")}</h1>
        <p className="mt-2 text-neutral-500">
          {t("presidentLabel")}: <strong>{FEDERATION.president}</strong>
        </p>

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
