"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { OPENING_EXPERIENCES, openingDuration, type OpeningId } from "@/lib/wedding/openings";
import { dateLocale, messagesFor } from "@/lib/i18n/messages";

/** Trigonometry can differ in the last digits between the server and the browser, which React reports as a hydration mismatch. Rounded, both sides print the same number. */
const round = (value: number) => Math.round(value * 1000) / 1000;

const A = "var(--w-accent, #b89546)";
const S = "var(--w-accent-soft, #e3d3a8)";
const P = "var(--w-bg, #fbf8f1)";
const I = "var(--w-text, #2a2520)";
const DEEP = `color-mix(in srgb, ${A} 55%, black)`;

/** One drawing per opening, on a 120 x 120 grid, in the template's own colours. */
const MOTIFS: Record<OpeningId, ReactNode> = {
  "scroll-unroll": (
    <>
      <rect x="30" y="24" width="60" height="72" rx="2" fill={P} stroke={A} strokeWidth="1.5" />
      {[38, 46, 54, 62, 70, 78].map((y) => <path key={y} d={`M40 ${y} H${y % 16 ? 80 : 70}`} stroke={S} strokeWidth="2" strokeLinecap="round" />)}
      {[20, 96].map((y) => <g key={y}><rect x="24" y={y} width="72" height="8" rx="4" fill={A} /><circle cx="22" cy={y + 4} r="5" fill={DEEP} /><circle cx="98" cy={y + 4} r="5" fill={DEEP} /></g>)}
      <path d="M60 96 q-6 10 -14 12 M60 96 q6 10 14 12" stroke={DEEP} strokeWidth="1.5" fill="none" />
    </>
  ),
  "petal-bloom": (
    <g transform="translate(60 60)">
      {Array.from({ length: 8 }, (_, i) => <path key={`o${i}`} d="M0 0 C-14 -12 -12 -40 0 -46 C12 -40 14 -12 0 0Z" fill={S} stroke={A} strokeWidth="1" transform={`rotate(${i * 45})`} />)}
      {Array.from({ length: 8 }, (_, i) => <path key={`i${i}`} d="M0 0 C-8 -8 -7 -26 0 -30 C7 -26 8 -8 0 0Z" fill={P} stroke={A} strokeWidth="0.8" transform={`rotate(${i * 45 + 22.5})`} />)}
      <circle r="8" fill={A} />
      {Array.from({ length: 10 }, (_, i) => <circle key={i} cx={round(Math.cos(i * 0.63) * 11)} cy={round(Math.sin(i * 0.63) * 11)} r="1.3" fill={DEEP} />)}
    </g>
  ),
  "lantern-glow": (
    <>
      <circle cx="60" cy="66" r="40" fill="url(#op-glow)" />
      <path d="M60 6 V22" stroke={A} strokeWidth="1.5" />
      <rect x="48" y="22" width="24" height="7" rx="2" fill={A} />
      <path d="M42 30 H78 L84 46 V86 L78 98 H42 L36 86 V46Z" fill={S} stroke={A} strokeWidth="1.5" />
      {[48, 60, 72].map((x) => <path key={x} d={`M${x} 30 V98`} stroke={A} strokeWidth="0.8" opacity="0.6" />)}
      <path className="op-flame" d="M60 56 C52 66 54 78 60 80 C66 78 68 66 60 56Z" fill="#ffd27a" />
      <rect x="48" y="98" width="24" height="6" rx="2" fill={A} />
      <path d="M60 104 V114" stroke={A} strokeWidth="2" />
    </>
  ),
  "gatefold-open": (
    <>
      <rect x="18" y="20" width="42" height="80" rx="3" fill={P} stroke={A} strokeWidth="1.5" />
      <rect x="60" y="20" width="42" height="80" rx="3" fill={P} stroke={A} strokeWidth="1.5" />
      <rect x="24" y="26" width="30" height="68" rx="2" fill="none" stroke={S} strokeWidth="1" />
      <rect x="66" y="26" width="30" height="68" rx="2" fill="none" stroke={S} strokeWidth="1" />
      <g transform="translate(60 60)">
        {Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx="0" cy="-8" rx="4" ry="8" fill={A} transform={`rotate(${i * 45})`} />)}
        <circle r="6" fill={DEEP} />
        <circle r="2.5" fill={S} />
      </g>
    </>
  ),
  "bell-ripple": (
    <>
      {[28, 38, 48].map((r) => <circle className="op-ring" key={r} cx="60" cy="58" r={r} fill="none" stroke={S} strokeWidth="1.2" />)}
      <path d="M60 18 V26" stroke={A} strokeWidth="2.5" />
      <path d="M38 78 C40 52 44 30 60 28 C76 30 80 52 82 78 L88 84 H32Z" fill={A} />
      <path d="M44 74 C46 54 50 38 60 36" stroke={S} strokeWidth="2" fill="none" opacity="0.7" />
      <circle cx="60" cy="90" r="6" fill={DEEP} />
    </>
  ),
  "envelope-open": (
    <>
      <rect x="16" y="34" width="88" height="58" rx="4" fill={P} stroke={A} strokeWidth="1.5" />
      <path d="M16 92 L60 62 L104 92" fill={S} stroke={A} strokeWidth="1" />
      <path className="op-flap" d="M16 34 L60 70 L104 34Z" fill={S} stroke={A} strokeWidth="1.5" />
      <circle cx="60" cy="66" r="9" fill={A} />
      <path d="M56 66 C56 62 60 62 60 65 C60 62 64 62 64 66 C64 69 60 71 60 72 C60 71 56 69 56 66Z" fill={P} />
    </>
  ),
  "candle-reveal": (
    <>
      <circle cx="60" cy="36" r="30" fill="url(#op-glow)" />
      <path className="op-flame" d="M60 16 C50 30 52 44 60 46 C68 44 70 30 60 16Z" fill="#ffc861" />
      <path d="M60 28 C56 36 57 42 60 43 C63 42 64 36 60 28Z" fill="#fff3d0" />
      <path d="M60 46 V52" stroke={I} strokeWidth="1.5" />
      <rect x="50" y="52" width="20" height="44" rx="3" fill={P} stroke={A} strokeWidth="1.2" />
      <path d="M50 62 l20 -6 M50 74 l20 -6 M50 86 l20 -6" stroke={S} strokeWidth="3" />
      <ellipse cx="60" cy="100" rx="36" ry="7" fill={A} />
    </>
  ),
  "balloon-pop": (
    <>
      {[[38, 46, A], [62, 34, S], [84, 50, DEEP]].map(([x, y, fill]) => (
        <g key={String(x)}>
          <ellipse cx={x as number} cy={y as number} rx="16" ry="20" fill={fill as string} />
          <ellipse cx={(x as number) - 5} cy={(y as number) - 7} rx="4" ry="6" fill="#fff" opacity="0.45" />
          <path d={`M${x} ${(y as number) + 20} l-2 4 h4z`} fill={fill as string} />
          <path d={`M${x} ${(y as number) + 24} C${(x as number) - 6} ${(y as number) + 40} ${(x as number) + 6} ${(y as number) + 52} 60 110`} stroke={I} strokeWidth="0.8" fill="none" opacity="0.6" />
        </g>
      ))}
    </>
  ),
  "capsule-reveal": (
    <>
      <circle cx="60" cy="60" r="44" fill="url(#op-glow)" />
      <rect x="38" y="16" width="44" height="88" rx="22" fill={S} stroke={A} strokeWidth="1.5" />
      <path d="M38 60 H82" stroke={A} strokeWidth="3" />
      <rect x="38" y="16" width="44" height="44" rx="22" fill={A} opacity="0.85" />
      <path d="M48 30 q4 -6 10 -6" stroke="#fff" strokeWidth="2" fill="none" opacity="0.6" />
    </>
  ),
  "vinyl-reveal": (
    <g className="op-spin-target" style={{ transformOrigin: "60px 60px" }}>
      <circle cx="60" cy="60" r="48" fill="#141217" />
      {[42, 36, 30, 24].map((r) => <circle key={r} cx="60" cy="60" r={r} fill="none" stroke="#2c2930" strokeWidth="1" />)}
      <circle cx="60" cy="60" r="16" fill={A} />
      <circle cx="60" cy="60" r="2.5" fill="#141217" />
      <path d="M28 32 A44 44 0 0 1 60 16" stroke="#fff" strokeWidth="2" opacity="0.25" fill="none" />
    </g>
  ),
  "pinata-reveal": (
    <>
      <path d="M60 4 V24" stroke={I} strokeWidth="1" />
      <path d="M60 24 L70 46 L94 48 L76 64 L82 88 L60 76 L38 88 L44 64 L26 48 L50 46Z" fill={A} />
      {[36, 46, 56, 66, 76].map((y, i) => <path key={y} d={`M30 ${y + 6} H90`} stroke={[S, "#f28aa6", "#7cc6e8", "#ffd166", S][i]} strokeWidth="3" opacity="0.8" clipPath="url(#op-star)" />)}
      {[44, 52, 60, 68, 76].map((x) => <path key={x} d={`M${x} 82 v${10 + (x % 3) * 4}`} stroke={S} strokeWidth="2" />)}
    </>
  ),
  "ticket-tear": (
    <>
      <path d="M12 36 H108 V52 a8 8 0 0 0 0 16 V84 H12 V68 a8 8 0 0 0 0 -16Z" fill={P} stroke={A} strokeWidth="1.5" />
      <path d="M82 38 V82" stroke={A} strokeWidth="1.5" strokeDasharray="3 4" />
      <text x="47" y="58" textAnchor="middle" fontSize="9" letterSpacing="2" fill={A} fontFamily="sans-serif">ADMIT</text>
      <text x="47" y="72" textAnchor="middle" fontSize="12" letterSpacing="2" fill={I} fontFamily="serif">ONE</text>
      <path d="M95 50 V70" stroke={A} strokeWidth="5" strokeDasharray="1 2" />
    </>
  ),
  "clapperboard-flash": (
    <>
      <rect x="20" y="46" width="80" height="54" rx="3" fill="#1b1a1f" />
      <g className="op-clapper" style={{ transformOrigin: "20px 46px" }}>
        <rect x="20" y="32" width="80" height="12" fill="#f4f1ea" transform="rotate(-14 20 44)" />
        {[26, 42, 58, 74, 90].map((x) => <path key={x} d={`M${x} 32 l8 0 l-6 12 l-8 0z`} fill="#1b1a1f" transform="rotate(-14 20 44)" />)}
      </g>
      {[60, 72, 84].map((y) => <path key={y} d={`M28 ${y} H92`} stroke={A} strokeWidth="1" opacity="0.7" />)}
      <circle cx="94" cy="20" r="6" fill={A} opacity="0.9" />
    </>
  ),
  "vault-open": (
    <>
      <circle cx="60" cy="60" r="50" fill="#2a2d33" stroke={A} strokeWidth="2" />
      <circle cx="60" cy="60" r="40" fill="#383c44" stroke="#4b505a" strokeWidth="2" />
      {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={round(60 + Math.cos((i * Math.PI) / 6) * 45)} cy={round(60 + Math.sin((i * Math.PI) / 6) * 45)} r="2.5" fill={A} />)}
      <g className="op-spin-target" style={{ transformOrigin: "60px 60px" }}>
        {[0, 60, 120].map((r) => <rect key={r} x="57" y="30" width="6" height="60" rx="3" fill={A} transform={`rotate(${r} 60 60)`} />)}
        <circle cx="60" cy="60" r="9" fill={DEEP} stroke={A} strokeWidth="2" />
      </g>
    </>
  ),
  "champagne-pop": (
    <>
      <path d="M52 108 H68 V70 C68 58 74 54 74 42 V30 H46 V42 C46 54 52 58 52 70Z" fill={DEEP} />
      <rect x="46" y="22" width="28" height="12" rx="2" fill={A} />
      <path d="M50 78 H70 V96 H50Z" fill={S} opacity="0.85" />
      <ellipse className="op-cork" cx="60" cy="14" rx="7" ry="6" fill="#c9a26a" />
      {[[40, 22], [80, 18], [34, 40], [86, 36], [74, 6]].map(([x, y]) => <circle className="op-bubble" key={`${x}${y}`} cx={x} cy={y} r="3" fill="none" stroke={A} strokeWidth="1" />)}
    </>
  ),
  "locker-open": (
    <>
      <rect x="30" y="8" width="60" height="104" rx="3" fill={A} stroke={DEEP} strokeWidth="2" />
      {[20, 26, 32].map((y) => <path key={y} d={`M42 ${y} H78`} stroke={DEEP} strokeWidth="2.5" strokeLinecap="round" />)}
      {[90, 96, 102].map((y) => <path key={y} d={`M42 ${y} H78`} stroke={DEEP} strokeWidth="2.5" strokeLinecap="round" />)}
      <rect x="44" y="46" width="32" height="12" rx="2" fill={P} />
      <text x="60" y="55" textAnchor="middle" fontSize="8" fill={I} fontFamily="sans-serif">2007</text>
      <rect x="78" y="62" width="5" height="18" rx="2" fill={P} />
      <rect x="40" y="64" width="22" height="16" fill="#fff8c4" transform="rotate(-8 51 72)" />
    </>
  ),
  "projector-slides": (
    <>
      <path d="M16 60 L64 30 V90Z" fill={S} opacity="0.35" />
      <rect x="58" y="28" width="52" height="64" rx="2" fill="#1d1b20" />
      {[34, 46, 58, 70, 82].map((y) => <g key={y}><rect x="61" y={y} width="4" height="5" fill={P} /><rect x="103" y={y} width="4" height="5" fill={P} /></g>)}
      <rect className="op-frame" x="69" y="36" width="30" height="22" fill={S} />
      <rect className="op-frame" x="69" y="62" width="30" height="22" fill={A} />
      <circle cx="16" cy="60" r="8" fill={A} />
    </>
  ),
  "time-capsule": (
    <>
      <g className="op-lid">
        <path d="M22 44 C22 30 98 30 98 44 V50 H22Z" fill={A} />
        <rect x="54" y="40" width="12" height="12" rx="2" fill={P} stroke={DEEP} />
      </g>
      <rect x="22" y="50" width="76" height="52" rx="4" fill={DEEP} />
      <path d="M22 66 H98 M22 86 H98" stroke={A} strokeWidth="2" />
      <circle cx="60" cy="76" r="9" fill={P} stroke={A} strokeWidth="1.5" />
      <path d="M60 70 V76 L64 79" stroke={I} strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </>
  ),
  "map-journey": (
    <>
      <path d="M12 26 L44 18 L76 26 L108 18 V94 L76 102 L44 94 L12 102Z" fill={P} stroke={A} strokeWidth="1.5" />
      <path d="M44 18 V94 M76 26 V102" stroke={S} strokeWidth="1" />
      <path className="op-route" d="M22 88 C34 70 50 84 58 66 S82 54 86 40" stroke={A} strokeWidth="2.5" fill="none" strokeDasharray="4 5" strokeLinecap="round" />
      <path d="M86 20 C78 20 74 26 74 32 C74 42 86 52 86 52 C86 52 98 42 98 32 C98 26 94 20 86 20Z" fill={DEEP} />
      <circle cx="86" cy="32" r="4" fill={P} />
      <circle cx="22" cy="88" r="4" fill={A} />
    </>
  ),
  "gift-unwrap": (
    <>
      <rect x="22" y="54" width="76" height="52" rx="3" fill={A} />
      <g className="op-lid">
        <rect x="16" y="40" width="88" height="16" rx="3" fill={DEEP} />
        <rect x="54" y="40" width="12" height="16" fill={S} />
        <path d="M60 40 C46 22 30 28 40 40Z M60 40 C74 22 90 28 80 40Z" fill={S} stroke={P} strokeWidth="1" />
      </g>
      <rect x="54" y="54" width="12" height="52" fill={S} />
    </>
  ),
  "bonfire-light": (
    <>
      <circle cx="60" cy="64" r="44" fill="url(#op-glow)" />
      <path className="op-flame" d="M60 20 C40 46 38 70 60 86 C82 70 80 46 60 20Z" fill="#f07c2b" />
      <path className="op-flame" d="M60 42 C50 58 50 72 60 84 C70 72 70 58 60 42Z" fill="#ffc861" />
      <rect x="22" y="88" width="76" height="9" rx="4.5" fill="#6b3f22" transform="rotate(12 60 92)" />
      <rect x="22" y="88" width="76" height="9" rx="4.5" fill="#7d4a28" transform="rotate(-12 60 92)" />
    </>
  ),
  "basket-open": (
    <>
      <path d="M34 50 C34 20 86 20 86 50" stroke={DEEP} strokeWidth="5" fill="none" />
      <g className="op-lid"><rect x="16" y="46" width="88" height="12" rx="3" fill={DEEP} /></g>
      <path d="M20 58 H100 L92 104 H28Z" fill={A} />
      {[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4, 5].map((c) => (r + c) % 2 === 0 && <rect key={`${r}${c}`} x={28 + c * 11} y={62 + r * 10} width="11" height="10" fill={P} opacity="0.75" />))}
      <circle cx="44" cy="44" r="6" fill="#d94a4a" /><path d="M44 38 q2 -4 6 -4" stroke="#4d7a3a" strokeWidth="2" fill="none" />
    </>
  ),
  "fog-wipe": (
    <>
      <rect x="18" y="14" width="84" height="92" rx="4" fill={S} opacity="0.55" stroke={A} strokeWidth="2" />
      <path d="M60 14 V106 M18 60 H102" stroke={A} strokeWidth="2" />
      {[[30, 30], [46, 44], [78, 26], [88, 48], [34, 78], [72, 74], [84, 92], [50, 94]].map(([x, y]) => <path className="op-drop" key={`${x}${y}`} d={`M${x} ${y} c-3 5 -3 8 0 8 c3 0 3 -3 0 -8z`} fill={P} opacity="0.9" />)}
      <path d="M26 40 C40 32 54 46 70 38 S96 40 98 36" stroke={P} strokeWidth="6" strokeLinecap="round" opacity="0.5" fill="none" />
    </>
  ),
  "fireworks-reveal": (
    <>
      {[[40, 40, 24, A], [82, 34, 18, S], [70, 78, 22, A]].map(([x, y, r, c]) => (
        <g key={`${x}${y}`} className="op-burst-star" transform={`translate(${x} ${y})`}>
          {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M0 0 L0 ${-(r as number)}`} stroke={c as string} strokeWidth="1.6" strokeLinecap="round" transform={`rotate(${i * 30})`} />)}
          <circle r="3" fill={c as string} />
        </g>
      ))}
      {[[20, 90], [100, 96], [30, 14], [104, 60]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.5" fill={S} />)}
    </>
  ),
};

/** The opening's drawing, for the gallery, the admin picker and the opening itself. */
export function OpeningMotif({ id, className = "h-24 w-24" }: { id: OpeningId; className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 120 120" overflow="visible">
      <defs>
        <radialGradient id="op-glow"><stop offset="0%" stopColor="#ffe3a3" stopOpacity="0.9" /><stop offset="100%" stopColor="#ffe3a3" stopOpacity="0" /></radialGradient>
        <clipPath id="op-star"><path d="M60 24 L70 46 L94 48 L76 64 L82 88 L60 76 L38 88 L44 64 L26 48 L50 46Z" /></clipPath>
      </defs>
      {MOTIFS[id]}
    </svg>
  );
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const BURST_COUNT = 16;

/**
 * The opening screen. The guest opens it with the button, a tap anywhere on the scene, or Enter /
 * Space. With reduced motion (or `reducedMotion`) it simply fades. No permissions, no sound: music
 * only starts through `onOpen`, which runs inside the guest's own tap.
 */
export default function Opening({ id, names, date, greeting, onOpen, onDone, contained = false, reducedMotion, language }: {
  id: OpeningId;
  language?: string;
  names: string[];
  date?: string;
  greeting?: string;
  onOpen?: () => void;
  onDone?: () => void;
  /** Inside a preview box (admin) instead of covering the whole screen. */
  contained?: boolean;
  /** Force the reduced-motion version (admin preview); otherwise follows the device setting. */
  reducedMotion?: boolean;
}) {
  const experience = OPENING_EXPERIENCES[id];
  const t = messagesFor(language);
  const [phase, setPhase] = useState<"closed" | "opening" | "open">("closed");
  const [reduced, setReduced] = useState(Boolean(reducedMotion));
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    const update = () => setReduced(Boolean(reducedMotion) || prefersReducedMotion());
    update();
    media?.addEventListener?.("change", update);
    return () => media?.removeEventListener?.("change", update);
  }, [reducedMotion]);

  useEffect(() => {
    if (contained || phase === "open") return;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = ""; };
  }, [contained, phase]);

  useEffect(() => {
    if (phase !== "opening") return;
    const timeout = window.setTimeout(() => { setPhase("open"); onDone?.(); }, openingDuration(id, reduced));
    return () => window.clearTimeout(timeout);
  }, [phase, id, reduced, onDone]);

  useEffect(() => { if (!contained) button.current?.focus({ preventScroll: true }); }, [contained]);

  function open() {
    if (phase !== "closed") return;
    onOpen?.();
    setPhase("opening");
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target === button.current) return; // the button handles its own keys
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open();
    }
  }

  if (phase === "open") return null;
  const day = date ? new Date(`${date}T00:00:00`).toLocaleDateString(dateLocale(language), { day: "numeric", month: "long", year: "numeric" }) : "";

  return (
    <div
      aria-label={t.cover}
      aria-modal={contained ? undefined : true}
      className={`opening ${contained ? "absolute" : "fixed"} inset-0 ${contained ? "z-10" : "z-[60]"} flex items-center justify-center overflow-hidden p-5 ${phase === "opening" ? "is-opening" : ""}`}
      data-burst={reduced ? "none" : experience.burst}
      data-exit={reduced ? "fade" : experience.exit}
      data-idle={reduced ? "none" : experience.idle}
      data-opening={id}
      data-phase={phase}
      data-reduced={reduced ? "true" : "false"}
      data-testid="opening"
      data-tone={experience.tone}
      onClick={open}
      onKeyDown={onKeyDown}
      role="dialog"
      style={{ "--op-duration": `${openingDuration(id, reduced)}ms` } as CSSProperties}
      tabIndex={-1}
    >
      <div aria-hidden="true" className="op-leaf op-leaf-a" />
      <div aria-hidden="true" className="op-leaf op-leaf-b" />
      <div aria-hidden="true" className="op-light" />
      <div className="op-stage relative flex w-full max-w-sm flex-col items-center rounded-[1.75rem] bg-[color:var(--w-bg,#faf9f6)] px-7 py-9 text-center text-[color:var(--w-text,#222222)] shadow-2xl">
        <span className="op-motif block"><OpeningMotif id={id} className="h-28 w-28 sm:h-32 sm:w-32" /></span>
        {greeting && <p className="mt-4 font-(family-name:--font-cormorant) text-xl italic">{greeting}</p>}
        <p className="mt-3 font-(family-name:--font-cormorant) text-3xl leading-tight sm:text-4xl">{names[0]}</p>
        {names.length > 1 && (
          <>
            <p className="font-(family-name:--font-great-vibes) text-2xl text-[color:var(--w-accent,#b89546)]">&amp;</p>
            <p className="font-(family-name:--font-cormorant) text-3xl leading-tight sm:text-4xl">{names[1]}</p>
          </>
        )}
        {day && <p className="mt-4 font-(family-name:--font-montserrat) text-xs uppercase tracking-[0.25em] text-[color:var(--w-muted,#666666)]">{day}</p>}
        <button
          className="relative mt-7 min-h-11 rounded-full bg-[color:var(--w-accent,#b89546)] px-9 py-3 font-(family-name:--font-montserrat) text-sm font-medium text-[color:var(--w-bg,#ffffff)] shadow-lg focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--w-accent,#b89546)]"
          onClick={(event) => { event.stopPropagation(); open(); }}
          ref={button}
          type="button"
        >
          {t.openInvitation}
        </button>
        <p className="mt-3 font-(family-name:--font-montserrat) text-[11px] text-[color:var(--w-muted,#666666)]">{t.tapToOpen}</p>
      </div>
      {!reduced && experience.burst !== "none" && (
        <div aria-hidden="true" className="op-burst pointer-events-none absolute inset-0">
          {Array.from({ length: BURST_COUNT }, (_, i) => (
            <span key={i} style={{ "--a": `${(360 / BURST_COUNT) * i + (i % 3) * 7}deg`, "--d": `${32 + (i % 4) * 9}vmin`, "--i": i } as CSSProperties} />
          ))}
        </div>
      )}
    </div>
  );
}
