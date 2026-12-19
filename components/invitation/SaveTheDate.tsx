"use client";

import { CalendarPlus } from "lucide-react";
import { googleCalendarUrl, icsFile } from "@/lib/wedding/calendar";
import { calendarTitle, isWedding, siteDate, siteTime } from "@/lib/wedding/events";
import type { PublicInvitation } from "@/lib/types";
import { dateLocale, messagesFor } from "@/lib/i18n/messages";

export default function SaveTheDate({ wedding }: { wedding: PublicInvitation["wedding"] }) {
  const t = messagesFor(wedding.language);
  const event = {
    title: calendarTitle(wedding),
    date: siteDate(wedding),
    time: siteTime(wedding),
    location: [wedding.venueName, wedding.venueAddress].filter(Boolean).join(", "),
  };
  const day = new Date(`${event.date}T00:00:00Z`);
  if (Number.isNaN(day.getTime())) return null;

  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(dateLocale(wedding.language) === "en" ? "en-GB" : dateLocale(wedding.language), { ...options, timeZone: "UTC" }).format(day);

  function downloadCalendar() {
    const url = URL.createObjectURL(new Blob([icsFile(event)], { type: "text/calendar" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = isWedding(wedding) ? "wedding.ics" : "event.ics";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto mt-6 max-w-lg rounded-3xl border border-[color:var(--w-accent,#B89546)]/30 bg-white/70 p-6 text-center shadow-lg sm:p-8">
      <h2 className={`font-(family-name:--font-cormorant) ${dateLocale(wedding.language) === "en" ? "text-2xl" : "text-xl"} sm:text-3xl`}>{t.saveTheDate}</h2>

      <div className="mx-auto mt-5 w-32 overflow-hidden rounded-2xl border border-[color:var(--w-accent,#B89546)]/40 shadow-md">
        <p className="bg-[color:var(--w-accent,#B89546)] py-2 text-xs font-semibold uppercase tracking-[0.25em] text-white">{part({ month: "short" })}</p>
        <p className="pt-2 font-(family-name:--font-cormorant) text-5xl">{part({ day: "numeric" })}</p>
        <p className="pb-3 text-xs tracking-[0.2em]">{part({ year: "numeric" })}</p>
      </div>

      <p className="mt-4 font-(family-name:--font-cormorant) text-2xl">{event.title}</p>
      <p className="mt-1 text-sm">{[part({ weekday: "long" }), event.time].filter(Boolean).join(" · ")}</p>
      {event.location && <p className="mt-1 text-sm opacity-70">{event.location}</p>}

      <a
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[color:var(--w-accent,#B89546)] px-5 py-3.5 font-medium text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg"
        href={googleCalendarUrl(event)}
        rel="noreferrer"
        target="_blank"
      >
        <CalendarPlus size={18} aria-hidden="true" /> {t.addToCalendar}
      </a>
      <button className="mt-3 text-sm underline underline-offset-4" onClick={downloadCalendar} type="button">
        {t.otherCalendar}
      </button>
    </div>
  );
}
