"use client";

import { useState } from "react";
import { QrCode, X, Download } from "lucide-react";
import { trpc } from "@/lib/trpc-client";
import { Button } from "@/components/ui/button";

/**
 * Button + dialog showing an athlete's public licence-check QR code (the only
 * entry point to the public check), with a PNG download for printing.
 */
export function LicenceQrButton({
  athleteId,
  name,
  disabled,
}: {
  athleteId: string;
  name: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const q = trpc.athletes.licenceQr.useQuery({ athleteId }, { enabled: open, retry: false });

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        disabled={disabled}
        title={disabled ? "Available once the athlete has a licence number" : "Licence QR code"}
        onClick={() => setOpen(true)}
      >
        <QrCode size={14} /> QR
      </Button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Licence QR — ${name}`}
          onClick={() => setOpen(false)}
        >
          <div className="w-72 rounded-xl bg-cream p-5 text-center shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-start justify-between gap-2 text-start">
              <div>
                <p className="font-display font-bold text-frmjj-greenink">{name}</p>
                {q.data && <p className="font-mono text-xs text-neutral-500">{q.data.licenseNo}</p>}
              </div>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="text-neutral-400 hover:text-frmjj-red">
                <X size={18} />
              </button>
            </div>
            {q.isLoading && <p className="py-10 text-sm text-neutral-400">Loading…</p>}
            {q.error && <p className="py-6 text-sm text-frmjj-red">{q.error.message}</p>}
            {q.data && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- data URL */}
                <img src={q.data.dataUrl} alt="" width={220} height={220} className="mx-auto rounded bg-white p-1" />
                <p className="mt-2 text-[11px] text-neutral-500">
                  Scanning this code opens the athlete&apos;s public licence check.
                </p>
                <Button size="sm" className="mt-3" asChild>
                  <a href={q.data.dataUrl} download={`licence-${q.data.licenseNo}.png`}>
                    <Download size={14} /> Download PNG
                  </a>
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
