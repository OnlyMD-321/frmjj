"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { trpc } from "@/lib/trpc-client";
import { Link } from "@/i18n/navigation";
import { Input } from "@/components/ui/input";
import { AthleteStatusBadge, ClubStatusBadge } from "@/components/status-badges";
import { beltLabelFor } from "@/config/grading";

const FILTERS = ["all", "ACTIVE", "INACTIVE", "SUSPENDED"] as const;
const FILTER_LABEL = { all: "All", ACTIVE: "Active", INACTIVE: "Inactive", SUSPENDED: "Suspended" } as const;

/** League portal (read-only): one club of the league and its athletes' statuses. */
export default function LeagueClubPage() {
  const { id } = useParams<{ id: string }>();
  const q = trpc.league.clubDetail.useQuery({ clubId: id });
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");

  const athletes = useMemo(() => {
    let list = q.data?.athletes ?? [];
    if (query.trim()) {
      const s = query.toLowerCase();
      list = list.filter(
        (a) => `${a.firstName} ${a.lastName}`.toLowerCase().includes(s) || (a.licenseNo ?? "").toLowerCase().includes(s),
      );
    }
    if (filter !== "all") list = list.filter((a) => a.status === filter);
    return list;
  }, [q.data, query, filter]);

  if (q.isLoading) return <p className="text-neutral-400">Loading…</p>;
  if (!q.data) return <p className="text-frmjj-red">{q.error?.message ?? "Club not found."}</p>;
  const { club, season, clubStatus } = q.data;

  return (
    <div className="space-y-6">
      <Link href="/league" className="inline-flex items-center gap-1 text-sm text-frmjj-green hover:underline">
        <ArrowLeft size={14} /> All clubs
      </Link>

      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold text-frmjj-greenink">{club.name}</h1>
          <ClubStatusBadge status={clubStatus} />
        </div>
        <p className="mt-1 text-sm text-neutral-500">
          {[club.city, season ? `Season ${season.name}` : "No active season"].filter(Boolean).join(" · ")} · read-only view
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input placeholder="Search name or licence…" value={query} onChange={(e) => setQuery(e.target.value)} className="max-w-xs" />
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
              <th className="px-4 py-2">Athlete</th>
              <th className="px-4 py-2">Born</th>
              <th className="px-4 py-2">Belt</th>
              <th className="px-4 py-2">Licence</th>
              <th className="px-4 py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {athletes.map((a) => (
              <tr key={a.id} className="border-b last:border-0">
                <td className="px-4 py-2 font-medium text-frmjj-greenink">{a.firstName} {a.lastName}</td>
                <td className="px-4 py-2 text-neutral-600">{new Date(a.dateOfBirth).toLocaleDateString("fr-MA")}</td>
                <td className="px-4 py-2 text-neutral-600">{beltLabelFor(a.gradingSystem, a.currentBelt)}</td>
                <td className="px-4 py-2 text-neutral-500">{a.licenseNo ?? "—"}</td>
                <td className="px-4 py-2"><AthleteStatusBadge status={a.status} requested={a.licenseRequested} /></td>
              </tr>
            ))}
            {athletes.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-neutral-400">No athletes match.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
