import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";

/** Header + footer chrome for all public-facing pages. */
export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
