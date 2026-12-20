"use client";

import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc-client";
import type { Belt } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SelectField } from "@/components/ui/select";
import { beltsFor, beltLabelFor } from "@/config/grading";

export default function ClubPromotionsPage() {
  const athletes = trpc.athletes.list.useQuery({});
  const [targets, setTargets] = useState<Record<string, string>>({});

  const submit = trpc.grading.submitPromotion.useMutation({
    onSuccess: () => toast.success("Promotion submitted — awaiting federation validation"),
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-frmjj-green">Belt Promotions</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Submit a grade for federation validation. Black-belt (Dan) ranks require
          a scheduled exam organised by the federation.
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-neutral-50 text-left text-neutral-500">
              <tr>
                <th className="px-4 py-2">Athlete</th>
                <th className="px-4 py-2">Current</th>
                <th className="px-4 py-2">Promote to</th>
                <th className="px-4 py-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {athletes.data?.map((a) => (
                <tr key={a.id} className="border-b last:border-0">
                  <td className="px-4 py-2 font-medium">
                    {a.firstName} {a.lastName}
                  </td>
                  <td className="px-4 py-2 text-neutral-500">
                    {beltLabelFor(a.gradingSystem, a.currentBelt)}
                  </td>
                  <td className="px-4 py-2">
                    <SelectField
                      className="h-9 w-44"
                      placeholder="Select…"
                      value={targets[a.id] ?? ""}
                      onValueChange={(v) => setTargets({ ...targets, [a.id]: v })}
                      options={beltsFor(a.gradingSystem)
                        .filter((b) => b.value !== "WHITE")
                        .map((b) => ({ value: b.value, label: b.fr }))}
                    />
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={submit.isPending || !targets[a.id]}
                      onClick={() =>
                        submit.mutate({ athleteId: a.id, toBelt: targets[a.id] as Belt })
                      }
                    >
                      Submit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
