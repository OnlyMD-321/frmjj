"use client";

import { ArrowLeftRight, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface NameMatch {
  id: string;
  firstName: string;
  lastName: string;
  birthYear: number;
  club: string;
  league: string;
}

/**
 * Shown when a name the club entered already belongs to athlete(s) affiliated
 * to another club: "transfer?" yes (pick the athlete) / no (different person).
 */
export function TransferMatches({
  matches,
  busy,
  onTransfer,
  onNewAthlete,
  newLabel = "No — it's a different person, register a new athlete",
}: {
  matches: NameMatch[];
  busy?: boolean;
  onTransfer: (athleteId: string) => void;
  onNewAthlete: () => void;
  newLabel?: string;
}) {
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-4">
      <p className="text-sm font-medium text-amber-900">
        {matches.length === 1
          ? "An athlete with this name is already affiliated to another club."
          : `${matches.length} athletes with this name are already affiliated to other clubs.`}{" "}
        Is this the same person? Request a transfer?
      </p>
      <ul className="mt-3 space-y-2">
        {matches.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-white px-3 py-2 text-sm">
            <span>
              <span className="font-medium text-frmjj-greenink">
                {m.firstName} {m.lastName}
              </span>
              <span className="text-neutral-500">
                {" "}· born {m.birthYear} · {m.club} ({m.league})
              </span>
            </span>
            <Button size="sm" disabled={busy} onClick={() => onTransfer(m.id)}>
              <ArrowLeftRight size={14} /> Yes — request transfer
            </Button>
          </li>
        ))}
      </ul>
      <Button size="sm" variant="outline" className="mt-3" disabled={busy} onClick={onNewAthlete}>
        <UserPlus size={14} /> {newLabel}
      </Button>
    </div>
  );
}
