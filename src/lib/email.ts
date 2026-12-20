import nodemailer, { type Transporter } from "nodemailer";

/**
 * Lazily-constructed SMTP transport. Used by automated workflows (insurance
 * expiry alerts) and transactional notices. In development without SMTP
 * credentials, messages are logged instead of sent.
 */
let transport: Transporter | null = null;

function getTransport(): Transporter | null {
  if (!process.env.SMTP_HOST) return null;
  if (transport) return transport;
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || "587", 10),
    secure: process.env.SMTP_PORT === "465",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transport;
}

export interface MailInput {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail({ to, subject, html }: MailInput): Promise<void> {
  const t = getTransport();
  if (!t) {
    console.info(`[email:dev] To: ${to} | Subject: ${subject}`);
    return;
  }
  await t.sendMail({
    from: process.env.SMTP_FROM || "FRMJJ <no-reply@frmjj.ma>",
    to,
    subject,
    html,
  });
}
