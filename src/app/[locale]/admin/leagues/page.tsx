"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, AlertTriangle, Users, Building2, Plus } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc-client";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CoverageChips } from "@/components/coverage";

export default function AdminLeaguesPage() {
  const overview = trpc.org.leaguesOverview.useQuery();
  const [query, setQuery] = useState("");
  const [alertsOnly, setAlertsOnly] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const leagues = useMemo(() => {
    let list = overview.data?.leagues ?? [];
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (l) => l.name.toLowerCase().includes(q) || (l.region ?? "").toLowerCase().includes(q),
      );
    }
    if (alertsOnly) list = list.filter((l) => l.uninsured > 0 || l.expiring > 0);
    return list;
  }, [overview.data, query, alertsOnly]);

  const totals = useMemo(() => {
    const ls = overview.data?.leagues ?? [];
    return {
      clubs: ls.reduce((s, l) => s + l.clubCount, 0),
      athletes: ls.reduce((s, l) => s + l.athletes, 0),
      uninsured: ls.reduce((s, l) => s + l.uninsured, 0),
      expiring: ls.reduce((s, l) => s + l.expiring, 0),
    };
  }, [overview.data]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-frmjj-greenink">Leagues &amp; Clubs</h1>
        <p className="mt-1 text-sm text-neutral-500">
          {overview.data?.season
            ? `Active season: ${overview.data.season.name}`
            : "No active season set"}
        </p>
      </div>

      {/* Federation-wide alert banner */}
      {totals.uninsured > 0 && (
        <div className="flex items-center gap-3 rounded-lg border border-frmjj-red/30 bg-frmjj-red/5 px-4 py-3 text-sm text-frmjj-red">
          <AlertTriangle size={18} />
          <span>
            <strong>{totals.uninsured}</strong> athlete(s) without active insurance
            {totals.expiring > 0 && (
              <>
                {" · "}
                <strong>{totals.expiring}</strong> expiring within 30 days
              </>
            )}
            .
          </span>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search leagues…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="max-w-xs"
        />
        <label className="flex items-center gap-2 text-sm text-neutral-600">
          <input
            type="checkbox"
            checked={alertsOnly}
            onChange={(e) => setAlertsOnly(e.target.checked)}
          />
          Only with alerts
        </label>
        <span className="ms-auto text-sm text-neutral-400">
          {totals.clubs} clubs · {totals.athletes} athletes
        </span>
      </div>

      {/* League grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        {leagues.map((l) => {
          const expanded = open[l.id];
          const hasAlert = l.uninsured > 0;
          return (
            <div
              key={l.id}
              className={`surface overflow-hidden ${hasAlert ? "ring-1 ring-frmjj-red/30" : ""}`}
            >
              <button
                type="button"
                onClick={() => setOpen((o) => ({ ...o, [l.id]: !o[l.id] }))}
                className="flex w-full items-center justify-between gap-3 p-5 text-left"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                    <h2 className="truncate font-display font-bold text-frmjj-greenink">{l.name}</h2>
                    {hasAlert && (
                      <span className="flex items-center gap-1 rounded-full bg-frmjj-red/10 px-2 py-0.5 text-xs font-medium text-frmjj-red">
                        <AlertTriangle size={12} /> {l.uninsured}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 flex items-center gap-3 ps-6 text-xs text-neutral-500">
                    <span className="inline-flex items-center gap-1">
                      <Building2 size={12} /> {l.clubCount}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users size={12} /> {l.athletes}
                    </span>
                  </p>
                </div>
                <CoverageChips active={l.active} expiring={l.expiring} uninsured={l.uninsured} />
              </button>

              {expanded && (
                <div className="border-t border-frmjj-gold/20 bg-sand/50 p-4">
                  <ClubsGrid leagueId={l.id} clubs={l.clubs} onChange={() => overview.refetch()} />
                </div>
              )}
            </div>
          );
        })}
        {overview.isLoading && <p className="text-neutral-400">Loading…</p>}
        {!overview.isLoading && leagues.length === 0 && (
          <p className="text-neutral-400">No leagues match.</p>
        )}
      </div>
    </div>
  );
}

function ClubsGrid({
  leagueId,
  clubs,
  onChange,
}: {
  leagueId: string;
  clubs: {
    id: string;
    name: string;
    city: string | null;
    athleteCount: number;
    active: number;
    expiring: number;
    uninsured: number;
  }[];
  onChange: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");

  const create = trpc.clubs.create.useMutation({
    onSuccess: () => {
      toast.success("Club created");
      setAdding(false);
      setName("");
      setCity("");
      onChange();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        {clubs.map((c) => (
          <Link
            key={c.id}
            href={`/admin/clubs/${c.id}`}
            className="flex items-center justify-between rounded-md border border-frmjj-gold/20 bg-cream px-3 py-2 transition hover:border-frmjj-green"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-frmjj-greenink">{c.name}</p>
              <p className="text-xs text-neutral-400">
                {c.city ?? "—"} · {c.athleteCount} athletes
              </p>
            </div>
            <CoverageChips active={c.active} expiring={c.expiring} uninsured={c.uninsured} />
          </Link>
        ))}
        {clubs.length === 0 && <p className="text-sm text-neutral-400">No clubs yet.</p>}
      </div>

      {adding ? (
        <form
          className="flex flex-wrap items-end gap-2 rounded-md border border-frmjj-gold/30 bg-cream p-3"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate({ name, city: city || undefined, leagueId });
          }}
        >
          <Input placeholder="Club name" required value={name} onChange={(e) => setName(e.target.value)} className="h-9 max-w-[180px]" />
          <Input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} className="h-9 max-w-[140px]" />
          <Button type="submit" size="sm" disabled={create.isPending}>Save</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
        </form>
      ) : (
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <Plus size={14} /> Add club
        </Button>
      )}
    </div>
  );
}
