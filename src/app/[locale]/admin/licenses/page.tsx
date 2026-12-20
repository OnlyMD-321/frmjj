"use client";

import { toast } from "sonner";
import { trpc } from "@/lib/trpc-client";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { ClubStatusBadge } from "@/components/status-badges";

/**
 * Federation queue: athlete licence requests for the active season, submitted
 * by clubs. Approval makes the athlete ACTIVE and, on the athlete's first
 * licence, assigns the next FRMJJ-#### number.
 */
export default function AdminLicensesPage() {
  const utils = trpc.useUtils();
  const q = trpc.affiliation.licenseRequests.useQuery();

  const approve = trpc.affiliation.approveLicense.useMutation({
    onSuccess: (r) => {
      toast.success(`Licence approved · ${r.licenseNo}`);
      utils.affiliation.licenseRequests.invalidate();
      utils.affiliation.pendingCounts.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const requests = q.data?.requests ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-frmjj-greenink">Licence requests</h1>
        <p className="mt-1 text-sm text-neutral-500">
          {q.data?.season ? `Season ${q.data.season.name}` : "No active season set"} · {requests.length} pending
        </p>
      </div>

      {q.isLoading && <p className="text-neutral-400">Loading…</p>}
      {!q.isLoading && requests.length === 0 && (
        <p className="text-neutral-400">No licence requests awaiting approval.</p>
      )}

      {requests.length > 0 && (
        <div className="surface overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b bg-sand/60 text-left text-neutral-500">
              <tr>
                <th className="px-4 py-2">Athlete</th>
                <th className="px-4 py-2">Born</th>
                <th className="px-4 py-2">Club</th>
                <th className="px-4 py-2">Club status</th>
                <th className="px-4 py-2">Requested</th>
                <th className="px-4 py-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id} className="border-b last:border-0">
                  <td className="px-4 py-2">
                    <Link href={`/admin/athletes/${r.athlete.id}`} className="font-medium text-frmjj-greenink hover:underline">
                      {r.athlete.firstName} {r.athlete.lastName}
                    </Link>
                    <p className="text-xs text-neutral-400">
                      {r.athlete.licenseNo ? `Renewal · ${r.athlete.licenseNo}` : "First licence"}
                    </p>
                  </td>
                  <td className="px-4 py-2 text-neutral-600">
                    {new Date(r.athlete.dateOfBirth).toLocaleDateString("fr-MA")}
                  </td>
                  <td className="px-4 py-2">
                    <span className="text-neutral-700">{r.club.name}</span>
                    <p className="text-xs text-neutral-400">{r.club.league}</p>
                  </td>
                  <td className="px-4 py-2"><ClubStatusBadge status={r.clubStatus} /></td>
                  <td className="px-4 py-2 text-neutral-500">
                    {new Date(r.requestedAt).toLocaleDateString("fr-MA")}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Button size="sm" disabled={approve.isPending} onClick={() => approve.mutate({ id: r.id })}>
                      Approve
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
