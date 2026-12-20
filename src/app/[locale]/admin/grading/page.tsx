"use client";

import { toast } from "sonner";
import { trpc } from "@/lib/trpc-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/** Federation reviewers approve/reject club-submitted belt promotions. */
export default function GradingReviewPage() {
  const utils = trpc.useUtils();
  const pending = trpc.grading.pendingPromotions.useQuery();

  const review = trpc.grading.reviewPromotion.useMutation({
    onSuccess: (_, vars) => {
      toast.success(`Promotion ${vars.decision.toLowerCase()}`);
      utils.grading.pendingPromotions.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-frmjj-green">Belt Promotion Review</h1>

      {pending.isLoading && <p className="text-neutral-500">Loading…</p>}
      {pending.data?.length === 0 && (
        <p className="text-neutral-400">No promotions awaiting review.</p>
      )}

      <div className="space-y-3">
        {pending.data?.map((p) => (
          <Card key={p.id}>
            <CardContent className="flex items-center justify-between">
              <div>
                <p className="font-medium">
                  {p.athlete.firstName} {p.athlete.lastName}{" "}
                  <span className="text-neutral-400">· {p.athlete.club.name}</span>
                </p>
                <p className="text-sm text-neutral-500">
                  {p.fromBelt ?? "—"} → <strong>{p.toBelt}</strong>
                  {p.documentUrl && (
                    <>
                      {" · "}
                      <a className="text-frmjj-green underline" href={p.documentUrl} target="_blank">
                        document
                      </a>
                    </>
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={review.isPending}
                  onClick={() => review.mutate({ id: p.id, decision: "REJECTED" })}
                >
                  Reject
                </Button>
                <Button
                  size="sm"
                  disabled={review.isPending}
                  onClick={() => review.mutate({ id: p.id, decision: "APPROVED" })}
                >
                  Approve
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
