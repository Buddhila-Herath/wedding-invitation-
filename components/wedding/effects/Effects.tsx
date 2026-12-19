"use client";

import { useEffect, useRef, useState } from "react";
import { Heart, Music, Sparkles, VolumeX } from "lucide-react";
import Ornament from "@/components/wedding/effects/Ornament";
import Opening from "@/components/wedding/effects/Opening";
import { isOpeningId } from "@/lib/wedding/openings";
import type { WeddingStyle } from "@/lib/wedding/style";
import { dateLocale, messagesFor } from "@/lib/i18n/messages";

const shapes = {
  petals: { glyph: "", className: "h-3 w-2 rounded-[100%_0_100%_0] bg-[color:var(--w-accent-soft,#e8c9d0)]" },
  leaves: { glyph: "", className: "h-2 w-4 rounded-[100%_0] bg-[color:var(--w-accent,#7b8f6a)]" },
  hearts: { glyph: "♥", className: "text-sm text-[color:var(--w-accent,#c0607a)]" },
  sparkles: { glyph: "✦", className: "text-xs text-[color:var(--w-accent,#d4af37)]" },
  snow: { glyph: "", className: "h-2 w-2 rounded-full bg-white shadow-[0_0_4px_1px_rgba(0,0,0,0.15)]" },
  confetti: { glyph: "", className: "h-3 w-1.5 rounded-[1px] bg-[color:var(--w-accent,#e2557a)] even:bg-[color:var(--w-accent-soft,#7cc6e8)]" },
  bubbles: { glyph: "", className: "h-3 w-3 rounded-full border border-[color:var(--w-accent-soft,#e8d7a8)]" },
  embers: { glyph: "", className: "h-1.5 w-1.5 rounded-full bg-[#ffb057] shadow-[0_0_6px_2px_#ff7a2b]" },
  rain: { glyph: "", className: "h-4 w-px bg-[color:var(--w-accent-soft,#b8c8d8)]" },
};
const RISING = new Set(["bubbles", "embers"]);

function Particles({ kind }: { kind?: WeddingStyle["particles"] }) {
  if (!kind || kind === "none") return null;
  const shape = shapes[kind];
  return (
    <div aria-hidden="true" className="wedding-particles pointer-events-none fixed inset-0 z-[55] overflow-hidden" data-rise={RISING.has(kind) ? "true" : undefined}>
      {Array.from({ length: 18 }, (_, i) => (
        // Spread evenly, with varied timing so the pattern does not repeat visibly.
        <span key={i} className={`wedding-particle absolute -top-6 ${kind === "rain" ? "wedding-particle-rain" : ""}`} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${-(i * 1.7)}s`, animationDuration: kind === "rain" ? `${2 + (i % 4) * 0.4}s` : `${11 + (i % 6) * 2}s` }}>
          <span className={`block opacity-70 ${shape.className}`}>{shape.glyph}</span>
        </span>
      ))}
    </div>
  );
}

function Cover({ kind, ornament, names, date, greeting, onOpen, language }: {
  language?: string;
  onOpen: () => void;
  kind: "card" | "curtain" | "lift";
  ornament?: WeddingStyle["ornament"];
  /** Two partners' names, or one event title. */
  names: string[];
  date?: string;
  greeting?: string;
}) {
  const t = messagesFor(language);
  const [phase, setPhase] = useState<"closed" | "opening" | "open">("closed");

  useEffect(() => {
    if (phase === "open") return;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== "opening") return;
    const timeout = window.setTimeout(() => setPhase("open"), 1100);
    return () => window.clearTimeout(timeout);
  }, [phase]);

  if (phase === "open") return null;
  const day = date ? new Date(`${date}T00:00:00`).toLocaleDateString(dateLocale(language), { day: "numeric", month: "long", year: "numeric" }) : "";

  return (
    <div className={`wedding-cover fixed inset-0 z-[60] flex items-center justify-center p-5 cover-${kind === "card" ? "fade" : kind} ${phase === "opening" ? "is-opening" : ""}`} role="dialog" aria-label={t.cover}>
      <div className="cover-panel cover-left" />
      <div className="cover-panel cover-right" />
      <div className="cover-card relative flex min-h-[26rem] w-full max-w-md flex-col items-center justify-center overflow-hidden rounded-2xl bg-[color:var(--w-bg,#faf9f6)] px-8 py-12 text-center text-[color:var(--w-text,#222222)] shadow-2xl">
        <Ornament kind={ornament} size="120px" />
        {names.length > 1
          ? <Heart className="text-[color:var(--w-accent,#b89546)]" size={26} fill="currentColor" />
          : <Sparkles className="text-[color:var(--w-accent,#b89546)]" size={26} />}
        {greeting && <p className="mt-4 font-(family-name:--font-cormorant) text-xl italic">{greeting}</p>}
        <p className="mt-5 font-(family-name:--font-cormorant) text-4xl">{names[0]}</p>
        {names.length > 1 && (
          <>
            <p className="font-(family-name:--font-great-vibes) text-2xl text-[color:var(--w-accent,#b89546)]">&amp;</p>
            <p className="font-(family-name:--font-cormorant) text-4xl">{names[1]}</p>
          </>
        )}
        {day && <p className="mt-5 font-(family-name:--font-montserrat) text-xs uppercase tracking-[0.25em] text-[color:var(--w-muted,#666666)]">{day}</p>}
        <button autoFocus className="relative mt-8 rounded-full bg-[color:var(--w-accent,#b89546)] px-9 py-3 font-(family-name:--font-montserrat) text-sm text-white shadow-lg" onClick={() => { onOpen(); setPhase("opening"); }} type="button">
          {t.openInvitation}
        </button>
      </div>
    </div>
  );
}

export default function Effects({ style, names, date, greeting, music, language }: {
  music?: string;
  language?: string;
  style?: WeddingStyle;
  names?: string[];
  date?: string;
  greeting?: string;
}) {
  const t = messagesFor(language);
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  // Browsers only allow sound from a tap, so playback starts from the cover or the button.
  const play = () => { void audio.current?.play().catch(() => setPlaying(false)); };

  return (
    <>
      {music && (
        <>
          <audio loop onPause={() => setPlaying(false)} onPlay={() => setPlaying(true)} preload="none" ref={audio} src={music} />
          <button
            aria-label={playing ? t.pauseMusic : t.playMusic}
            className={`fixed bottom-24 right-4 z-[56] flex h-11 w-11 items-center justify-center rounded-full bg-[color:var(--w-accent,#b89546)] text-white shadow-lg lg:bottom-6 ${playing ? "wedding-music-playing" : ""}`}
            onClick={() => (playing ? audio.current?.pause() : play())}
            type="button"
          >
            {playing ? <Music size={18} /> : <VolumeX size={18} />}
          </button>
        </>
      )}
      <Particles kind={style?.particles} />
      {/* A registered opening experience replaces the older cover styles; unknown ids are ignored. */}
      {names && isOpeningId(style?.opening) && <Opening id={style.opening} names={names} date={date} greeting={greeting} language={language} onOpen={play} />}
      {names && !isOpeningId(style?.opening) && style?.cover && style.cover !== "none" && <Cover kind={style.cover} ornament={style.ornament} names={names} date={date} greeting={greeting} language={language} onOpen={play} />}
    </>
  );
}
