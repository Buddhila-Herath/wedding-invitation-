"use client";

/** Search, date range and paging controls shared by the admin lists. */
import { useEffect, useState } from "react";

const input = "mt-1 block rounded-lg border border-[#E6E0D4] bg-white px-3 py-1.5 text-sm";

export type Range = { from: string; to: string };

export function listQuery(values: Record<string, string | number>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value && value !== "all" && !(key === "page" && value === 1)) params.set(key, String(value));
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** Waits for the typing to stop before searching. */
export function SearchBox({ label, onSearch }: { label: string; onSearch: (text: string) => void }) {
  const [text, setText] = useState("");
  const [sent, setSent] = useState("");
  useEffect(() => {
    if (text.trim() === sent) return;
    const timer = setTimeout(() => { setSent(text.trim()); onSearch(text.trim()); }, 300);
    return () => clearTimeout(timer);
  }, [text, sent, onSearch]);
  return <label className="text-sm">{label}<input className={input} maxLength={80} onChange={(event) => setText(event.target.value)} type="search" value={text} /></label>;
}

export function DateRange({ value, onChange }: { value: Range; onChange: (range: Range) => void }) {
  return (
    <>
      <label className="text-sm">From date<input className={input} max={value.to || undefined} onChange={(event) => onChange({ ...value, from: event.target.value })} type="date" value={value.from} /></label>
      <label className="text-sm">To date<input className={input} min={value.from || undefined} onChange={(event) => onChange({ ...value, to: event.target.value })} type="date" value={value.to} /></label>
    </>
  );
}

export function Pager({ page, pageCount, total, onPage }: { page: number; pageCount: number; total?: number; onPage: (page: number) => void }) {
  if (pageCount <= 1 && page <= 1) return total === undefined ? null : <p className="mt-4 text-xs text-[#6F675B]">{total} in total</p>;
  const button = "rounded-full border border-[#E6E0D4] bg-white px-4 py-1.5 disabled:opacity-40";
  return (
    <nav aria-label="Pages" className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm">
      <button className={button} disabled={page <= 1} onClick={() => onPage(page - 1)} type="button">Previous</button>
      <span>Page {page} of {pageCount}{total === undefined ? "" : ` · ${total} in total`}</span>
      <button className={button} disabled={page >= pageCount} onClick={() => onPage(page + 1)} type="button">Next</button>
    </nav>
  );
}
