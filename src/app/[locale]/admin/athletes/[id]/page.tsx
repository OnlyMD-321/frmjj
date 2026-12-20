"use client";

import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Award,
  ShieldCheck,
  IdCard,
  Users,
  GraduationCap,
  Circle,
  RefreshCw,
  Download,
  BadgeCheck,
  Ban,
  ArrowLeftRight,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc-client";
import { useSession } from "@/lib/use-session";
import { Link } from "@/i18n/navigation";
import { beltLabelFor, GRADING_SYSTEMS } from "@/config/grading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { CoverageBadge } from "@/components/coverage";
import { AthleteStatusBadge } from "@/components/status-badges";
import { PhotoUploader } from "@/components/photo-uploader";
import { LicenceQrButton } from "@/components/licence-qr";
import { AthleteSportdataResults } from "@/components/sportdata-results";

const KIND_ICON: Record<string, LucideIcon> = {
  affiliation: Users,
  promotion: Award,
  exam: GraduationCap,
  insurance: ShieldCheck,
  idcard: IdCard,
  license: BadgeCheck,
  suspension: Ban,
  transfer: ArrowLeftRight,
};

const TONE: Record<string, string> = {
  good: "bg-frmjj-green text-white",
  warn: "bg-amber-500 text-white",
  bad: "bg-frmjj-red text-white",
  neutral: "bg-neutral-300 text-neutral-700",
};

export default function AthleteTimelinePage() {
  const { id } = useParams<{ id: string }>();
  const utils = trpc.useUtils();
  const q = trpc.org.athleteTimeline.useQuery({ athleteId: id });

  const renew = trpc.insurance.renew.useMutation({
    onSuccess: () => {
      toast.success("Insurance renewed for the active season");
      utils.org.athleteTimeline.invalidate({ athleteId: id });
    },
    onError: (e) => toast.error(e.message),
  });

  const issueCard = trpc.idCards.issue.useMutation({
    onSuccess: (card) => {
      toast.success(`ID card ${card.cardNo} issued`);
      utils.org.athleteTimeline.invalidate({ athleteId: id });
      window.open(`/api/id-cards/${card.id}`, "_blank"); // download/preview PDF
    },
    onError: (e) => toast.error(e.message),
  });

  const { user } = useSession();
  const isFederation = user?.role === "SUPER_ADMIN" || user?.role === "FEDERATION_ADMIN";
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const suspend = trpc.affiliation.suspendAthlete.useMutation({
    onSuccess: () => {
      toast.success("Athlete suspended");
      setSuspendOpen(false);
      setEndDate("");
      setReason("");
      utils.org.athleteTimeline.invalidate({ athleteId: id });
    },
    onError: (e) => toast.error(e.message),
  });

  if (q.isLoading) return <p className="text-neutral-400">Loading…</p>;
  if (!q.data) return <p className="text-frmjj-red">Athlete not found.</p>;
  const { athlete: a, timeline, season, coverage, status, seasonLicense, currentSuspension } = q.data;
  const todayISO = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <Link
        href={`/admin/clubs/${a.clubId}`}
        className="inline-flex items-center gap-1 text-sm text-frmjj-green hover:underline"
      >
        <ArrowLeft size={14} /> {a.club.name}
      </Link>

      {/* Profile header */}
      <div className="surface flex flex-wrap items-center gap-5 p-6">
        <PhotoUploader
          athleteId={a.id}
          photoUrl={a.photoUrl}
          initials={`${a.firstName[0]}${a.lastName[0]}`}
          onUploaded={() => utils.org.athleteTimeline.invalidate({ athleteId: id })}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-bold text-frmjj-greenink">
              {a.firstName} {a.lastName}
            </h1>
            <AthleteStatusBadge status={status} requested={seasonLicense?.status === "REQUESTED"} />
          </div>
          <p className="mt-1 text-sm text-neutral-500">
            {a.club.name} · {a.club.league.name}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <Tag
              label="Système"
              value={GRADING_SYSTEMS.find((g) => g.value === a.gradingSystem)?.short ?? a.gradingSystem}
            />
            <Tag label="Grade" value={beltLabelFor(a.gradingSystem, a.currentBelt)} />
            <Tag label="Licence" value={a.licenseNo ?? "—"} />
            <Tag label="Né(e)" value={new Date(a.dateOfBirth).toLocaleDateString("fr-MA")} />
          </div>
        </div>
      </div>

      {/* Licence & status (active season) */}
      <div className="surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-frmjj-greenink">Licence &amp; statut</h2>
            <p className="mt-1 text-xs text-neutral-400">
              {season ? `Saison ${season.name}` : "Aucune saison active"}
              {" · "}
              {seasonLicense?.status === "ACTIVE"
                ? `Licence validée${seasonLicense.approvedAt ? ` le ${new Date(seasonLicense.approvedAt).toLocaleDateString("fr-MA")}` : ""}`
                : seasonLicense?.status === "REQUESTED"
                  ? "Demande de licence en attente de validation"
                  : "Aucune demande de licence pour cette saison"}
            </p>
            {currentSuspension && (
              <p className="mt-1 text-sm text-frmjj-red">
                Suspendu jusqu&apos;au {new Date(currentSuspension.endDate).toLocaleDateString("fr-MA")}
                {currentSuspension.reason ? ` · ${currentSuspension.reason}` : ""}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <LicenceQrButton athleteId={a.id} name={`${a.firstName} ${a.lastName}`} disabled={!a.licenseNo} />
            {isFederation && !suspendOpen && (
              <Button size="sm" variant="outline" onClick={() => setSuspendOpen(true)}>
                <Ban size={14} /> {currentSuspension ? "Nouvelle suspension" : "Suspendre"}
              </Button>
            )}
          </div>
        </div>

        {isFederation && suspendOpen && (
          <div className="mt-4 grid gap-3 border-t border-frmjj-gold/20 pt-4 sm:grid-cols-[200px_1fr_auto] sm:items-end">
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-500">Jusqu&apos;au (inclus)</label>
              <DatePicker value={endDate} onChange={setEndDate} yearFrom={new Date().getFullYear()} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-500">Motif (optionnel)</label>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setSuspendOpen(false)}>
                Annuler
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={!endDate || endDate < todayISO || suspend.isPending}
                onClick={() =>
                  suspend.mutate({ athleteId: a.id, endDate: new Date(endDate), reason: reason.trim() || undefined })
                }
              >
                Confirmer
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Actions: insurance renewal + digital ID export */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Insurance */}
        <div className="surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-frmjj-greenink">Assurance</h2>
            <CoverageBadge coverage={coverage} />
          </div>
          <p className="mt-1 text-xs text-neutral-400">
            {season ? `Saison ${season.name}` : "Aucune saison active"}
          </p>
          <Button
            className="mt-4"
            size="sm"
            disabled={!season || renew.isPending || coverage === "active"}
            onClick={() => renew.mutate({ athleteId: id })}
          >
            <RefreshCw size={14} />
            {coverage === "active" ? "À jour" : "Renouveler l'assurance"}
          </Button>
        </div>

        {/* Digital ID */}
        <div className="surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-frmjj-greenink">Carte numérique</h2>
            <IdCard size={18} className="text-frmjj-gold" />
          </div>
          <p className="mt-1 text-xs text-neutral-400">
            {a.idCards.length > 0
              ? `${a.idCards.length} carte(s) délivrée(s)`
              : "Aucune carte délivrée"}
          </p>
          <Button
            className="mt-4"
            size="sm"
            variant="outline"
            disabled={issueCard.isPending || status !== "ACTIVE"}
            onClick={() => issueCard.mutate({ athleteId: id })}
          >
            <IdCard size={14} /> Générer &amp; exporter (PDF)
          </Button>
          {status !== "ACTIVE" && (
            <p className="mt-2 text-xs text-neutral-400">
              Carte délivrée uniquement aux athlètes actifs (licence validée pour la saison).
            </p>
          )}

          {a.idCards.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm">
              {a.idCards.map((c) => (
                <li key={c.id} className="flex items-center justify-between">
                  <span className={c.revoked ? "text-neutral-400 line-through" : "text-neutral-600"}>
                    {c.cardNo}
                  </span>
                  <a
                    href={`/api/id-cards/${c.id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-frmjj-green hover:underline"
                  >
                    <Download size={13} /> PDF
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <AthleteSportdataResults athleteId={id} />

      {/* Timeline */}
      <div>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-neutral-400">
          Historique
        </h2>
        {timeline.length === 0 ? (
          <p className="text-neutral-400">No history yet.</p>
        ) : (
          <ol className="relative ms-3 space-y-5 border-s-2 border-frmjj-gold/30 ps-6">
            {timeline.map((e, i) => {
              const Icon = KIND_ICON[e.kind] ?? Circle;
              return (
                <li key={`${e.kind}-${i}`} className="relative">
                  <span
                    className={`absolute -start-[2.05rem] flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-sand ${
                      TONE[e.tone] ?? TONE.neutral
                    }`}
                  >
                    <Icon size={14} />
                  </span>
                  <div className="surface p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-frmjj-greenink">{e.title}</p>
                      <time className="shrink-0 text-xs text-neutral-400">
                        {new Date(e.date).toLocaleDateString("fr-MA")}
                      </time>
                    </div>
                    {e.detail && <p className="mt-0.5 text-sm text-neutral-500">{e.detail}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}

function Tag({ label, value }: { label: string; value: string }) {
  return (
    <span className="rounded-full border border-frmjj-gold/30 bg-cream px-2.5 py-1">
      <span className="text-neutral-400">{label}:</span>{" "}
      <span className="font-medium text-frmjj-greenink">{value}</span>
    </span>
  );
}
