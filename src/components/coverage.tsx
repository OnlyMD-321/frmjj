import { ShieldCheck, ShieldAlert, ShieldX } from "lucide-react";

export type Coverage = "active" | "expiring" | "uninsured";

const COVERAGE = {
  active: { label: "Assuré", cls: "bg-frmjj-green/10 text-frmjj-green", Icon: ShieldCheck },
  expiring: { label: "Expire bientôt", cls: "bg-amber-100 text-amber-700", Icon: ShieldAlert },
  uninsured: { label: "Non assuré", cls: "bg-frmjj-red/10 text-frmjj-red", Icon: ShieldX },
} as const;

/** Insurance-status pill for the active season. */
export function CoverageBadge({ coverage }: { coverage: Coverage }) {
  const c = COVERAGE[coverage];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${c.cls}`}>
      <c.Icon size={13} /> {c.label}
    </span>
  );
}

/** Compact counts of active / expiring / uninsured for a league or club. */
export function CoverageChips({
  active,
  expiring,
  uninsured,
}: {
  active: number;
  expiring: number;
  uninsured: number;
}) {
  return (
    <div className="flex flex-wrap gap-1.5 text-xs">
      <span className="inline-flex items-center gap-1 rounded bg-frmjj-green/10 px-1.5 py-0.5 text-frmjj-green">
        ● {active}
      </span>
      {expiring > 0 && (
        <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-amber-700">
          ● {expiring}
        </span>
      )}
      {uninsured > 0 && (
        <span className="inline-flex items-center gap-1 rounded bg-frmjj-red/10 px-1.5 py-0.5 text-frmjj-red">
          ● {uninsured}
        </span>
      )}
    </div>
  );
}
