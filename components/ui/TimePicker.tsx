"use client";

import { useRef } from "react";
import { Clock, X } from "lucide-react";
import { formatTime, fromClockInput, parseTime, toClockInput, type ClockTime, type Period } from "@/lib/wedding/time";

const select = "cursor-pointer rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-3 py-3 text-sm outline-none focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15";
const HOURS = Array.from({ length: 12 }, (_, index) => index + 1);
const MINUTES = Array.from({ length: 12 }, (_, index) => index * 5);

type Props = {
  value: string;
  onChange: (value: string) => void;
  /** Accessible name prefix, e.g. "Wedding time". */
  label: string;
};

/** Hour, minute and AM/PM drop-downs, plus the browser's own clock for people who prefer it. */
export default function TimePicker({ value, onChange, label }: Props) {
  const clock = useRef<HTMLInputElement>(null);
  const time = parseTime(value);
  // Text that is not a time (older entries) is kept until the person picks a new one.
  const legacy = value.trim() && !time ? value.trim() : "";

  function set(next: Partial<ClockTime>) {
    const base: ClockTime = time ?? { hour: 0, minute: 0, period: "PM" };
    const merged = { ...base, ...next };
    if (!merged.hour) return;
    // A wedding at 4 is almost always 4 in the afternoon; later hours are mornings.
    if (!time && next.period === undefined) merged.period = merged.hour >= 1 && merged.hour <= 6 ? "PM" : "AM";
    onChange(formatTime(merged));
  }

  function openClock() {
    const input = clock.current;
    if (!input) return;
    try { input.showPicker(); } catch { input.focus(); }
  }

  const minutes = time && !MINUTES.includes(time.minute) ? [...MINUTES, time.minute].sort((a, b) => a - b) : MINUTES;

  return (
    <div>
      <div className="relative mt-2 flex flex-wrap items-center gap-2">
        <button aria-label={`${label}: open the clock`} className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] text-[#9A7934] hover:bg-[#F2EBD9]" onClick={openClock} title="Pick from a clock" type="button">
          <Clock aria-hidden="true" size={18} />
        </button>
        <input aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-11 w-11 opacity-0" onChange={(event) => { const next = fromClockInput(event.target.value); if (next) onChange(formatTime(next)); }} ref={clock} step={300} tabIndex={-1} type="time" value={time ? toClockInput(time) : ""} />
        <select aria-label={`${label}: hour`} className={select} onChange={(event) => set({ hour: Number(event.target.value) })} value={time?.hour ?? ""}>
          <option value="">Hour</option>
          {HOURS.map((hour) => <option key={hour} value={hour}>{hour}</option>)}
        </select>
        <span aria-hidden="true">:</span>
        <select aria-label={`${label}: minute`} className={select} disabled={!time} onChange={(event) => set({ minute: Number(event.target.value) })} value={time?.minute ?? ""}>
          {!time && <option value="">Min</option>}
          {minutes.map((minute) => <option key={minute} value={minute}>{String(minute).padStart(2, "0")}</option>)}
        </select>
        <select aria-label={`${label}: AM or PM`} className={select} disabled={!time} onChange={(event) => set({ period: event.target.value as Period })} value={time?.period ?? ""}>
          {!time && <option value="">AM/PM</option>}
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </select>
        {value && <button aria-label={`${label}: clear`} className="flex h-9 w-9 items-center justify-center rounded-full text-[#81796C] hover:bg-[#F2EBD9]" onClick={() => onChange("")} title="Clear" type="button"><X aria-hidden="true" size={16} /></button>}
      </div>
      {legacy && <p className="mt-1 text-xs font-normal text-[#81796C]">Currently shown as “{legacy}”. Pick a time above to replace it.</p>}
    </div>
  );
}
