"use client";

import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc-client";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

/**
 * Federation queue: transfer requests created by clubs. Approving moves the
 * athlete to the new club, records it in their club history, and moves their
 * licence for the active season with them.
 */
export default function AdminTransfersPage() {
  const utils = trpc.useUtils();
  const q = trpc.affiliation.transferRequests.useQuery();

  const review = trpc.affiliation.reviewTransfer.useMutation({
    onSuccess: (_r, vars) => {
      toast.success(vars.decision === "APPROVED" ? "Transfer approved" : "Transfer rejected");
      utils.affiliation.transferRequests.invalidate();
      utils.affiliation.pendingCounts.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const list = q.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-frmjj-greenink">Transfer requests</h1>
        <p className="mt-1 text-sm text-neutral-500">{list.length} pending</p>
      </div>

      {q.isLoading && <p className="text-neutral-400">Loading…</p>}
      {!q.isLoading && list.length === 0 && (
        <p className="text-neutral-400">No transfer requests awaiting review.</p>
      )}

      <div className="space-y-3">
        {list.map((t) => (
          <div key={t.id} className="surface flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="min-w-0">
              <Link href={`/admin/athletes/${t.athlete.id}`} className="font-medium text-frmjj-greenink hover:underline">
                {t.athlete.firstName} {t.athlete.lastName}
              </Link>
              <span className="ms-2 text-xs text-neutral-400">
                {t.athlete.licenseNo ?? "no licence no."} · born{" "}
                {new Date(t.athlete.dateOfBirth).toLocaleDateString("fr-MA")}
              </span>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-neutral-600">
                <span>
                  {t.fromClub.name} <span className="text-neutral-400">({t.fromClub.league.name})</span>
                </span>
                <ArrowRight size={14} className="text-frmjj-gold" />
                <span>
                  {t.toClub.name} <span className="text-neutral-400">({t.toClub.league.name})</span>
                </span>
              </p>
              <p className="mt-0.5 text-xs text-neutral-400">
                Requested {new Date(t.createdAt).toLocaleDateString("fr-MA")}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={review.isPending}
                onClick={() => review.mutate({ id: t.id, decision: "REJECTED" })}
              >
                Reject
              </Button>
              <Button
                size="sm"
                disabled={review.isPending}
                onClick={() => review.mutate({ id: t.id, decision: "APPROVED" })}
              >
                Approve transfer
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
