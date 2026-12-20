"use client";

import { Users, Building2, MapPin, Award, ShieldCheck, Trophy, ArrowRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { trpc } from "@/lib/trpc-client";

/** Federation administration dashboard with headline KPIs + quick actions. */
export default function AdminHome() {
  const stats = trpc.stats.dashboard.useQuery();
  const s = stats.data;

  const cards: { label: string; value?: number; icon: LucideIcon; href: string; accent?: boolean }[] = [
    { label: "Athletes", value: s?.athletes, icon: Users, href: "/admin/leagues" },
    { label: "Clubs", value: s?.clubs, icon: Building2, href: "/admin/leagues" },
    { label: "Leagues", value: s?.leagues, icon: MapPin, href: "/admin/leagues" },
    { label: "Tournaments", value: s?.tournaments, icon: Trophy, href: "/admin/tournaments" },
    { label: "Promotions to review", value: s?.pendingPromotions, icon: Award, href: "/admin/grading", accent: true },
    { label: "Insurance to approve", value: s?.pendingInsurance, icon: ShieldCheck, href: "/admin/insurance", accent: true },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-frmjj-greenink">Dashboard</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Manage athletes, grading, insurance, tournaments, content, leagues &amp; clubs.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => {
          const Icon = c.icon;
          const pending = c.accent && (c.value ?? 0) > 0;
          return (
            <Link
              key={c.label}
              href={c.href}
              className={`surface lift group flex items-center justify-between p-5 ${
                pending ? "ring-1 ring-frmjj-red/40" : ""
              }`}
            >
              <div>
                <p className="text-sm text-neutral-500">{c.label}</p>
                <p className="mt-1 font-display text-3xl font-bold text-frmjj-greenink">
                  {c.value ?? "—"}
                </p>
              </div>
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-full ${
                  pending ? "bg-frmjj-red/10 text-frmjj-red" : "bg-frmjj-green/10 text-frmjj-green"
                }`}
              >
                <Icon size={20} />
              </span>
            </Link>
          );
        })}
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-400">
          Quick actions
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Review promotions", "/admin/grading"],
            ["Approve insurance", "/admin/insurance"],
            ["New tournament", "/admin/tournaments"],
            ["Publish news", "/admin/content"],
          ].map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="flex items-center justify-between rounded-md border border-frmjj-gold/30 bg-cream px-4 py-3 text-sm font-medium text-frmjj-greenink transition hover:border-frmjj-green hover:bg-frmjj-green/5"
            >
              {label}
              <ArrowRight size={15} className="text-frmjj-gold" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
