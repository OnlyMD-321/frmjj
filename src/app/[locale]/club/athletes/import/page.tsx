"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc-client";
import { useSession } from "@/lib/use-session";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TransferMatches, type NameMatch } from "@/components/transfer-matches";

type Row = {
  firstName: string;
  lastName: string;
  dateOfBirth: Date;
  gender: "MALE" | "FEMALE";
  currentBelt:
    | "WHITE" | "YELLOW" | "ORANGE" | "GREEN" | "BLUE" | "PURPLE" | "BROWN";
};

const SAMPLE = `firstName,lastName,dateOfBirth,gender,belt
Ahmed,Bennani,2005-03-14,MALE,WHITE
Salma,Idrissi,2007-11-02,FEMALE,YELLOW`;

const VALID_BELTS = ["WHITE", "YELLOW", "ORANGE", "GREEN", "BLUE", "PURPLE", "BROWN"];

/** Parse pasted CSV into typed rows, collecting per-line errors. */
function parseCsv(text: string): { rows: Row[]; errors: string[] } {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  const errors: string[] = [];
  const rows: Row[] = [];
  // Skip an optional header row.
  const start = lines[0]?.toLowerCase().includes("firstname") ? 1 : 0;

  for (let i = start; i < lines.length; i++) {
    const [firstName, lastName, dob, gender, belt] = lines[i].split(",").map((s) => s.trim());
    const lineNo = i + 1;
    if (!firstName || !lastName) {
      errors.push(`Line ${lineNo}: missing name`);
      continue;
    }
    const date = new Date(dob);
    if (Number.isNaN(date.getTime())) {
      errors.push(`Line ${lineNo}: invalid date "${dob}"`);
      continue;
    }
    const g = (gender || "").toUpperCase();
    if (g !== "MALE" && g !== "FEMALE") {
      errors.push(`Line ${lineNo}: gender must be MALE/FEMALE`);
      continue;
    }
    const b = (belt || "WHITE").toUpperCase();
    if (!VALID_BELTS.includes(b)) {
      errors.push(`Line ${lineNo}: invalid belt "${belt}"`);
      continue;
    }
    rows.push({
      firstName,
      lastName,
      dateOfBirth: date,
      gender: g as "MALE" | "FEMALE",
      currentBelt: b as Row["currentBelt"],
    });
  }
  return { rows, errors };
}

/** Per-row decision for names that match athletes of other clubs. */
type Choice = { kind: "new" } | { kind: "transfer"; athleteId: string };

export default function BulkImportPage() {
  const { user } = useSession();
  const router = useRouter();
  const utils = trpc.useUtils();
  const [text, setText] = useState("");
  const { rows, errors } = useMemo(() => parseCsv(text), [text]);
  // Name matches per row index (null = not checked yet), and the club's choices.
  const [matches, setMatches] = useState<NameMatch[][] | null>(null);
  const [choices, setChoices] = useState<Record<number, Choice>>({});
  const [busy, setBusy] = useState(false);

  const conflicts = (matches ?? [])
    .map((m, i) => ({ i, m }))
    .filter((x) => x.m.length > 0);
  const unresolved = conflicts.filter((c) => !choices[c.i]).length;

  async function check() {
    setBusy(true);
    try {
      const found = await utils.club.findMatches.fetch({
        people: rows.map((r) => ({ firstName: r.firstName, lastName: r.lastName })),
      });
      setMatches(found);
      setChoices({});
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not check existing athletes");
    } finally {
      setBusy(false);
    }
  }

  async function runImport() {
    if (!user?.clubId || !matches) return;
    setBusy(true);
    try {
      const toCreate = rows.filter((_, i) => matches[i].length === 0 || choices[i]?.kind === "new");
      const transfers = Object.values(choices).flatMap((c) => (c.kind === "transfer" ? [c.athleteId] : []));
      let created = 0;
      if (toCreate.length > 0) {
        created = (await utils.client.athletes.createBulk.mutate({ clubId: user.clubId, athletes: toCreate })).count;
      }
      let sent = 0;
      const failed: string[] = [];
      for (const athleteId of transfers) {
        try {
          await utils.client.club.requestTransfer.mutate({ athleteId });
          sent++;
        } catch (e) {
          failed.push(e instanceof Error ? e.message : "transfer failed");
        }
      }
      toast.success(`${created} athlete(s) registered (licences requested) · ${sent} transfer request(s) sent`);
      if (failed.length) toast.error(`${failed.length} transfer request(s) failed: ${failed[0]}`);
      utils.club.overview.invalidate();
      router.push("/club/athletes");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold text-frmjj-green">Bulk Register Athletes</h1>
      <p className="text-sm text-neutral-500">
        Paste CSV rows: <code>firstName,lastName,dateOfBirth,gender,belt</code>. A header
        row is optional. Belt defaults to WHITE. Names are checked against athletes of
        other clubs before import; each new athlete&apos;s licence for the season is requested
        automatically.
      </p>

      <textarea
        className="h-48 w-full rounded-md border p-3 font-mono text-sm"
        placeholder={SAMPLE}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setMatches(null); // rows changed → names must be checked again
        }}
      />

      {errors.length > 0 && (
        <Card>
          <CardContent className="text-sm text-frmjj-red">
            <p className="mb-1 font-medium">{errors.length} row(s) skipped:</p>
            <ul className="list-inside list-disc">
              {errors.slice(0, 10).map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {matches && conflicts.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-amber-900">
            {conflicts.length} name(s) already belong to athletes of other clubs — choose for each:
          </p>
          {conflicts.map(({ i, m }) => {
            const c = choices[i];
            return (
              <div key={i}>
                <p className="mb-1 text-sm text-neutral-600">
                  Row: <strong>{rows[i].firstName} {rows[i].lastName}</strong>
                  {c && (
                    <span className="ms-2 text-frmjj-green">
                      → {c.kind === "new" ? "new athlete" : "transfer request"}{" "}
                      <button type="button" className="text-neutral-400 underline" onClick={() => {
                        const next = { ...choices };
                        delete next[i];
                        setChoices(next);
                      }}>
                        change
                      </button>
                    </span>
                  )}
                </p>
                {!c && (
                  <TransferMatches
                    matches={m}
                    onTransfer={(athleteId) => setChoices({ ...choices, [i]: { kind: "transfer", athleteId } })}
                    onNewAthlete={() => setChoices({ ...choices, [i]: { kind: "new" } })}
                    newLabel="No — different person, import as a new athlete"
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between">
        <span className="text-sm text-neutral-500">
          {rows.length} valid row(s)
          {matches ? (conflicts.length ? ` · ${unresolved} to decide` : " · no name conflicts") : ""}
        </span>
        {!matches ? (
          <Button disabled={!user?.clubId || rows.length === 0 || busy} onClick={() => void check()}>
            Check names
          </Button>
        ) : (
          <Button disabled={!user?.clubId || rows.length === 0 || unresolved > 0 || busy} onClick={() => void runImport()}>
            Import {rows.length}
          </Button>
        )}
      </div>
    </div>
  );
}
