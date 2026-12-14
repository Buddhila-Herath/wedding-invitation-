"use client";

/**
 * Small charts for the dashboards. Every value is also written as text (and offered as a table),
 * so nothing depends on colour or on hovering.
 */
import { useState, type ReactNode } from "react";

export const SERIES = "#257de0";
export const STATUS = { good: "#0aac23", warning: "#fbb315", critical: "#dc3c3d", neutral: "#a9a294" };

export type Datum = { label: string; value: number; color?: string; note?: string };
type Format = (value: number) => string;
const plain: Format = (value) => value.toLocaleString("en-US");

export function StatTile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-[#E8E1D4] bg-white p-4 shadow-sm">
      <p className="text-xs text-[#70695D]">{label}</p>
      <p className="mt-1 break-words text-2xl font-semibold text-[#29251F]">{value}</p>
      {note && <p className="mt-1 text-xs text-[#81796C]">{note}</p>}
    </div>
  );
}

export function ChartCard({ title, children, data, format = plain, className = "" }: { title: string; children: ReactNode; data: Datum[]; format?: Format; className?: string }) {
  const empty = data.every((item) => !item.value);
  return (
    <section aria-label={title} className={`min-w-0 rounded-2xl border border-[#E8E1D4] bg-white p-5 shadow-sm ${className}`}>
      <h2 className="font-serif text-lg">{title}</h2>
      {empty ? <p className="mt-6 text-sm text-[#81796C]">Nothing to show yet.</p> : (
        <>
          <div className="mt-4">{children}</div>
          <details className="mt-4 text-xs text-[#70695D]">
            <summary className="cursor-pointer">Show as table</summary>
            <table className="mt-2 w-full text-left">
              <tbody>
                {data.map((item) => <tr className="border-t border-[#F0EBE1]" key={item.label}><th className="py-1 font-normal">{item.label}</th><td className="py-1 text-right tabular-nums">{format(item.value)}{item.note ? ` (${item.note})` : ""}</td></tr>)}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}

/** A pie with a hole: parts of a whole, with the total in the middle and a counted legend. */
export function Donut({ data, totalLabel }: { data: Datum[]; totalLabel: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const percent = (value: number) => (total ? Math.round((value / total) * 100) : 0);
  const radius = 40;
  const length = 2 * Math.PI * radius;
  const shown = data.filter((item) => item.value > 0).length;
  const slices = data.map((item, index) => ({ item, index, size: total ? (item.value / total) * length : 0, start: total ? (data.slice(0, index).reduce((sum, earlier) => sum + earlier.value, 0) / total) * length : 0 }));
  const centre = hover === null ? { value: total, label: totalLabel } : { value: data[hover].value, label: `${data[hover].label} · ${percent(data[hover].value)}%` };
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative h-40 w-40 shrink-0">
        <svg aria-label={data.map((item) => `${item.label} ${item.value}`).join(", ")} className="-rotate-90" role="img" viewBox="0 0 100 100">
          {slices.filter((slice) => slice.size > 0).map(({ item, index, size, start }) => (
            // A 2px gap of surface between neighbouring slices.
            <circle cx="50" cy="50" fill="none" key={item.label} onMouseEnter={() => setHover(index)} onMouseLeave={() => setHover(null)} opacity={hover === null || hover === index ? 1 : 0.45}
              r={radius} stroke={item.color ?? SERIES} strokeDasharray={`${Math.max(0.5, size - (shown > 1 ? 1.5 : 0))} ${length}`} strokeDashoffset={-start} strokeWidth="14" />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <b className="text-2xl">{plain(centre.value)}</b><span className="max-w-24 text-[11px] leading-tight text-[#70695D]">{centre.label}</span>
        </div>
      </div>
      <ul className="min-w-36 flex-1 space-y-1.5 text-sm">
        {data.map((item, index) => (
          <li className="flex items-center gap-2" key={item.label} onMouseEnter={() => setHover(index)} onMouseLeave={() => setHover(null)}>
            <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-sm" style={{ background: item.color ?? SERIES }} />
            <span className="flex-1">{item.label}</span>
            <b className="tabular-nums">{plain(item.value)}</b><span className="w-10 text-right text-xs text-[#81796C]">{percent(item.value)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Upright bars for change over time: one series, so one colour. */
export function Columns({ data, format = plain }: { data: Datum[]; format?: Format }) {
  const [hover, setHover] = useState<number | null>(null);
  const top = Math.max(1, ...data.map((item) => item.value));
  const peak = data.findIndex((item) => item.value === Math.max(...data.map((each) => each.value)));
  const active = hover ?? peak;
  return (
    <div>
      <p aria-live="polite" className="text-sm text-[#70695D]">{data[active]?.label}: <b className="text-[#29251F]">{format(data[active]?.value ?? 0)}</b>{data[active]?.note ? ` · ${data[active].note}` : ""}</p>
      <div className="mt-3 flex h-44 items-end gap-0.5 border-b border-[#D8D2C4]">
        {data.map((item, index) => (
          <button aria-label={`${item.label}: ${format(item.value)}`} className="group flex h-full flex-1 items-end justify-center" key={item.label} onBlur={() => setHover(null)} onFocus={() => setHover(index)} onMouseEnter={() => setHover(index)} onMouseLeave={() => setHover(null)} type="button">
            <span className="block w-full max-w-8 rounded-t" style={{ height: `${item.value ? Math.max(2, (item.value / top) * 100) : 0}%`, background: SERIES, opacity: hover === null || hover === index ? 1 : 0.5 }} />
          </button>
        ))}
      </div>
      <div aria-hidden="true" className="mt-1 flex gap-0.5 text-center text-[10px] text-[#81796C]">
        {data.map((item, index) => <span className="min-w-0 flex-1 overflow-hidden whitespace-nowrap" key={item.label}>{data.length <= 6 || index % 2 === (data.length - 1) % 2 ? item.label.split(" ")[/^\D+ \d{1,2}$/.test(item.label) ? 1 : 0] : ""}</span>)}
      </div>
    </div>
  );
}

/** Sideways bars for comparing named things. */
export function Bars({ data, format = plain }: { data: Datum[]; format?: Format }) {
  const top = Math.max(1, ...data.map((item) => item.value));
  return (
    <ul className="space-y-3 text-sm">
      {data.map((item) => (
        <li key={item.label} title={`${item.label}: ${format(item.value)}`}>
          <p className="flex justify-between gap-3"><span className="min-w-0 truncate">{item.label}</span><span className="shrink-0 tabular-nums"><b>{format(item.value)}</b>{item.note && <span className="text-xs text-[#81796C]"> · {item.note}</span>}</span></p>
          <div className="mt-1 h-2.5 rounded-r bg-[#F3F0E9]"><div className="h-full rounded-r" style={{ width: `${(item.value / top) * 100}%`, background: item.color ?? SERIES }} /></div>
        </li>
      ))}
    </ul>
  );
}
