"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeftRight, Search, UserPlus } from "lucide-react";
import { trpc } from "@/lib/trpc-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AthleteForm } from "@/components/athlete-form";
import {
  MedalSummary,
  SportdataResultsTable,
} from "@/components/sportdata-results";

/**
 * Club portal: search the Sportdata register (Moroccan JJIF competitors).
 *  - not in any club → "Add to my club": the athlete form opens pre-filled;
 *    the club completes birth date etc. The athlete is created inactive with a
 *    licence request, like any new athlete.
 *  - already in another club → request a transfer (existing flow).
 */
export function SportdataSearch({
  clubId,
  onAdded,
}: {
  clubId: string;
  onAdded: () => void;
}) {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  // Search 300 ms after the user stops typing.
  useEffect(() => {
    const t = setTimeout(() => setQuery(input.trim()), 300);
    return () => clearTimeout(t);
  }, [input]);

  const utils = trpc.useUtils();
  const search = trpc.sportdata.search.useQuery(
    { query },
    { enabled: query.length >= 2 },
  );
  const results = trpc.sportdata.profileResults.useQuery(
    { profileId: preview ?? "" },
    { enabled: !!preview },
  );
  const transfer = trpc.club.requestTransfer.useMutation({
    onSuccess: () => {
      toast.success("Transfer request sent to the federation");
      onAdded();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-xl text-ink">
          Find an athlete on Sportdata
        </h2>
        <p className="mt-1 text-sm text-neutral-500">
          Moroccan competitors with international results (JJIF). Add one who is
          not in a club yet, then complete the missing details. The athlete
          stays inactive until the federation approves the licence.
        </p>
      </div>
      <div className="relative max-w-md">
        <Search
          size={16}
          className="absolute start-3 top-1/2 -translate-y-1/2 text-neutral-400"
        />
        <Input
          autoFocus
          className="ps-9"
          placeholder="Name, e.g. Houmine"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
      </div>

      {query.length >= 2 && search.isLoading && (
        <p className="text-sm text-neutral-400">Searching…</p>
      )}
      {search.data && search.data.length === 0 && (
        <p className="text-sm text-neutral-400">
          No Sportdata athlete matches “{query}”.
        </p>
      )}

      <ul className="space-y-3">
        {search.data?.map((p) => (
          <li
            key={p.id}
            className="rounded-md border border-[#e8e4dc] bg-white p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-medium text-ink">{p.fullName}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-neutral-500">
                  {p.gender === "FEMALE"
                    ? "Woman"
                    : p.gender === "MALE"
                      ? "Man"
                      : "Gender not published"}
                  <span>·</span>
                  {p.events} result{p.events === 1 ? "" : "s"}
                  {p.lastEventDate && (
                    <span>· last {p.lastEventDate.slice(0, 4)}</span>
                  )}
                  <MedalSummary medals={p.medals} />
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setPreview(preview === p.id ? null : p.id)}
                >
                  {preview === p.id ? "Hide results" : "Results"}
                </Button>
                {p.status === "free" && (
                  <Button
                    size="sm"
                    onClick={() => setAdding(adding === p.id ? null : p.id)}
                  >
                    <UserPlus size={14} />{" "}
                    {adding === p.id ? "Cancel" : "Add to my club"}
                  </Button>
                )}
                {p.status === "retired" && (
                  <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-600">
                    Now a {p.retiredAs?.toLowerCase()} · no longer competes
                  </span>
                )}
                {p.status === "yourClub" && (
                  <span className="rounded-full bg-frmjj-green/10 px-2.5 py-1 text-xs font-medium text-frmjj-green">
                    Already in your club
                  </span>
                )}
                {p.status === "otherClub" && p.athlete && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={transfer.isPending}
                    onClick={() =>
                      transfer.mutate({ athleteId: p.athlete!.id })
                    }
                  >
                    <ArrowLeftRight size={14} /> Request transfer
                  </Button>
                )}
              </div>
            </div>
            {p.status === "otherClub" && p.athlete && (
              <p className="mt-2 text-sm text-amber-800">
                Registered with {p.athlete.club} ({p.athlete.league}).
              </p>
            )}

            {preview === p.id && (
              <div className="mt-4">
                {results.isLoading ? (
                  <p className="text-sm text-neutral-400">Loading…</p>
                ) : (
                  results.data && (
                    <SportdataResultsTable
                      results={results.data.results}
                      sportdataIds={results.data.sportdataIds}
                    />
                  )
                )}
              </div>
            )}

            {adding === p.id && (
              <div className="mt-4 border-t border-[#e8e4dc] pt-4">
                <p className="mb-3 text-sm text-neutral-600">
                  Check the name spelling (Sportdata publishes it as{" "}
                  <b>{p.fullName}</b>) and complete the missing details.
                </p>
                <AthleteForm
                  clubId={clubId}
                  checkTransfers
                  sportdataProfileId={p.id}
                  initial={{
                    firstName: p.firstName ?? "",
                    lastName: p.lastName ?? "",
                    ...(p.gender && { gender: p.gender }),
                  }}
                  onCancel={() => setAdding(null)}
                  onCreated={() => {
                    setAdding(null);
                    void utils.sportdata.search.invalidate();
                    onAdded();
                  }}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
