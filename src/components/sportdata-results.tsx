"use client";

import { ExternalLink } from "lucide-react";
import { trpc } from "@/lib/trpc-client";
import type { SportdataResult } from "@/server/routers/sportdata";

const PROFILE_URL =
  "https://setopen.sportdata.org/jjifranking/ranking_main_competitor.php";
const EVENT_URL =
  "https://setopen.sportdata.org/jjifranking/ranking_event_results.php";

const DISCIPLINE: Record<string, string> = {
  "JIU-JITSU NO-GI": "Ne-Waza No-Gi",
  "JIU-JITSU": "Ne-Waza",
  "JU-JITSU FIGHTING": "Fighting",
  "JU-JITSU CONTACT HIF": "Contact",
  "JU-JITSU DUO": "Duo",
  "JU-JITSU SHOW": "Show",
};
const GENDER: Record<string, string> = {
  FEMALE: "Women",
  MALE: "Men",
  WOMEN: "Women",
  MEN: "Men",
  MIXED: "Mixed",
};

/** "ADULTS JU-JITSU FIGHTING FEMALE -63 KG" → "Adults · Fighting · Women -63 kg". */
export function formatCategory(raw: string): string {
  const m = raw.match(
    /^(ADULTS|U\d+)\s+(JIU-JITSU NO-GI|JIU-JITSU|JU-JITSU FIGHTING|JU-JITSU CONTACT HIF|JU-JITSU DUO|JU-JITSU SHOW)\s+(FEMALE|MALE|WOMEN|MEN|MIXED)\s*(.*)$/,
  );
  if (!m) return raw;
  const age = m[1] === "ADULTS" ? "Adults" : m[1];
  const weight = m[4] ? ` ${m[4].replace(/\s*KG$/i, " kg").toLowerCase()}` : "";
  return `${age} · ${DISCIPLINE[m[2]]} · ${GENDER[m[3]]}${weight}`;
}

const MEDAL = {
  1: "bg-frmjj-gold/20 text-[#8a6a1f]",
  2: "bg-neutral-200 text-neutral-700",
  3: "bg-[#f3e1d0] text-[#8a4b1f]",
} as const;

export function RankBadge({ rank }: { rank: number | null }) {
  if (!rank) return <span className="text-neutral-400">—</span>;
  const tone = MEDAL[rank as 1 | 2 | 3];
  return (
    <span
      className={`inline-flex min-w-7 justify-center rounded-full px-2 py-0.5 text-xs font-semibold ${tone ?? "text-neutral-600"}`}
    >
      {rank}
    </span>
  );
}

export function MedalSummary({
  medals,
}: {
  medals: { gold: number; silver: number; bronze: number };
}) {
  if (medals.gold + medals.silver + medals.bronze === 0) return null;
  return (
    <span className="inline-flex gap-1.5 text-xs">
      {medals.gold > 0 && (
        <span className={`rounded-full px-2 py-0.5 ${MEDAL[1]}`}>
          {medals.gold} gold
        </span>
      )}
      {medals.silver > 0 && (
        <span className={`rounded-full px-2 py-0.5 ${MEDAL[2]}`}>
          {medals.silver} silver
        </span>
      )}
      {medals.bronze > 0 && (
        <span className={`rounded-full px-2 py-0.5 ${MEDAL[3]}`}>
          {medals.bronze} bronze
        </span>
      )}
    </span>
  );
}

/** Results table, newest first, with links to the Sportdata profile(s). */
export function SportdataResultsTable({
  results,
  sportdataIds = [],
}: {
  results: SportdataResult[];
  sportdataIds?: string[];
}) {
  return (
    <div>
      {results.length === 0 ? (
        <p className="text-sm text-neutral-400">
          No results published on Sportdata.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-neutral-400">
              <tr>
                <th className="py-1.5 pe-3 font-medium">Date</th>
                <th className="py-1.5 pe-3 font-medium">Event</th>
                <th className="py-1.5 pe-3 font-medium">Category</th>
                <th className="py-1.5 font-medium">Rank</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r, i) => (
                <tr
                  key={`${r.date}-${r.category}-${i}`}
                  className="border-t border-[#e8e4dc]"
                >
                  <td className="whitespace-nowrap py-1.5 pe-3 text-neutral-500">
                    {r.date}
                  </td>
                  <td className="py-1.5 pe-3">
                    {r.event}
                    {r.hostCountry && (
                      <span className="text-neutral-400">
                        {" "}
                        ({r.hostCountry})
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 pe-3 text-neutral-600">
                    {formatCategory(r.category)}
                    {r.partner && (
                      <span className="block text-xs text-neutral-400">
                        with {r.partner}
                        {r.eventId && (
                          <a
                            href={`${EVENT_URL}?eventid=${r.eventId}`}
                            target="_blank"
                            rel="noreferrer"
                            className="ms-1.5 inline-flex items-center text-frmjj-green hover:underline"
                            aria-label="Event results on Sportdata"
                          >
                            <ExternalLink size={11} />
                          </a>
                        )}
                      </span>
                    )}
                  </td>
                  <td className="py-1.5">
                    <RankBadge rank={r.rank} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {sportdataIds.length > 0 && (
        <p className="mt-2 flex flex-wrap gap-3 text-xs text-neutral-400">
          Source: JJIF results on Sportdata
          {sportdataIds.map((id) => (
            <a
              key={id}
              href={`${PROFILE_URL}?ranking_country=MAR&ranking_competitor=${encodeURIComponent(id)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-frmjj-green hover:underline"
            >
              {id} <ExternalLink size={11} />
            </a>
          ))}
        </p>
      )}
    </div>
  );
}

/** Results of an athlete added from the register; renders nothing otherwise. */
export function AthleteSportdataResults({
  athleteId,
  title = true,
}: {
  athleteId: string;
  title?: boolean;
}) {
  const q = trpc.sportdata.forAthlete.useQuery({ athleteId });
  if (q.isLoading)
    return <p className="text-sm text-neutral-400">Loading results…</p>;
  if (!q.data) return null;
  return (
    <div className="surface p-5">
      {title && (
        <h2 className="mb-3 font-display text-lg text-ink">
          International results (Sportdata)
        </h2>
      )}
      <SportdataResultsTable
        results={q.data.results}
        sportdataIds={q.data.sportdataIds}
      />
    </div>
  );
}
