"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, AlertTriangle, Users, UserPlus } from "lucide-react";
import { trpc } from "@/lib/trpc-client";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AthleteForm } from "@/components/athlete-form";
import { CoverageBadge, type Coverage } from "@/components/coverage";
import { AthleteStatusBadge, ClubStatusBadge } from "@/components/status-badges";
import { beltLabelFor } from "@/config/grading";

export default function ClubDetailPage() {
  const { id } = useParams<{ id: string }>();
  const utils = trpc.useUtils();
  const detail = trpc.org.clubDetail.useQuery({ clubId: id });
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | Coverage>("all");
  const [showForm, setShowForm] = useState(false);

  const athletes = useMemo(() => {
    let list = detail.data?.athletes ?? [];
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter((a) => `${a.firstName} ${a.lastName}`.toLowerCase().includes(q));
    }
    if (filter !== "all") list = list.filter((a) => a.coverage === filter);
    return list;
  }, [detail.data, query, filter]);

  if (detail.isLoading) return <p className="text-neutral-400">Loading…</p>;
  if (!detail.data) return <p className="text-frmjj-red">Club not found.</p>;
  const { club, athletes: all, clubStatus, season } = detail.data;
  const uninsured = all.filter((a) => a.coverage === "uninsured").length;
  const expiring = all.filter((a) => a.coverage === "expiring").length;

  return (
    <div className="space-y-6">
      <Link href="/admin/leagues" className="inline-flex items-center gap-1 text-sm text-frmjj-green hover:underline">
        <ArrowLeft size={14} /> Leagues &amp; clubs
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-bold text-frmjj-greenink">{club.name}</h1>
            <ClubStatusBadge status={clubStatus} />
          </div>
          <p className="mt-1 text-sm text-neutral-500">
            {[club.city, club.league.name].filter(Boolean).join(" · ")} · {all.length} athletes
            {season ? ` · Season ${season.name}` : ""}
          </p>
        </div>
        <Button onClick={() => setShowForm((v) => !v)}>
          <UserPlus size={15} /> {showForm ? "Close" : "Add athlete"}
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardContent>
            <AthleteForm
              clubId={id}
              onCancel={() => setShowForm(false)}
              onCreated={() => {
                setShowForm(false);
                utils.org.clubDetail.invalidate({ clubId: id });
              }}
            />
          </CardContent>
        </Card>
      )}

      {uninsured > 0 && (
        <div className="flex items-center gap-3 rounded-lg border border-frmjj-red/30 bg-frmjj-red/5 px-4 py-3 text-sm text-frmjj-red">
          <AlertTriangle size={18} />
          <span>
            <strong>{uninsured}</strong> athlete(s) without active insurance
            {expiring > 0 && <> · <strong>{expiring}</strong> expiring soon</>}.
          </span>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <Input placeholder="Search athletes…" value={query} onChange={(e) => setQuery(e.target.value)} className="max-w-xs" />
        <div className="flex gap-1">
          {(["all", "active", "expiring", "uninsured"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full px-3 py-1 text-xs capitalize ${
                filter === f ? "bg-frmjj-green text-white" : "bg-neutral-100 text-neutral-600"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Athletes */}
      <div className="surface overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b bg-sand/60 text-left text-neutral-500">
            <tr>
              <th className="px-4 py-2">Athlete</th>
              <th className="px-4 py-2">Belt</th>
              <th className="px-4 py-2">License</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Insurance</th>
            </tr>
          </thead>
          <tbody>
            {athletes.map((a) => (
              <tr key={a.id} className="border-b last:border-0 hover:bg-sand/40">
                <td className="px-4 py-2 font-medium">
                  <Link href={`/admin/athletes/${a.id}`} className="text-frmjj-greenink hover:text-frmjj-green hover:underline">
                    {a.firstName} {a.lastName}
                  </Link>
                </td>
                <td className="px-4 py-2 text-neutral-600">{beltLabelFor(a.gradingSystem, a.currentBelt)}</td>
                <td className="px-4 py-2 text-neutral-400">{a.licenseNo ?? "—"}</td>
                <td className="px-4 py-2">
                  <AthleteStatusBadge status={a.status} requested={a.licenseRequested} />
                </td>
                <td className="px-4 py-2"><CoverageBadge coverage={a.coverage} /></td>
              </tr>
            ))}
            {athletes.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-neutral-400">
                  <Users size={20} className="mx-auto mb-2 opacity-50" />
                  No athletes match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
