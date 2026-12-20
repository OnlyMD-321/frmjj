import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Mail, Phone, MapPin, User } from "lucide-react";
import { PublicShell } from "@/components/public-shell";
import { PageHeader } from "@/components/page-header";
import { FEDERATION } from "@/config/federation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "contact" });
  return { title: t("title") };
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("contact");

  const rows = [
    { icon: User, label: t("president"), value: FEDERATION.president },
    { icon: MapPin, label: t("address"), value: FEDERATION.address },
    { icon: Phone, label: t("phone"), value: FEDERATION.phone, href: `tel:${FEDERATION.phone.replace(/\s/g, "")}` },
    { icon: Mail, label: t("email"), value: FEDERATION.email, href: `mailto:${FEDERATION.email}` },
  ];

  return (
    <PublicShell>
      <PageHeader kicker={FEDERATION.acronym} title={t("title")} subtitle={t("subtitle")} />
      <div className="mx-auto max-w-2xl px-4 pb-12">

        <dl className="mt-8 space-y-5">
          {rows.map(({ icon: Icon, label, value, href }) => (
            <div key={label} className="flex items-start gap-3">
              <Icon className="mt-1 shrink-0 text-frmjj-green" size={20} />
              <div>
                <dt className="text-xs uppercase tracking-wide text-neutral-400">{label}</dt>
                <dd className="text-neutral-800">
                  {href ? (
                    <a className="hover:text-frmjj-green" href={href}>
                      {value}
                    </a>
                  ) : (
                    value
                  )}
                </dd>
              </div>
            </div>
          ))}
        </dl>

        <iframe
          title="map"
          className="mt-10 h-64 w-full rounded-lg border"
          loading="lazy"
          src="https://www.openstreetmap.org/export/embed.html?bbox=-6.86%2C33.96%2C-6.80%2C34.03&layer=mapnik&marker=33.997,-6.847"
        />
      </div>
    </PublicShell>
  );
}
