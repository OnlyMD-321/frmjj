"use client";

import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const DEFAULT_PREMIUM = 150; // MAD

/** Club submits annual insurance renewals for the active season. */
export default function ClubInsurancePage() {
  const utils = trpc.useUtils();
  const season = trpc.seasons.active.useQuery();
  const athletes = trpc.athletes.list.useQuery({});
  const [amounts, setAmounts] = useState<Record<string, number>>({});

  const submit = trpc.insurance.submit.useMutation({
    onSuccess: () => {
      toast.success("Renewal submitted for approval");
      utils.insurance.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-frmjj-green">Insurance Renewals</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Active season:{" "}
          <strong>{season.data?.name ?? "— none set —"}</strong>
        </p>
      </div>

      {!season.data && (
        <p className="text-frmjj-red">No active season. Contact the federation.</p>
      )}

      {season.data && (
        <Card>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead className="border-b bg-neutral-50 text-left text-neutral-500">
                <tr>
                  <th className="px-4 py-2">Athlete</th>
                  <th className="px-4 py-2">Amount (MAD)</th>
                  <th className="px-4 py-2"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {athletes.data?.map((a) => (
                  <tr key={a.id} className="border-b last:border-0">
                    <td className="px-4 py-2 font-medium">
                      {a.firstName} {a.lastName}
                    </td>
                    <td className="px-4 py-2">
                      <Input
                        type="number"
                        className="h-8 w-28"
                        value={amounts[a.id] ?? DEFAULT_PREMIUM}
                        onChange={(e) =>
                          setAmounts({ ...amounts, [a.id]: Number(e.target.value) })
                        }
                      />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={submit.isPending}
                        onClick={() =>
                          submit.mutate({
                            athleteId: a.id,
                            seasonId: season.data!.id,
                            amount: amounts[a.id] ?? DEFAULT_PREMIUM,
                          })
                        }
                      >
                        Submit renewal
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
