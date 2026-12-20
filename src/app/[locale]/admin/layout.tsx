import { cookies } from "next/headers";
import { DashboardShell } from "@/components/dashboard-shell";
import { redirect } from "@/i18n/navigation";
import { verifyToken } from "@/lib/auth";
import { AUTH_COOKIE, refreshSessionUser } from "@/lib/session";

/** Live role of the signed-in user, or null (no/invalid token, inactive account). */
async function currentRole() {
  const token = (await cookies()).get(AUTH_COOKIE)?.value;
  if (!token) return null;
  try {
    return (await refreshSessionUser(verifyToken(token)))?.role ?? null;
  } catch {
    return null;
  }
}

export default async function AdminLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  // League and club admins have their own portals: keep them out of the
  // federation admin shell (the API refuses their actions there anyway).
  const role = await currentRole();
  const portal = role === "LEAGUE_ADMIN" ? "/league" : role === "CLUB_ADMIN" ? "/club" : null;
  if (portal) {
    redirect({ href: portal, locale: (await params).locale });
  }

  return (
    <DashboardShell section="admin" title="Federation Admin">
      {children}
    </DashboardShell>
  );
}
