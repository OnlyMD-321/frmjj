import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CircleCheck, CircleSlash, Ban, ShieldX } from "lucide-react";
import { PublicShell } from "@/components/public-shell";
import { prisma } from "@/lib/db";
import { qrDataUrl, verifyLicenceCheckToken, licenceCheckUrl } from "@/lib/qr";
import { getAthleteStatus } from "@/server/athlete-status";

// Live status: never cache.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "licenseCheck" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

const STATUS_STYLE = {
  ACTIVE: { cls: "border-frmjj-green bg-frmjj-green/5 text-frmjj-green", Icon: CircleCheck },
  INACTIVE: { cls: "border-neutral-300 bg-neutral-50 text-neutral-600", Icon: CircleSlash },
  SUSPENDED: { cls: "border-frmjj-red bg-frmjj-red/5 text-frmjj-red", Icon: Ban },
} as const;

/**
 * Public athlete licence check, reachable ONLY by scanning the athlete's QR
 * code (rules 2026-12-12 / 2026-12-20). Shows name, licence number, current
 * status and the QR code itself. The signed token cannot be derived from a
 * licence number, so athletes cannot be enumerated.
 */
export default async function LicenceCheckPage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("licenseCheck");

  const athleteId = verifyLicenceCheckToken(decodeURIComponent(token));
  const athlete = athleteId
    ? await prisma.athlete.findUnique({
        where: { id: athleteId },
        select: { id: true, firstName: true, lastName: true, firstNameAr: true, lastNameAr: true, licenseNo: true },
      })
    : null;
  const valid = !!athlete?.licenseNo;
  const live = valid ? await getAthleteStatus(prisma, athlete.id) : null;
  const qr = valid ? await qrDataUrl(licenceCheckUrl(athlete.id, locale)) : null;

  return (
    <PublicShell>
      <div className="mx-auto max-w-xl px-4 py-14">
        <h1 className="gold-rule text-center text-3xl font-bold text-frmjj-greenink">{t("title")}</h1>

        {!valid || !live ? (
          <div className="mt-10 flex flex-col items-center gap-2 rounded-xl border-2 border-frmjj-red bg-frmjj-red/5 p-8 text-center text-frmjj-red">
            <ShieldX size={28} />
            <p className="font-medium">{t("invalid")}</p>
          </div>
        ) : (
          <Result
            name={
              locale === "ar" && athlete.firstNameAr && athlete.lastNameAr
                ? `${athlete.firstNameAr} ${athlete.lastNameAr}`
                : `${athlete.firstName} ${athlete.lastName}`
            }
            licenseNo={athlete.licenseNo ?? ""}
            status={live.status}
            seasonLabel={live.seasonName ?? t("noSeason")}
            qr={qr}
            labels={{
              name: t("name"),
              licenseNo: t("licenseNo"),
              status: t("status"),
              season: t("season"),
              statusText: t(live.status),
              qrHint: t("qrHint"),
            }}
          />
        )}
      </div>
    </PublicShell>
  );
}

function Result({
  name,
  licenseNo,
  status,
  seasonLabel,
  qr,
  labels,
}: {
  name: string;
  licenseNo: string;
  status: keyof typeof STATUS_STYLE;
  seasonLabel: string;
  qr: string | null;
  labels: { name: string; licenseNo: string; status: string; season: string; statusText: string; qrHint: string };
}) {
  const s = STATUS_STYLE[status];
  return (
    <div className={`mt-10 rounded-xl border-2 p-6 ${s.cls}`}>
      <div className="flex flex-wrap items-center gap-6">
        <dl className="min-w-0 flex-1 space-y-3 text-sm">
          <div>
            <dt className="text-neutral-500">{labels.name}</dt>
            <dd className="text-xl font-semibold text-frmjj-greenink">{name}</dd>
          </div>
          <div>
            <dt className="text-neutral-500">{labels.licenseNo}</dt>
            <dd className="font-mono text-frmjj-greenink" dir="ltr">{licenseNo}</dd>
          </div>
          <div>
            <dt className="text-neutral-500">
              {labels.status} · {labels.season} {seasonLabel}
            </dt>
            <dd className="mt-1 inline-flex items-center gap-1.5 text-lg font-bold">
              <s.Icon size={20} /> {labels.statusText}
            </dd>
          </div>
        </dl>
        {qr && (
          <figure className="text-center">
            <Image src={qr} alt="" width={140} height={140} unoptimized className="rounded bg-white p-1" />
            <figcaption className="mt-1 max-w-[140px] text-[11px] text-neutral-500">{labels.qrHint}</figcaption>
          </figure>
        )}
      </div>
    </div>
  );
}
