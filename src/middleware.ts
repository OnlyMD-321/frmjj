import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";

const intlMiddleware = createMiddleware(routing);

// Path segments (after the /<locale> prefix) that require an authenticated user.
const PROTECTED_SEGMENTS = ["admin", "club", "league"];

export default function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Strip the locale prefix to inspect the logical route, e.g. /fr/admin -> /admin
  const segments = pathname.split("/").filter(Boolean);
  const maybeLocale = segments[0];
  const isLocale = (routing.locales as readonly string[]).includes(maybeLocale);
  const logical = isLocale ? `/${segments.slice(1).join("/")}` : pathname;

  const needsAuth = PROTECTED_SEGMENTS.some(
    (s) => logical === `/${s}` || logical.startsWith(`/${s}/`),
  );

  if (needsAuth) {
    const token = req.cookies.get("frmjj-token")?.value;
    if (!token) {
      const locale = isLocale ? maybeLocale : routing.defaultLocale;
      const loginUrl = new URL(`/${locale}/login`, req.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    // NOTE: deep role checks happen in tRPC procedures; here we only gate on a
    // token's presence (Edge runtime keeps crypto verification out of the path).
  }

  return intlMiddleware(req);
}

export const config = {
  // Run on everything except Next internals, API routes and static files.
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
