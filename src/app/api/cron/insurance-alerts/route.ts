import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { runInsuranceExpiryAlerts } from "@/lib/insurance-alerts";

function secretMatches(provided: string | null): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Automation endpoint for the 30-day insurance expiry workflow.
 * Trigger from n8n / a scheduler with header `x-cron-secret: $CRON_SECRET`.
 * The secret is accepted ONLY as a header: a query-string secret would end up
 * in server/proxy access logs. Not locale-prefixed (excluded from middleware).
 */
export async function POST(req: NextRequest) {
  // Vercel Cron sends `Authorization: Bearer $CRON_SECRET` (see vercel.json).
  const bearer = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1] ?? null;
  if (!secretMatches(req.headers.get("x-cron-secret")) && !secretMatches(bearer)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await runInsuranceExpiryAlerts();
  return NextResponse.json({ ok: true, ...result });
}

// Manual GET triggering behind the same header secret.
export const GET = POST;
