type CalendarEvent = { title: string; date: string; time: string; location: string };

/** Reads "4:30 PM" or "16:30". Returns null for anything else, giving an all-day event. */
export function parseTime(value: string) {
  const match = /^\s*(\d{1,2})(?:[:.](\d{2}))?\s*([ap])?\.?\s*m?\.?\s*$/i.exec(value);
  if (!match || (!match[2] && !match[3])) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  const half = match[3]?.toLowerCase();
  if (minutes > 59 || (half ? hours < 1 || hours > 12 : hours > 23)) return null;
  if (half) hours = (hours % 12) + (half === "p" ? 12 : 0);
  return { hours, minutes };
}

/** Floating local times (no time zone): the event shows at the venue's wall-clock time. */
function range({ date, time }: CalendarEvent) {
  const start = new Date(`${date}T00:00:00Z`);
  const parsed = parseTime(time);
  if (parsed) start.setUTCHours(parsed.hours, parsed.minutes);
  const end = new Date(start.getTime() + (parsed ? 4 : 24) * 3_600_000);
  const stamp = (value: Date) => value.toISOString().replace(/[-:]|\.\d{3}Z/g, "").slice(0, parsed ? 15 : 8);
  return { start: stamp(start), end: stamp(end), allDay: !parsed };
}

export function googleCalendarUrl(event: CalendarEvent) {
  const { start, end } = range(event);
  const params = new URLSearchParams({ action: "TEMPLATE", text: event.title, dates: `${start}/${end}`, location: event.location });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export function icsFile(event: CalendarEvent) {
  const { start, end, allDay } = range(event);
  const escape = (value: string) => value.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
  const type = allDay ? ";VALUE=DATE" : "";
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//wedding-invitation//EN", "BEGIN:VEVENT",
    `UID:${start}-${encodeURIComponent(event.title)}`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
    `DTSTART${type}:${start}`, `DTEND${type}:${end}`, `SUMMARY:${escape(event.title)}`, `LOCATION:${escape(event.location)}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}
