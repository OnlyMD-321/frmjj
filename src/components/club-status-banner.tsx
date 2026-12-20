import { AlertTriangle, BadgeCheck, Ban } from "lucide-react";
import type { ClubStatus } from "@/lib/status";

/** Club portal banner: tells the club whether it may act this season. */
export function ClubStatusBanner({
  status,
  seasonName,
  note,
}: {
  status: ClubStatus;
  seasonName?: string | null;
  note?: string | null;
}) {
  if (!seasonName) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <AlertTriangle size={18} /> No active season is set. Contact the federation.
      </div>
    );
  }
  if (status === "APPROVED") {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-frmjj-green/30 bg-frmjj-green/5 px-4 py-3 text-sm text-frmjj-green">
        <BadgeCheck size={18} /> Your club is affiliated for season {seasonName}.
      </div>
    );
  }
  if (status === "SUSPENDED") {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-frmjj-red/30 bg-frmjj-red/5 px-4 py-3 text-sm text-frmjj-red">
        <Ban size={18} />
        <span>
          Your club is suspended for season {seasonName}
          {note ? ` (${note})` : ""}. You cannot add athletes, request licences or transfers.
        </span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 rounded-lg border border-frmjj-red/30 bg-frmjj-red/5 px-4 py-3 text-sm text-frmjj-red">
      <AlertTriangle size={18} />
      <span>
        Your club&apos;s affiliation for season {seasonName} is not approved yet. Once the federation
        receives your season fee and approves the club, you can add athletes and request licences.
      </span>
    </div>
  );
}
