"use client";

import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc-client";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";

const LEVELS = ["REGIONAL", "NATIONAL", "THRONE_CUP", "INTERNATIONAL"] as const;

export default function AdminTournamentsPage() {
  const utils = trpc.useUtils();
  const list = trpc.tournaments.adminList.useQuery();
  const seasons = trpc.seasons.list.useQuery();
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-frmjj-green">Tournaments</h1>
        <Button onClick={() => setOpen((v) => !v)}>{open ? "Close" : "New tournament"}</Button>
      </div>

      {open && (
        <CreateForm
          seasons={(seasons.data ?? []).map((s) => ({ id: s.id, name: s.name }))}
          onDone={() => {
            setOpen(false);
            utils.tournaments.adminList.invalidate();
          }}
        />
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {list.data?.map((t) => (
          <Link key={t.id} href={`/admin/tournaments/${t.id}`}>
            <Card className="transition hover:shadow-md">
              <CardContent>
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">{t.name}</h2>
                  <span className="rounded bg-neutral-100 px-2 py-0.5 text-xs">{t.level}</span>
                </div>
                <p className="mt-1 text-sm text-neutral-500">
                  {t.season.name} · {t._count.divisions} divisions · {t.status}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

function CreateForm({
  seasons,
  onDone,
}: {
  seasons: { id: string; name: string }[];
  onDone: () => void;
}) {
  const [form, setForm] = useState({
    name: "",
    level: "NATIONAL" as (typeof LEVELS)[number],
    seasonId: seasons[0]?.id ?? "",
    startDate: "",
    endDate: "",
    city: "",
  });
  const create = trpc.tournaments.create.useMutation({
    onSuccess: () => {
      toast.success("Tournament created");
      onDone();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <Card>
      <CardContent>
        <form
          className="grid grid-cols-2 gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.startDate || !form.endDate) {
              toast.error("Start and end dates are required");
              return;
            }
            create.mutate({
              name: form.name,
              level: form.level,
              seasonId: form.seasonId,
              startDate: new Date(form.startDate),
              endDate: new Date(form.endDate),
              city: form.city || undefined,
            });
          }}
        >
          <div className="col-span-2">
            <Label>Name</Label>
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <Label>Level</Label>
            <SelectField
              value={form.level}
              onValueChange={(v) => setForm({ ...form, level: v as (typeof LEVELS)[number] })}
              options={LEVELS.map((l) => ({ value: l, label: l }))}
            />
          </div>
          <div>
            <Label>Season</Label>
            <SelectField
              placeholder="Select…"
              value={form.seasonId}
              onValueChange={(v) => setForm({ ...form, seasonId: v })}
              options={seasons.map((s) => ({ value: s.id, label: s.name }))}
            />
          </div>
          <div>
            <Label>Start date</Label>
            <DatePicker value={form.startDate} onChange={(v) => setForm({ ...form, startDate: v })} />
          </div>
          <div>
            <Label>End date</Label>
            <DatePicker value={form.endDate} onChange={(v) => setForm({ ...form, endDate: v })} />
          </div>
          <div className="col-span-2 flex justify-end">
            <Button type="submit" disabled={create.isPending || !form.seasonId}>Create</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
