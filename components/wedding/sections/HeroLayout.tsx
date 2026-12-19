"use client";

import { dateLocale } from "@/lib/i18n/messages";
import Image from "next/image";
import { ArrowDown, Heart, Sparkles } from "lucide-react";
import Ornament from "@/components/wedding/effects/Ornament";
import { useWedding, useWeddingContent } from "@/components/wedding/WeddingProvider";
import { displayNames } from "@/lib/wedding/events";

function Photo({ src, className }: { src: string; className: string }) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <Image alt="" className="object-cover" fill priority sizes="(max-width: 640px) 70vw, 320px" src={src} unoptimized={src.startsWith("https://")} />
    </div>
  );
}

/** The alternative first screens. "classic" is handled by Hero itself. */
export default function HeroLayout({ layout }: { layout: "frame" | "photos" | "envelope" | "cover" }) {
  const wedding = useWedding();
  const content = useWeddingContent();
  const shownNames = displayNames(wedding, [content.couple.groomRole, content.couple.brideRole]);
  const day = wedding?.weddingDate
    ? new Date(`${wedding.weddingDate}T00:00:00`).toLocaleDateString(dateLocale(wedding?.language), { day: "numeric", month: "long", year: "numeric" })
    : content.hero.weddingDateFallback;
  // Couple portraits first, then gallery photos, then the main photo.
  const pool = [content.couple.groomImageUrl, content.couple.brideImageUrl, ...content.gallery.photos, content.hero.imageUrl].filter(Boolean);
  const first = pool[0];
  const second = pool[1] ?? pool[0];
  const kicker = <p className="font-(family-name:--font-montserrat) text-[11px] font-semibold uppercase tracking-[0.35em] text-[color:var(--w-accent,#b89546)]">{content.hero.titleLineOne} {content.hero.titleLineTwo}</p>;
  const names = (
    <h1 className="hero-rise font-(family-name:--font-cormorant) text-5xl leading-tight text-[color:var(--w-text,#222222)] sm:text-6xl">
      {shownNames[0]}
      {shownNames.length > 1 && (
        <>
          <span className="block font-(family-name:--font-great-vibes) text-3xl text-[color:var(--w-accent,#b89546)]">&amp;</span>
          {shownNames[1]}
        </>
      )}
    </h1>
  );
  const date = <p className="font-(family-name:--font-montserrat) text-xs uppercase tracking-[0.3em] text-[color:var(--w-muted,#666666)]">{day}</p>;

  if (layout === "cover") {
    const photo = content.hero.imageUrl || first;
    const date = wedding?.weddingDate ? new Date(`${wedding.weddingDate}T00:00:00`) : null;
    return (
      <section id="home" className="relative isolate flex min-h-[100svh] flex-col items-center justify-center overflow-hidden bg-[color:var(--w-accent,#5b4262)] px-5 py-24 text-center text-white">
        {photo && <Image alt={content.hero.imageAlt} className="-z-20 object-cover" fill priority sizes="100vw" src={photo} unoptimized={photo.startsWith("https://")} />}
        {/* Tinted veil so the white text stays readable over any photo. */}
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--w-accent,#5b4262)_72%,transparent),color-mix(in_srgb,var(--w-accent,#5b4262)_55%,transparent)_45%,color-mix(in_srgb,var(--w-accent,#5b4262)_88%,black))]" />
        <div className="hero-rise flex w-full max-w-2xl flex-col items-center">
          <p className="font-(family-name:--font-montserrat) text-[11px] font-semibold uppercase tracking-[0.4em]">{content.hero.titleLineOne} {content.hero.titleLineTwo}</p>
          <h1 className="mt-6 break-words font-(family-name:--font-cormorant) text-6xl leading-[0.95] sm:text-8xl">
            {shownNames[0]}
            {shownNames.length > 1 && (
              <>
                <span className="my-1 block font-(family-name:--font-great-vibes) text-4xl sm:text-5xl">&amp;</span>
                {shownNames[1]}
              </>
            )}
          </h1>
          {date ? (
            <p className="mt-10 flex items-center gap-4 border-y border-white/40 py-3">
              <span className="font-(family-name:--font-cormorant) text-6xl leading-none">{date.getDate()}</span>
              <span className="text-left font-(family-name:--font-montserrat) text-[11px] uppercase leading-5 tracking-[0.3em]">
                {date.toLocaleDateString(dateLocale(wedding?.language), { month: "long" })}<br />{date.getFullYear()}
              </span>
            </p>
          ) : <p className="mt-10 font-(family-name:--font-montserrat) text-xs uppercase tracking-[0.3em]">{day}</p>}
          <a href="#invitation" className="mt-10 inline-flex min-h-12 items-center gap-3 bg-white px-8 py-4 font-(family-name:--font-montserrat) text-[11px] font-semibold uppercase tracking-[0.25em] text-[color:var(--w-accent,#5b4262)] shadow-lg transition hover:-translate-y-0.5">
            {content.hero.invitationLabel}
            <ArrowDown aria-hidden="true" size={14} />
          </a>
        </div>
      </section>
    );
  }

  return (
    <section id="home" className="relative flex min-h-screen flex-col items-center justify-center gap-7 overflow-hidden bg-[color:var(--w-bg,#faf9f6)] px-5 pb-28 pt-28 text-center">
      {layout === "frame" && (
        <div className="relative flex min-h-[70vh] w-full max-w-md flex-col items-center justify-center gap-7 px-8 py-16">
          <Ornament kind="arch" />
          {kicker}
          {shownNames.length > 1
            ? <Heart className="hero-beat text-[color:var(--w-accent,#b89546)]" size={22} fill="currentColor" />
            : <Sparkles className="hero-beat text-[color:var(--w-accent,#b89546)]" size={22} />}
          {names}
          {date}
        </div>
      )}

      {layout === "photos" && first && (
        <>
          {kicker}
          <div className="relative h-[22rem] w-full max-w-sm">
            <div className="hero-card-left absolute left-2 top-0 w-[56%] bg-white p-2 pb-6 shadow-xl"><Photo src={first} className="aspect-[3/4]" /></div>
            <div className="hero-card-right absolute bottom-0 right-2 w-[56%] bg-white p-2 pb-6 shadow-xl"><Photo src={second} className="aspect-[3/4]" /></div>
          </div>
          {names}
          {date}
        </>
      )}

      {layout === "envelope" && first && (
        <>
          {kicker}
          <div className="relative mt-4 h-[21rem] w-[18rem]">
            <div className="absolute inset-x-0 bottom-0 h-44 rounded-b-xl bg-[color:var(--w-accent,#b89546)] brightness-75" />
            <div className="hero-slide absolute inset-x-7 bottom-16 bg-white p-2 shadow-xl"><Photo src={first} className="aspect-[4/5]" /></div>
            <div className="absolute inset-x-0 bottom-0 h-44 rounded-b-xl bg-[color:var(--w-accent,#b89546)] [clip-path:polygon(0_0,50%_55%,100%_0,100%_100%,0_100%)]" />
            <span className="absolute bottom-12 left-1/2 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full bg-[color:var(--w-accent-soft,#e0cfa0)] text-[color:var(--w-accent,#8a6a20)] shadow-lg ring-4 ring-[color:var(--w-accent-soft,#e0cfa0)]/50">
              {shownNames.length > 1 ? <Heart size={22} fill="currentColor" /> : <Sparkles size={22} />}
            </span>
          </div>
          {names}
          {date}
        </>
      )}
    </section>
  );
}
