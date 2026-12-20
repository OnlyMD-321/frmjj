"use client";

import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc-client";
import { Link } from "@/i18n/navigation";
import { Input } from "@/components/ui/input";
import { ClubStatusBadge } from "@/components/status-badges";
import type { ClubStatus } from "@/lib/status";

const FILTERS = ["all", "APPROVED", "EXPIRED", "SUSPENDED"] as const;
const FILTER_LABEL = { all: "All", APPROVED: "Approved", EXPIRED: "Expired", SUSPENDED: "Suspended" } as const;

/**
 * League portal (read-only): the league's clubs with their affiliation status
 * for the active season and their athletes' licence statuses.
 */
export default function LeagueHome() {
  const q = trpc.league.overview.useQuery();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");

  const clubs = useMemo(() => {
    let list = q.data?.clubs ?? [];
    if (query.trim()) {
      const s = query.toLowerCase();
      list = list.filter((c) => c.name.toLowerCase().includes(s) || (c.city ?? "").toLowerCase().includes(s));
    }
    if (filter !== "all") list = list.filter((c) => c.status === filter);
    return list;
  }, [q.data, query, filter]);

  if (q.isLoading) return <p className="text-neutral-400">Loading…</p>;
  if (!q.data) return <p className="text-frmjj-red">{q.error?.message ?? "League not found."}</p>;
  const { league, season, clubs: all } = q.data;
  const byStatus = (s: ClubStatus) => all.filter((c) => c.status === s).length;
  const sum = (k: "athleteCount" | "ACTIVE" | "INACTIVE" | "SUSPENDED") => all.reduce((n, c) => n + c[k], 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-frmjj-greenink">{league.name}</h1>
        <p className="mt-1 text-sm text-neutral-500">
          {season ? `Season ${season.name}` : "No active season set"} · read-only view
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Clubs" value={all.length} hint={`${byStatus("APPROVED")} affiliated · ${byStatus("EXPIRED")} expired · ${byStatus("SUSPENDED")} suspended`} />
        <Stat label="Athletes" value={sum("athleteCount")} />
        <Stat label="Active athletes" value={sum("ACTIVE")} tone="text-frmjj-green" />
        <Stat label="Inactive / suspended" value={sum("INACTIVE") + sum("SUSPENDED")} tone="text-neutral-600" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input placeholder="Search clubs…" value={query} onChange={(e) => setQuery(e.target.value)} className="max-w-xs" />
        <div className="flex gap-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full px-3 py-1 text-xs ${filter === f ? "bg-frmjj-green text-white" : "bg-neutral-100 text-neutral-600"}`}
            >
              {FILTER_LABEL[f]}
            </button>
          ))}
        </div>
      </div>

      <div className="surface overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b bg-sand/60 text-left text-neutral-500">
            <tr>
              <th className="px-4 py-2">Club</th>
              <th className="px-4 py-2">Affiliation</th>
              <th className="px-4 py-2">Athletes</th>
              <th className="px-4 py-2">Active</th>
              <th className="px-4 py-2">Inactive</th>
              <th className="px-4 py-2">Suspended</th>
            </tr>
          </thead>
          <tbody>
            {clubs.map((c) => (
              <tr key={c.id} className="border-b last:border-0 hover:bg-sand/40">
                <td className="px-4 py-2">
                  <Link href={`/league/clubs/${c.id}`} className="font-medium text-frmjj-greenink hover:underline">
                    {c.name}
                  </Link>
                  {c.city && <p className="text-xs text-neutral-400">{c.city}</p>}
                </td>
                <td className="px-4 py-2"><ClubStatusBadge status={c.status} /></td>
                <td className="px-4 py-2 text-neutral-600">{c.athleteCount}</td>
                <td className="px-4 py-2 text-frmjj-green">{c.ACTIVE}</td>
                <td className="px-4 py-2 text-neutral-600">{c.INACTIVE}</td>
                <td className="px-4 py-2 text-frmjj-red">{c.SUSPENDED}</td>
              </tr>
            ))}
            {clubs.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-neutral-400">No clubs match.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ label, value, tone, hint }: { label: string; value: number; tone?: string; hint?: string }) {
  return (
    <div className="surface p-4">
      <p className={`font-display text-3xl font-bold ${tone ?? "text-frmjj-greenink"}`}>{value}</p>
      <p className="text-sm text-neutral-500">{label}</p>
      {hint && <p className="mt-1 text-xs text-neutral-400">{hint}</p>}
    </div>
  );
}
