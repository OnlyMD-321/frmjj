"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select";
import { beltLabelFor } from "@/config/grading";

const BELTS = [
  "WHITE", "YELLOW", "ORANGE", "GREEN", "BLUE", "PURPLE", "BROWN",
  "BLACK_1_DAN", "BLACK_2_DAN",
] as const;

export default function TournamentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const utils = trpc.useUtils();
  const tournament = trpc.tournaments.adminGet.useQuery({ id });
  const [activeDivision, setActiveDivision] = useState<string | null>(null);
  const [showDivForm, setShowDivForm] = useState(false);

  const createDivision = trpc.tournaments.createDivision.useMutation({
    onSuccess: () => {
      toast.success("Division added");
      setShowDivForm(false);
      utils.tournaments.adminGet.invalidate({ id });
    },
    onError: (e) => toast.error(e.message),
  });

  if (tournament.isLoading) return <p className="text-neutral-500">Loading…</p>;
  if (!tournament.data) return <p className="text-frmjj-red">Tournament not found.</p>;
  const t = tournament.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-frmjj-green">{t.name}</h1>
        <p className="text-sm text-neutral-500">
          {t.level} · {t.season.name} · {t.status}
        </p>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Divisions</h2>
        <Button size="sm" onClick={() => setShowDivForm((v) => !v)}>
          {showDivForm ? "Close" : "Add division"}
        </Button>
      </div>

      {showDivForm && (
        <DivisionForm
          onSubmit={(data) => createDivision.mutate({ tournamentId: id, ...data })}
          pending={createDivision.isPending}
        />
      )}

      <div className="flex flex-wrap gap-2">
        {t.divisions.map((d) => (
          <button
            key={d.id}
            onClick={() => setActiveDivision(d.id)}
            className={`rounded-md border px-3 py-1.5 text-sm ${
              activeDivision === d.id ? "border-frmjj-green bg-frmjj-green/10" : ""
            }`}
          >
            {d.name}{" "}
            <span className="text-neutral-400">
              ({d._count.registrations}/{d._count.matches}m)
            </span>
          </button>
        ))}
        {t.divisions.length === 0 && <p className="text-neutral-400">No divisions yet.</p>}
      </div>

      {activeDivision && <DivisionPanel divisionId={activeDivision} />}
    </div>
  );
}

function DivisionForm({
  onSubmit,
  pending,
}: {
  onSubmit: (d: {
    name: string;
    gender: "MALE" | "FEMALE";
    beltMin: (typeof BELTS)[number];
    beltMax: (typeof BELTS)[number];
    weightMax?: number;
  }) => void;
  pending: boolean;
}) {
  const [f, setF] = useState({
    name: "",
    gender: "MALE" as "MALE" | "FEMALE",
    beltMin: "WHITE" as (typeof BELTS)[number],
    beltMax: "BROWN" as (typeof BELTS)[number],
    weightMax: "",
  });
  return (
    <Card>
      <CardContent>
        <form
          className="grid grid-cols-2 gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({
              name: f.name,
              gender: f.gender,
              beltMin: f.beltMin,
              beltMax: f.beltMax,
              weightMax: f.weightMax ? Number(f.weightMax) : undefined,
            });
          }}
        >
          <div className="col-span-2">
            <Label>Name (e.g. Men -77kg)</Label>
            <Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </div>
          <div>
            <Label>Gender</Label>
            <SelectField
              value={f.gender}
              onValueChange={(v) => setF({ ...f, gender: v as "MALE" | "FEMALE" })}
              options={[
                { value: "MALE", label: "Male" },
                { value: "FEMALE", label: "Female" },
              ]}
            />
          </div>
          <div>
            <Label>Max weight (kg)</Label>
            <Input type="number" value={f.weightMax} onChange={(e) => setF({ ...f, weightMax: e.target.value })} />
          </div>
          <div>
            <Label>Belt min</Label>
            <SelectField
              value={f.beltMin}
              onValueChange={(v) => setF({ ...f, beltMin: v as (typeof BELTS)[number] })}
              options={BELTS.map((b) => ({ value: b, label: b }))}
            />
          </div>
          <div>
            <Label>Belt max</Label>
            <SelectField
              value={f.beltMax}
              onValueChange={(v) => setF({ ...f, beltMax: v as (typeof BELTS)[number] })}
              options={BELTS.map((b) => ({ value: b, label: b }))}
            />
          </div>
          <div className="col-span-2 flex justify-end">
            <Button type="submit" disabled={pending}>Add division</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function DivisionPanel({ divisionId }: { divisionId: string }) {
  const utils = trpc.useUtils();
  const regs = trpc.tournaments.listDivisionRegistrations.useQuery({ divisionId });
  const athletes = trpc.athletes.list.useQuery({});
  const [pick, setPick] = useState("");

  const register = trpc.tournaments.registerAthlete.useMutation({
    onSuccess: () => {
      toast.success("Athlete registered");
      utils.tournaments.listDivisionRegistrations.invalidate({ divisionId });
    },
    onError: (e) => toast.error(e.message),
  });
  const generate = trpc.tournaments.generateBracket.useMutation({
    onSuccess: (r) => {
      toast.success(`Bracket generated (${r.matches} matches)`);
      utils.tournaments.divisionBracket.invalidate({ divisionId });
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardContent className="space-y-3">
          <h3 className="font-semibold">Registrations ({regs.data?.length ?? 0})</h3>
          <div className="flex gap-2">
            <SelectField
              className="flex-1"
              placeholder="Select athlete…"
              value={pick}
              onValueChange={setPick}
              options={(athletes.data ?? []).map((a) => ({
                value: a.id,
                label: `${a.firstName} ${a.lastName} (${beltLabelFor(a.gradingSystem, a.currentBelt)})`,
              }))}
            />
            <Button
              disabled={!pick || register.isPending}
              onClick={() => register.mutate({ divisionId, athleteId: pick })}
            >
              Add
            </Button>
          </div>
          <ul className="text-sm">
            {regs.data?.map((r) => (
              <li key={r.id} className="border-b py-1 last:border-0">
                {r.athlete.firstName} {r.athlete.lastName}
                <span className="text-neutral-400"> · {r.status}</span>
              </li>
            ))}
          </ul>
          <Button
            variant="outline"
            disabled={generate.isPending || (regs.data?.length ?? 0) < 2}
            onClick={() => generate.mutate({ divisionId })}
          >
            Generate bracket
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <h3 className="mb-3 font-semibold">Bracket</h3>
          <Bracket divisionId={divisionId} />
        </CardContent>
      </Card>
    </div>
  );
}

function Bracket({ divisionId }: { divisionId: string }) {
  const utils = trpc.useUtils();
  const { data } = trpc.tournaments.divisionBracket.useQuery({ divisionId });
  const record = trpc.tournaments.recordScore.useMutation({
    onSuccess: () => {
      toast.success("Score recorded");
      utils.tournaments.divisionBracket.invalidate({ divisionId });
    },
    onError: (e) => toast.error(e.message),
  });

  if (!data || data.matches.length === 0) return <p className="text-neutral-400">No bracket yet.</p>;

  const rounds = [...new Set(data.matches.map((m) => m.round))].sort((a, b) => a - b);
  const nameOf = (id: string | null) => (id ? data.names[id] ?? "—" : "BYE");

  return (
    <div className="flex gap-6 overflow-x-auto">
      {rounds.map((round) => (
        <div key={round} className="min-w-[180px] space-y-3">
          <p className="text-xs font-semibold uppercase text-neutral-400">Round {round}</p>
          {data.matches
            .filter((m) => m.round === round)
            .map((m) => {
              const decided = m.status === "COMPLETED";
              return (
                <div key={m.id} className="rounded border p-2 text-sm">
                  {[m.athleteAId, m.athleteBId].map((aid, idx) => {
                    const isWinner = decided && m.winnerAthleteId === aid;
                    const canScore = !decided && m.athleteAId && m.athleteBId && aid;
                    return (
                      <button
                        key={idx}
                        disabled={!canScore || record.isPending}
                        onClick={() =>
                          aid &&
                          record.mutate({
                            matchId: m.id,
                            pointsA: idx === 0 ? 1 : 0,
                            pointsB: idx === 1 ? 1 : 0,
                            winnerAthleteId: aid,
                          })
                        }
                        className={`flex w-full justify-between rounded px-1 py-0.5 text-left ${
                          isWinner ? "font-semibold text-frmjj-green" : ""
                        } ${canScore ? "hover:bg-neutral-100" : ""}`}
                      >
                        <span>{nameOf(aid)}</span>
                        {isWinner && <span>✓</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
        </div>
      ))}
    </div>
  );
}
