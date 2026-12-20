import { setRequestLocale, getTranslations } from "next-intl/server";
import { SiteHeader } from "@/components/site-header";
import { prisma } from "@/lib/db";
import { verifyQrToken } from "@/lib/qr";
import { getAthleteStatus } from "@/server/athlete-status";

/**
 * Public ID-card verification landing page. Reached by scanning an athlete's
 * QR code. Validates the signed token then shows live status from the DB.
 */
export default async function VerifyPage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("athlete");

  const payload = verifyQrToken(decodeURIComponent(token));
  const card = payload
    ? await prisma.idCard.findUnique({
        where: { cardNo: payload.cardNo },
        include: {
          athlete: {
            select: {
              firstName: true,
              lastName: true,
              currentBelt: true,
              club: { select: { name: true } },
            },
          },
        },
      })
    : null;

  // Valid only if the card is current AND the athlete is ACTIVE today
  // (licence approved for the active season, not suspended).
  const athleteStatus = card ? (await getAthleteStatus(prisma, card.athleteId)).status : null;
  const isValid =
    !!card && !card.revoked && card.expiresAt > new Date() && athleteStatus === "ACTIVE";

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="mb-6 text-2xl font-bold">{t("verify")}</h1>
        <div
          className={`rounded-xl border-2 p-8 ${
            isValid ? "border-frmjj-green bg-frmjj-green/5" : "border-frmjj-red bg-frmjj-red/5"
          }`}
        >
          {isValid && card ? (
            <>
              <p className="text-sm uppercase tracking-wide text-frmjj-green">✓ Active</p>
              <p className="mt-3 text-xl font-semibold">
                {card.athlete.firstName} {card.athlete.lastName}
              </p>
              <p className="mt-1 text-neutral-600">{card.athlete.club.name}</p>
              <p className="mt-1 text-neutral-600">
                {t("belt")}: {card.belt}
              </p>
              <p className="mt-3 text-xs text-neutral-400">{card.cardNo}</p>
            </>
          ) : (
            <p className="font-medium text-frmjj-red">✗ Invalid or inactive card</p>
          )}
        </div>
      </main>
    </>
  );
}
