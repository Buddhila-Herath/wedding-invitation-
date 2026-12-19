import { Heart } from "lucide-react";
import { dateLocale, weekdayNames } from "@/lib/i18n/messages";

export default function MonthCalendar({ date, language }: { date: Date; language?: string }) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const blanks = (new Date(year, month, 1).getDay() + 6) % 7; // weeks start on Monday
  const days = new Date(year, month + 1, 0).getDate();
  return (
    <div className="mx-auto mb-12 w-full max-w-xs rounded-2xl border border-[color:var(--w-accent,#D4AF37)]/30 bg-white/70 p-5 font-(family-name:--font-montserrat) text-[#333]">
      <p className="text-center font-(family-name:--font-cormorant) text-2xl">{date.toLocaleDateString(dateLocale(language), { month: "long", year: "numeric" })}</p>
      <div className="mt-3 grid grid-cols-7 gap-y-1 text-center text-xs">
        {weekdayNames(language).map((name) => <span className="pb-1 font-semibold text-[color:var(--w-accent,#8C7355)]" key={name}>{name}</span>)}
        {Array.from({ length: blanks }, (_, index) => <span key={`blank-${index}`} />)}
        {Array.from({ length: days }, (_, index) => index + 1).map((day) => (
          <span aria-current={day === date.getDate() ? "date" : undefined} className="relative flex h-8 items-center justify-center" key={day}>
            {day === date.getDate() && <Heart aria-hidden="true" className="hero-beat absolute text-[color:var(--w-accent,#B89546)]" fill="currentColor" size={30} />}
            <span className={day === date.getDate() ? "relative font-bold text-white" : ""}>{day}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
