"use client";

import Image from "next/image";
import {
  LayoutDashboard,
  Award,
  ShieldCheck,
  Trophy,
  Newspaper,
  Building2,
  Users,
  UserPlus,
  IdCard,
  LogOut,
  BadgeCheck,
  ArrowLeftRight,
  type LucideIcon,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { LOGOS } from "@/config/logos";
import { useSession, useLogout } from "@/lib/use-session";
import { cn } from "@/lib/utils";

interface Item {
  label: string;
  href: string;
  icon: LucideIcon;
}
interface Group {
  heading?: string;
  items: Item[];
}

const ADMIN_NAV: Group[] = [
  { items: [{ label: "Dashboard", href: "/admin", icon: LayoutDashboard }] },
  {
    heading: "Sport",
    items: [
      { label: "Grading review", href: "/admin/grading", icon: Award },
      { label: "Insurance", href: "/admin/insurance", icon: ShieldCheck },
      { label: "Tournaments", href: "/admin/tournaments", icon: Trophy },
    ],
  },
  {
    heading: "Affiliation",
    items: [
      { label: "Club affiliations", href: "/admin/affiliations", icon: BadgeCheck },
      { label: "Licence requests", href: "/admin/licenses", icon: IdCard },
      { label: "Transfers", href: "/admin/transfers", icon: ArrowLeftRight },
    ],
  },
  {
    heading: "Organisation",
    items: [
      { label: "News & content", href: "/admin/content", icon: Newspaper },
      { label: "Leagues & clubs", href: "/admin/leagues", icon: Building2 },
    ],
  },
];

const CLUB_NAV: Group[] = [
  { items: [{ label: "Overview", href: "/club", icon: LayoutDashboard }] },
  {
    heading: "Members",
    items: [
      { label: "Athletes & licences", href: "/club/athletes", icon: Users },
      { label: "Bulk import", href: "/club/athletes/import", icon: UserPlus },
    ],
  },
  {
    heading: "Submissions",
    items: [
      { label: "Promotions", href: "/club/promotions", icon: Award },
      { label: "Insurance", href: "/club/insurance", icon: ShieldCheck },
    ],
  },
];

const LEAGUE_NAV: Group[] = [
  { items: [{ label: "Clubs & athletes", href: "/league", icon: Building2 }] },
];

const NAV: Record<string, Group[]> = { admin: ADMIN_NAV, club: CLUB_NAV, league: LEAGUE_NAV };

/** Professional sidebar shell shared by the /admin and /club portals. */
export function DashboardShell({
  section,
  title,
  children,
}: {
  section: "admin" | "club" | "league";
  title: string;
  children: React.ReactNode;
}) {
  const { user } = useSession();
  const logout = useLogout();
  const pathname = usePathname();
  const groups = NAV[section];

  return (
    <div className="grid min-h-screen grid-cols-[248px_1fr] bg-sand">
      {/* Sidebar */}
      <aside className="relative flex flex-col bg-frmjj-greenink text-cream/85">
        <div className="zellige-bg zellige-fade pointer-events-none absolute inset-0 opacity-[0.12]" aria-hidden />
        <Link href="/" className="relative flex items-center gap-3 border-b border-frmjj-gold/30 px-5 py-4">
          <Image src={LOGOS.federation.main} alt="FRMJJ" width={38} height={38} />
          <div className="leading-tight">
            <span className="block font-display font-bold text-white">{title}</span>
            <span className="block text-[10px] uppercase tracking-wider text-frmjj-gold">FRMJJ</span>
          </div>
        </Link>

        <nav className="relative flex-1 space-y-5 overflow-y-auto px-3 py-5">
          {groups.map((g, gi) => (
            <div key={g.heading ?? gi}>
              {g.heading && (
                <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-cream/40">
                  {g.heading}
                </p>
              )}
              <div className="space-y-0.5">
                {g.items.map((item) => {
                  const active =
                    pathname === item.href ||
                    (item.href !== `/${section}` && pathname.startsWith(`${item.href}/`));
                  const Icon = item.icon;
                  return (
                    <Link
                      key={`${item.href}-${item.label}`}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-3 rounded-sm px-3 py-2 text-sm transition-colors",
                        active
                          ? "bg-frmjj-gold/15 font-medium text-white shadow-[inset_2px_0_0_var(--color-frmjj-gold)] rtl:shadow-[inset_-2px_0_0_var(--color-frmjj-gold)]"
                          : "hover:bg-white/10 hover:text-white",
                      )}
                    >
                      <Icon size={17} className="shrink-0" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <button
          type="button"
          onClick={logout}
          className="relative flex items-center gap-2 border-t border-white/10 px-5 py-4 text-sm text-cream/70 transition-colors hover:text-white"
        >
          <LogOut size={16} /> Logout
        </button>
      </aside>

      {/* Main */}
      <div className="flex flex-col">
        <header className="flex h-14 items-center justify-between border-b border-[#e8e4dc] bg-white px-6">
          <span className="font-display text-lg text-ink">{title}</span>
          <span className="flex items-center gap-2 text-sm text-neutral-500">
            {user ? (
              <>
                <span className="font-medium text-frmjj-greenink">{user.name}</span>
                <span className="rounded-full bg-frmjj-green/10 px-2 py-0.5 text-xs text-frmjj-green">
                  {user.role}
                </span>
              </>
            ) : (
              "…"
            )}
          </span>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
