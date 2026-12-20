"use client";

import { ArrowLeftRight, Users } from "lucide-react";
import { trpc } from "@/lib/trpc-client";
import { Link } from "@/i18n/navigation";
import { ClubStatusBanner } from "@/components/club-status-banner";

const TRANSFER_LABEL = { PENDING: "Pending", APPROVED: "Approved", REJECTED: "Rejected" } as const;
const TRANSFER_CLS = {
  PENDING: "bg-amber-100 text-amber-700",
  APPROVED: "bg-frmjj-green/10 text-frmjj-green",
  REJECTED: "bg-frmjj-red/10 text-frmjj-red",
} as const;

/**
 * Club overview: the club's affiliation status for the active season, its
 * athletes by status, and the transfer requests it has made. Every call is
 * scoped server-side to the signed-in club admin's club.
 */
export default function ClubHome() {
  const q = trpc.club.overview.useQuery();

  if (q.isLoading) return <p className="text-neutral-400">Loading…</p>;
  if (!q.data) return <p className="text-frmjj-red">{q.error?.message ?? "Club not found."}</p>;
  const { club, season, clubStatus, suspensionNote, athletes, transfers } = q.data;
  const count = (s: string) => athletes.filter((a) => a.status === s).length;
  const requested = athletes.filter((a) => a.licenseRequested).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-frmjj-greenink">{club.name}</h1>
        <p className="mt-1 text-sm text-neutral-500">
          {[club.city, club.league].filter(Boolean).join(" · ")}
        </p>
      </div>

      <ClubStatusBanner status={clubStatus} seasonName={season?.name} note={suspensionNote} />

      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Athletes" value={athletes.length} />
        <Stat label="Active" value={count("ACTIVE")} tone="text-frmjj-green" />
        <Stat label="Inactive" value={count("INACTIVE")} hint={requested ? `${requested} licence request(s) pending` : undefined} />
        <Stat label="Suspended" value={count("SUSPENDED")} tone="text-frmjj-red" />
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/club/athletes" className="inline-flex items-center gap-2 rounded-md bg-frmjj-green px-4 py-2 text-sm font-medium text-white hover:bg-frmjj-green/90">
          <Users size={15} /> Manage athletes &amp; licences
        </Link>
      </div>

      <div>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-neutral-400">
          <ArrowLeftRight size={15} /> Transfer requests
        </h2>
        {transfers.length === 0 ? (
          <p className="text-sm text-neutral-400">No transfer requests.</p>
        ) : (
          <ul className="surface divide-y divide-frmjj-gold/20">
            {transfers.map((t) => (
              <li key={t.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span>
                  <span className="font-medium text-frmjj-greenink">{t.athlete}</span>
                  <span className="text-neutral-500"> · from {t.fromClub}</span>
                  <span className="ms-2 text-xs text-neutral-400">
                    {new Date(t.createdAt).toLocaleDateString("fr-MA")}
                  </span>
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${TRANSFER_CLS[t.status]}`}>
                  {TRANSFER_LABEL[t.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, tone, hint }: { label: string; value: number; tone?: string; hint?: string }) {
  return (
    <div className="surface p-4">
      <p className={`font-display text-3xl font-bold ${tone ?? "text-frmjj-greenink"}`}>{value}</p>
      <p className="text-sm text-neutral-500">{label}</p>
      {hint && <p className="mt-1 text-xs text-amber-700">{hint}</p>}
    </div>
  );
}
