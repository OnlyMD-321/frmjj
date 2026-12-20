"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { Belt, GradingSystem } from "@prisma/client";
import { trpc } from "@/lib/trpc-client";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { GRADING_SYSTEMS, beltsFor } from "@/config/grading";
import { TransferMatches, type NameMatch } from "@/components/transfer-matches";

/**
 * Reusable "create athlete" form. The grading-system selector drives the belt
 * options. Used by the club portal and the admin club page.
 *
 * With `checkTransfers` (club portal), the name is first checked against
 * athletes affiliated to other clubs: on a match the club chooses between a
 * transfer request and registering a different person.
 */
export function AthleteForm({
  clubId,
  onCreated,
  onCancel,
  checkTransfers = false,
  sportdataProfileId,
  initial,
}: {
  clubId: string;
  onCreated: () => void;
  onCancel?: () => void;
  checkTransfers?: boolean;
  /** Adding an athlete found in the Sportdata register: links the entry. */
  sportdataProfileId?: string;
  initial?: { firstName?: string; lastName?: string; gender?: "MALE" | "FEMALE" };
}) {
  const utils = trpc.useUtils();
  const [matches, setMatches] = useState<NameMatch[] | null>(null);
  const [checking, setChecking] = useState(false);
  const requestTransfer = trpc.club.requestTransfer.useMutation({
    onSuccess: () => {
      toast.success("Transfer request sent to the federation");
      setMatches(null);
      onCreated();
    },
    onError: (e) => toast.error(e.message),
  });
  const [form, setForm] = useState({
    firstName: initial?.firstName ?? "",
    lastName: initial?.lastName ?? "",
    firstNameAr: "",
    lastNameAr: "",
    dateOfBirth: "",
    gender: (initial?.gender ?? "MALE") as "MALE" | "FEMALE",
    gradingSystem: "TRADITIONAL" as GradingSystem,
    currentBelt: "WHITE" as Belt,
    nationalId: "",
    weight: "",
  });

  const beltOptions = beltsFor(form.gradingSystem);

  const create = trpc.athletes.create.useMutation({
    onSuccess: () => {
      toast.success(checkTransfers ? "Athlete registered — licence requested" : "Athlete registered");
      setMatches(null);
      onCreated();
    },
    onError: (e) => toast.error(e.message),
  });

  function createAthlete() {
    create.mutate({
          clubId,
          firstName: form.firstName,
          lastName: form.lastName,
          firstNameAr: form.firstNameAr || undefined,
          lastNameAr: form.lastNameAr || undefined,
          dateOfBirth: new Date(form.dateOfBirth),
          gender: form.gender,
          gradingSystem: form.gradingSystem,
          currentBelt: form.currentBelt,
          nationalId: form.nationalId || undefined,
          weight: form.weight ? Number(form.weight) : undefined,
          sportdataProfileId,
        });
  }

  async function submit() {
    if (!form.dateOfBirth) {
      toast.error("Date of birth is required");
      return;
    }
    if (!checkTransfers) return createAthlete();
    setChecking(true);
    try {
      const [found] = await utils.club.findMatches.fetch({
        people: [{ firstName: form.firstName, lastName: form.lastName }],
      });
      if (found.length > 0) setMatches(found);
      else createAthlete();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not check existing athletes");
    } finally {
      setChecking(false);
    }
  }

  const busy = create.isPending || checking || requestTransfer.isPending;

  return (
    <form
      className="grid grid-cols-2 gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div>
        <Label>First name</Label>
        <Input required value={form.firstName} onChange={(e) => { setForm({ ...form, firstName: e.target.value }); setMatches(null); }} />
      </div>
      <div>
        <Label>Last name</Label>
        <Input required value={form.lastName} onChange={(e) => { setForm({ ...form, lastName: e.target.value }); setMatches(null); }} />
      </div>
      <div>
        <Label>الاسم (Arabic first name)</Label>
        <Input dir="rtl" value={form.firstNameAr} onChange={(e) => setForm({ ...form, firstNameAr: e.target.value })} />
      </div>
      <div>
        <Label>النسب (Arabic last name)</Label>
        <Input dir="rtl" value={form.lastNameAr} onChange={(e) => setForm({ ...form, lastNameAr: e.target.value })} />
      </div>
      <div>
        <Label>Date of birth</Label>
        <DatePicker
          value={form.dateOfBirth}
          onChange={(v) => setForm({ ...form, dateOfBirth: v })}
          placeholder="jj/mm/aaaa"
          yearTo={new Date().getFullYear()}
        />
      </div>
      <div>
        <Label>Gender</Label>
        <SelectField
          value={form.gender}
          onValueChange={(v) => setForm({ ...form, gender: v as "MALE" | "FEMALE" })}
          options={[
            { value: "MALE", label: "Male" },
            { value: "FEMALE", label: "Female" },
          ]}
        />
      </div>

      <div>
        <Label>Grading system</Label>
        <SelectField
          value={form.gradingSystem}
          // Reset belt to White (valid in both systems) when switching.
          onValueChange={(v) => setForm({ ...form, gradingSystem: v as GradingSystem, currentBelt: "WHITE" })}
          options={GRADING_SYSTEMS.map((g) => ({ value: g.value, label: g.label }))}
        />
      </div>
      <div>
        <Label>Belt / grade</Label>
        <SelectField
          value={form.currentBelt}
          onValueChange={(v) => setForm({ ...form, currentBelt: v as Belt })}
          options={beltOptions.map((b) => ({ value: b.value, label: b.fr }))}
        />
      </div>

      <div>
        <Label>National ID (optional)</Label>
        <Input value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} />
      </div>
      <div>
        <Label>Weight kg (optional)</Label>
        <Input type="number" step="0.1" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} />
      </div>

      {matches && (
        <div className="col-span-2">
          <TransferMatches
            matches={matches}
            busy={busy}
            onTransfer={(athleteId) => requestTransfer.mutate({ athleteId })}
            onNewAthlete={createAthlete}
          />
        </div>
      )}

      <div className="col-span-2 flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        )}
        {!matches && (
          <Button type="submit" disabled={busy}>Save athlete</Button>
        )}
      </div>
    </form>
  );
}
