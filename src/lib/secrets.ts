/**
 * Signing secrets (sessions, QR codes). Read when first used — not at import —
 * so `next build` works without them, but a production server refuses to sign
 * or verify anything with a missing or weak secret (no silent fallback that
 * would let anyone forge a session or a QR code).
 */
const MIN_LENGTH = 32;
const DEV_FALLBACK = "dev-only-secret-not-for-production-use";

export function readSecret(names: string[]): string {
  for (const name of names) {
    const value = process.env[name];
    if (value) {
      if (process.env.NODE_ENV === "production" && value.length < MIN_LENGTH) {
        throw new Error(`${name} must be at least ${MIN_LENGTH} characters in production`);
      }
      return value;
    }
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(`Missing secret: set ${names.join(" or ")}`);
  }
  return DEV_FALLBACK;
}
