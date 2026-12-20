import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";

const ALERT_WINDOW_DAYS = 30;

/**
 * Core automation: find ACTIVE insurances expiring within 30 days that have not
 * yet been alerted, notify athlete + club, and record the send so the next run
 * doesn't double-notify. Invoked by the /api/cron endpoint (n8n) and by the
 * standalone scripts/cron script.
 */
export async function runInsuranceExpiryAlerts(now = new Date()) {
  const threshold = new Date(now);
  threshold.setDate(threshold.getDate() + ALERT_WINDOW_DAYS);

  const expiring = await prisma.insurance.findMany({
    where: {
      status: "ACTIVE",
      expiresAt: { lte: threshold, gte: now },
      expiryAlertSentAt: null,
    },
    include: {
      athlete: { include: { club: true } },
      season: true,
    },
  });

  let sent = 0;
  for (const ins of expiring) {
    const { athlete } = ins;
    const days = Math.ceil((ins.expiresAt.getTime() - now.getTime()) / 86_400_000);
    const subject = `Assurance FRMJJ — expiration dans ${days} jours`;
    const html = `<p>L'assurance de <strong>${athlete.firstName} ${athlete.lastName}</strong> (${athlete.club.name}) expire le ${ins.expiresAt.toLocaleDateString("fr-MA")}.</p><p>Merci de procéder au renouvellement.</p>`;

    const recipients = [athlete.email, athlete.club.email].filter(Boolean) as string[];
    await Promise.all(recipients.map((to) => sendEmail({ to, subject, html })));

    await prisma.$transaction([
      prisma.insurance.update({
        where: { id: ins.id },
        data: { expiryAlertSentAt: now },
      }),
      prisma.notification.create({
        data: {
          type: "INSURANCE_EXPIRING",
          title: subject,
          message: html,
          metadata: { athleteId: athlete.id, insuranceId: ins.id, days },
        },
      }),
    ]);
    sent += 1;
  }

  // Sweep: flip past-due ACTIVE rows to EXPIRED (preserves the ledger).
  const { count: expiredCount } = await prisma.insurance.updateMany({
    where: { status: "ACTIVE", expiresAt: { lt: now } },
    data: { status: "EXPIRED" },
  });

  return { alerted: sent, expired: expiredCount };
}
