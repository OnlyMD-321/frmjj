import { BadgeCheck, Ban, Clock, CircleSlash, CircleCheck } from "lucide-react";
import type { AthleteStatus, ClubStatus } from "@/lib/status";

const pill = "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium";

const CLUB = {
  APPROVED: { label: "Affilié", cls: "bg-frmjj-green/10 text-frmjj-green", Icon: BadgeCheck },
  SUSPENDED: { label: "Suspendu", cls: "bg-frmjj-red/10 text-frmjj-red", Icon: Ban },
  EXPIRED: { label: "Expiré", cls: "bg-neutral-200 text-neutral-600", Icon: Clock },
} as const;

/** Club affiliation status for the active season. */
export function ClubStatusBadge({ status }: { status: ClubStatus }) {
  const c = CLUB[status];
  return (
    <span className={`${pill} ${c.cls}`}>
      <c.Icon size={13} /> {c.label}
    </span>
  );
}

const ATHLETE = {
  ACTIVE: { label: "Actif", cls: "bg-frmjj-green/10 text-frmjj-green", Icon: CircleCheck },
  INACTIVE: { label: "Inactif", cls: "bg-neutral-200 text-neutral-600", Icon: CircleSlash },
  SUSPENDED: { label: "Suspendu", cls: "bg-frmjj-red/10 text-frmjj-red", Icon: Ban },
} as const;

/** Athlete licence status (active season, suspensions applied). */
export function AthleteStatusBadge({
  status,
  requested,
}: {
  status: AthleteStatus;
  /** Show "demande en attente" when an inactive athlete has a pending request. */
  requested?: boolean;
}) {
  const a = ATHLETE[status];
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`${pill} ${a.cls}`}>
        <a.Icon size={13} /> {a.label}
      </span>
      {requested && status === "INACTIVE" && (
        <span className="text-[11px] text-amber-700">demande en attente</span>
      )}
    </span>
  );
}
