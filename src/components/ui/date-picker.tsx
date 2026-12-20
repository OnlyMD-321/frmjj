"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SelectField } from "./select";

const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];
const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

const pad = (n: number) => String(n).padStart(2, "0");
const toISO = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

interface YMD {
  y: number;
  m: number; // 0-based
  d: number;
}

function parseISO(s: string): YMD | null {
  const [y, m, d] = (s || "").split("-").map(Number);
  if (!y || !m || !d) return null;
  return { y, m: m - 1, d };
}

/**
 * Themed calendar date picker. Controlled via an ISO "YYYY-MM-DD" string so it
 * is a drop-in for native <input type="date">. Month/year jump uses the app's
 * Select; no external date library.
 */
export function DatePicker({
  value,
  onChange,
  placeholder = "Choisir une date",
  className,
  disabled,
  yearFrom,
  yearTo,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  yearFrom?: number;
  yearTo?: number;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<{ y: number; m: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const parsed = parseISO(value);

  // Close on outside click / Escape. The month/year dropdowns are Radix Selects
  // that render in a portal at document.body, so clicks inside them are "outside"
  // this element — ignore those (and any Radix popper) to avoid closing early.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      if (ref.current?.contains(t)) return;
      if (t.closest("[data-radix-popper-content-wrapper]")) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    if (disabled) return;
    if (!open) {
      const now = new Date();
      setView(parsed ? { y: parsed.y, m: parsed.m } : { y: now.getFullYear(), m: now.getMonth() });
    }
    setOpen((o) => !o);
  }

  function pick(d: number) {
    if (!view) return;
    onChange(toISO(view.y, view.m, d));
    setOpen(false);
  }

  function shiftMonth(delta: number) {
    setView((v) => {
      if (!v) return v;
      const date = new Date(v.y, v.m + delta, 1);
      return { y: date.getFullYear(), m: date.getMonth() };
    });
  }

  const thisYear = new Date().getFullYear();
  const from = yearFrom ?? thisYear - 80;
  const to = yearTo ?? thisYear + 6;
  const years = Array.from({ length: to - from + 1 }, (_, i) => to - i);

  const display = parsed ? `${pad(parsed.d)}/${pad(parsed.m + 1)}/${parsed.y}` : "";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={toggle}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-md border border-frmjj-gold/30 bg-cream px-3 text-sm shadow-sm transition-colors hover:border-frmjj-gold focus:outline-none focus:ring-2 focus:ring-frmjj-green focus:ring-offset-1 disabled:opacity-50",
          display ? "text-frmjj-greenink" : "text-neutral-400",
          className,
        )}
      >
        <span>{display || placeholder}</span>
        {display ? (
          <X
            size={15}
            className="text-neutral-400 hover:text-frmjj-red"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
          />
        ) : (
          <Calendar size={15} className="text-frmjj-green" />
        )}
      </button>

      {open && view && (
        <div className="absolute z-50 mt-1 w-72 rounded-lg border border-frmjj-gold/30 bg-cream p-3 shadow-xl">
          {/* Header: month/year selects + arrows */}
          <div className="mb-2 flex items-center gap-1">
            <button type="button" onClick={() => shiftMonth(-1)} className="rounded p-1.5 hover:bg-frmjj-green/10" aria-label="Mois précédent">
              <ChevronLeft size={16} className="text-frmjj-green" />
            </button>
            <SelectField
              className="h-8 flex-1"
              value={String(view.m)}
              onValueChange={(v) => setView({ ...view, m: Number(v) })}
              options={MONTHS.map((mo, i) => ({ value: String(i), label: mo }))}
            />
            <SelectField
              className="h-8 w-24"
              value={String(view.y)}
              onValueChange={(v) => setView({ ...view, y: Number(v) })}
              options={years.map((yr) => ({ value: String(yr), label: String(yr) }))}
            />
            <button type="button" onClick={() => shiftMonth(1)} className="rounded p-1.5 hover:bg-frmjj-green/10" aria-label="Mois suivant">
              <ChevronRight size={16} className="text-frmjj-green" />
            </button>
          </div>

          {/* Weekday row */}
          <div className="grid grid-cols-7 text-center text-[11px] font-medium text-neutral-400">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">{w}</div>
            ))}
          </div>

          {/* Day grid */}
          <Grid view={view} parsed={parsed} onPick={pick} />
        </div>
      )}
    </div>
  );
}

function Grid({
  view,
  parsed,
  onPick,
}: {
  view: { y: number; m: number };
  parsed: YMD | null;
  onPick: (d: number) => void;
}) {
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  // Monday-first offset for the 1st of the month.
  const firstDow = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
  const today = new Date();
  const isToday = (d: number) =>
    today.getFullYear() === view.y && today.getMonth() === view.m && today.getDate() === d;
  const isSelected = (d: number) =>
    parsed?.y === view.y && parsed?.m === view.m && parsed?.d === d;

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="mt-1 grid grid-cols-7 gap-0.5">
      {cells.map((d, i) => {
        if (d === null) return <div key={`b${i}`} />;
        const selected = isSelected(d);
        return (
          <button
            key={d}
            type="button"
            onClick={() => onPick(d)}
            className={cn(
              "flex h-8 items-center justify-center rounded-md text-sm transition-colors",
              selected
                ? "bg-frmjj-green font-semibold text-white"
                : "text-frmjj-greenink hover:bg-frmjj-green/10",
              !selected && isToday(d) && "ring-1 ring-frmjj-gold",
            )}
          >
            {d}
          </button>
        );
      })}
    </div>
  );
}
