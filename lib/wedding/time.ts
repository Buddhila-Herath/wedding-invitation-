export type Period = "AM" | "PM";
export type ClockTime = { hour: number; minute: number; period: Period };

/** Reads "4:30 PM", "4 pm", "16:30" or a bare hour such as "23". Returns null if it is not a time. */
export function parseTime(value: string): ClockTime | null {
  const text = value.trim().toLowerCase().replace(/\./g, ":").replace(/\s+/g, " ");
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(text);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = match[2] === undefined ? 0 : Number(match[2]);
  if (minute > 59) return null;
  let period = match[3] as "am" | "pm" | undefined;
  if (period) {
    if (hour < 1 || hour > 12) return null;
  } else {
    if (hour > 23) return null;
    period = hour >= 12 ? "pm" : "am";
    hour = hour % 12 || 12;
  }
  return { hour, minute, period: period === "pm" ? "PM" : "AM" };
}

export function formatTime({ hour, minute, period }: ClockTime) {
  return `${hour}:${String(minute).padStart(2, "0")} ${period}`;
}

/** "HH:MM" as used by the browser's own clock picker. */
export function toClockInput({ hour, minute, period }: ClockTime) {
  const h = (hour % 12) + (period === "PM" ? 12 : 0);
  return `${String(h).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function fromClockInput(value: string): ClockTime | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const h = Number(match[1]);
  return { hour: h % 12 || 12, minute: Number(match[2]), period: h >= 12 ? "PM" : "AM" };
}
