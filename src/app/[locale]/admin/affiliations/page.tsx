"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc-client";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClubStatusBadge } from "@/components/status-badges";
import type { ClubStatus } from "@/lib/status";

const FILTERS = ["all", "APPROVED", "EXPIRED", "SUSPENDED"] as const;
const FILTER_LABEL: Record<(typeof FILTERS)[number], string> = {
  all: "All",
  APPROVED: "Approved",
  EXPIRED: "Expired",
  SUSPENDED: "Suspended",
};

/**
 * Federation: club affiliations for the active season. A club is EXPIRED until
 * the federation approves it (after receiving the season fee, outside the
 * platform); an approved club can be suspended, and a suspension lifted.
 */
export default function AdminAffiliationsPage() {
  const utils = trpc.useUtils();
  const q = trpc.affiliation.clubs.useQuery();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [suspending, setSuspending] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const refresh = () => utils.affiliation.clubs.invalidate();
  const approve = trpc.affiliation.approveClub.useMutation({
    onSuccess: () => {
      toast.success("Club approved for this season");
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });
  const suspend = trpc.affiliation.suspendClub.useMutation({
    onSuccess: () => {
      toast.success("Club suspended");
      setSuspending(null);
      setNote("");
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });

  const clubs = useMemo(() => {
    let list = q.data?.clubs ?? [];
    if (query.trim()) {
      const s = query.toLowerCase();
      list = list.filter(
        (c) => c.name.toLowerCase().includes(s) || c.league.name.toLowerCase().includes(s) || (c.city ?? "").toLowerCase().includes(s),
      );
    }
    if (filter !== "all") list = list.filter((c) => c.status === filter);
    return list;
  }, [q.data, query, filter]);

  const counts = useMemo(() => {
    const all = q.data?.clubs ?? [];
    const by = (s: ClubStatus) => all.filter((c) => c.status === s).length;
    return { all: all.length, APPROVED: by("APPROVED"), EXPIRED: by("EXPIRED"), SUSPENDED: by("SUSPENDED") };
  }, [q.data]);

  const busy = approve.isPending || suspend.isPending;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-frmjj-greenink">Club affiliations</h1>
        <p className="mt-1 text-sm text-neutral-500">
          {q.data?.season ? `Season ${q.data.season.name}` : "No active season set — approvals are disabled"}
          {" · "}Approve a club once the federation has received its season fee.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Search club, city or league…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="max-w-xs"
        />
        <div className="flex gap-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full px-3 py-1 text-xs ${
                filter === f ? "bg-frmjj-green text-white" : "bg-neutral-100 text-neutral-600"
              }`}
            >
              {FILTER_LABEL[f]} ({counts[f]})
            </button>
          ))}
        </div>
      </div>

      {q.isLoading && <p className="text-neutral-400">Loading…</p>}

      <div className="surface overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b bg-sand/60 text-left text-neutral-500">
            <tr>
              <th className="px-4 py-2">Club</th>
              <th className="px-4 py-2">League</th>
              <th className="px-4 py-2">Athletes</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {clubs.map((c) => (
              <tr key={c.id} className="border-b align-top last:border-0">
                <td className="px-4 py-2">
                  <Link href={`/admin/clubs/${c.id}`} className="font-medium text-frmjj-greenink hover:underline">
                    {c.name}
                  </Link>
                  {c.city && <p className="text-xs text-neutral-400">{c.city}</p>}
                </td>
                <td className="px-4 py-2 text-neutral-600">{c.league.name}</td>
                <td className="px-4 py-2 text-neutral-600">{c.athleteCount}</td>
                <td className="px-4 py-2">
                  <ClubStatusBadge status={c.status} />
                  {c.status === "SUSPENDED" && c.note && (
                    <p className="mt-1 max-w-xs text-xs text-neutral-500">{c.note}</p>
                  )}
                </td>
                <td className="px-4 py-2 text-right">
                  {suspending === c.id ? (
                    <div className="flex flex-col items-end gap-2">
                      <Input
                        placeholder="Reason (optional)"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className="h-8 w-56 text-xs"
                      />
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => setSuspending(null)}>
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={busy}
                          onClick={() => suspend.mutate({ clubId: c.id, note: note.trim() || undefined })}
                        >
                          Confirm suspension
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-end gap-2">
                      {c.status !== "APPROVED" && (
                        <Button
                          size="sm"
                          disabled={busy || !q.data?.season}
                          onClick={() => approve.mutate({ clubId: c.id })}
                        >
                          {c.status === "SUSPENDED" ? "Lift suspension" : "Approve (fee received)"}
                        </Button>
                      )}
                      {c.status === "APPROVED" && (
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => setSuspending(c.id)}>
                          Suspend
                        </Button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {!q.isLoading && clubs.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-neutral-400">
                  No clubs match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
