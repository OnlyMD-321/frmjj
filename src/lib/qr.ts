import crypto from "crypto";
import QRCode from "qrcode";

import { readSecret } from "./secrets";

const qrSecret = () => readSecret(["QR_SIGNING_SECRET", "JWT_SECRET"]);

/**
 * Athlete ID-card QR contents. We embed a compact, signed token so the public
 * verification endpoint can confirm authenticity without a DB round-trip being
 * spoofable. Format: `<cardNo>.<base64url(payload)>.<hmac>`.
 */
export interface QrPayload {
  cardNo: string;
  athleteId: string;
  exp: number; // unix seconds
}

function sign(data: string): string {
  return crypto
    .createHmac("sha256", qrSecret())
    .update(data)
    .digest("base64url");
}

export function createQrToken(payload: QrPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = sign(`${payload.cardNo}.${body}`);
  return `${payload.cardNo}.${body}.${sig}`;
}

export function verifyQrToken(token: string): QrPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [cardNo, body, sig] = parts;
  // Constant-time comparison so the signature can't be guessed byte by byte.
  const expected = Buffer.from(sign(`${cardNo}.${body}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as QrPayload;
    if (payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Public licence check (rule 2026-12-20: reachable ONLY through the QR code).
// Token = `<athleteId>.<hmac>`: stable per athlete (printed QR keeps working)
// but impossible to build from a licence number, so the check can't be used to
// enumerate athletes.
// ---------------------------------------------------------------------------

export function licenceCheckToken(athleteId: string): string {
  return `${athleteId}.${sign(`licence:${athleteId}`)}`;
}

/** Returns the athlete id if the token's signature is valid, else null. */
export function verifyLicenceCheckToken(token: string): string | null {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const athleteId = token.slice(0, dot);
  const expected = Buffer.from(sign(`licence:${athleteId}`));
  const given = Buffer.from(token.slice(dot + 1));
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  return athleteId;
}

/**
 * Public site address put inside QR codes: NEXT_PUBLIC_APP_URL, else the
 * production domain Vercel provides, else localhost (development).
 */
function appBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

export function licenceCheckUrl(athleteId: string, locale = "fr"): string {
  const base = appBaseUrl();
  return `${base}/${locale}/licence/${encodeURIComponent(licenceCheckToken(athleteId))}`;
}

/** Returns the public verification URL encoded in an athlete's QR code. */
export function verificationUrl(token: string): string {
  const base = appBaseUrl();
  return `${base}/verify/${encodeURIComponent(token)}`;
}

/** PNG data URL of the QR code for the given verification URL. */
export function qrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, { margin: 1, width: 320 });
}
