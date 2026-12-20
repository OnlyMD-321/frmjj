"use client";

import { toast } from "sonner";
import { trpc } from "@/lib/trpc-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/** Federation queue: approve club-submitted annual insurance renewals. */
export default function AdminInsurancePage() {
  const utils = trpc.useUtils();
  const pending = trpc.insurance.pendingApprovals.useQuery();

  const approve = trpc.insurance.approve.useMutation({
    onSuccess: () => {
      toast.success("Insurance activated");
      utils.insurance.pendingApprovals.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-frmjj-green">Insurance Approvals</h1>

      {pending.isLoading && <p className="text-neutral-500">Loading…</p>}
      {pending.data?.length === 0 && (
        <p className="text-neutral-400">No renewals awaiting approval.</p>
      )}

      <div className="space-y-3">
        {pending.data?.map((i) => (
          <Card key={i.id}>
            <CardContent className="flex items-center justify-between">
              <div>
                <p className="font-medium">
                  {i.athlete.firstName} {i.athlete.lastName}{" "}
                  <span className="text-neutral-400">· {i.athlete.club.name}</span>
                </p>
                <p className="text-sm text-neutral-500">
                  Season {i.season.name} · {i.amount.toFixed(2)} {i.currency}
                  {i.athlete.licenseNo ? ` · ${i.athlete.licenseNo}` : ""}
                </p>
              </div>
              <Button
                size="sm"
                disabled={approve.isPending}
                onClick={() => approve.mutate({ id: i.id })}
              >
                Approve &amp; activate
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
