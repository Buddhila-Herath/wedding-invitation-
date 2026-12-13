"use client";

import { useRef } from "react";
import {
  CalendarDays,
  Clock3,
  MapPin,
  Shirt,
  ArrowUpRight,
  Sparkles,
  Heart,
  Navigation,
} from "lucide-react";

import gsap from "gsap";
import { venueMap } from "@/lib/wedding/location";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useWedding, useWeddingAnimationsEnabled, useWeddingContent } from "@/components/wedding/WeddingProvider";

gsap.registerPlugin(ScrollTrigger);

export default function WeddingDetails() {
  const sectionRef = useRef<HTMLElement>(null);
  const wedding = useWedding();
  const content = useWeddingContent();
  const animationsEnabled = useWeddingAnimationsEnabled();
  const date = wedding?.weddingDate ? new Date(`${wedding.weddingDate}T00:00:00`) : null;
  const weddingInfo = [
    {
      number: "01",
      label: content.details.dateLabel,
      title: date?.toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" }) ?? content.details.dateFallback,
      subtitle: date?.toLocaleDateString("en", { weekday: "long" }) ?? "",
      icon: CalendarDays,
    },
    {
      number: "02",
      label: content.details.timeLabel,
      title: wedding?.weddingTime || content.details.timeFallback,
      subtitle: wedding ? content.details.timeSubtitle : "",
      icon: Clock3,
    },
    {
      number: "03",
      label: content.details.venueLabel,
      title: wedding?.venueName || content.details.venueFallback,
      subtitle: wedding?.venueAddress || content.details.venueAddressFallback,
      icon: MapPin,
    },
    {
      number: "04",
      label: content.details.dressCodeLabel,
      title: wedding?.dressCode || content.details.dressCodeFallback,
      subtitle: wedding?.dressCode ? content.details.dressCodeSubtitle : "",
      icon: Shirt,
    },
  ];
  // Any one of: map pin / coordinates, Google Maps link, or venue name and address (see venueMap).
  const { embedUrl: embeddedMapUrl, directionsUrl } = venueMap(wedding);

  useGSAP(
    () => {
      if (!animationsEnabled) return;
      // 1. Header Reveal
      gsap.fromTo(
        ".wedding-heading",
        { y: 50, opacity: 0, rotateX: -30, transformPerspective: 800 },
        {
          y: 0,
          opacity: 1,
          rotateX: 0,
          duration: 1.2,
          stagger: 0.1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ".wedding-heading",
            start: "top 85%",
          },
        }
      );

      // 2. Info Cards Stagger Reveal
      gsap.fromTo(
        ".wedding-info-card",
        { y: 45, opacity: 0, scale: 0.95 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.9,
          stagger: 0.15,
          ease: "back.out(1.2)",
          scrollTrigger: {
            trigger: ".wedding-info-grid",
            start: "top 85%",
          },
        }
      );

      // 3. Map Reveal (Clip Path)
      gsap.fromTo(
        ".wedding-map-wrapper",
        { clipPath: "polygon(0 100%, 100% 100%, 100% 100%, 0 100%)", opacity: 0 },
        {
          clipPath: "polygon(0 0%, 100% 0%, 100% 100%, 0 100%)",
          opacity: 1,
          duration: 1.4,
          ease: "power4.inOut",
          scrollTrigger: {
            trigger: ".wedding-venue-section",
            start: "top 80%",
          },
        }
      );

      // 4. Venue Text Slide In
      gsap.fromTo(
        ".wedding-venue-content",
        { opacity: 0, x: 40 },
        {
          opacity: 1,
          x: 0,
          duration: 1,
          ease: "power3.out",
          delay: 0.3,
          scrollTrigger: {
            trigger: ".wedding-venue-section",
            start: "top 80%",
          },
        }
      );
    },
    { scope: sectionRef, dependencies: [animationsEnabled], revertOnUpdate: true }
  );

  return (
    <section
      ref={sectionRef}
      id="wedding"
      className="relative overflow-hidden bg-[color:var(--w-bg,#FDFBF7)] px-5 py-28 md:px-10 md:py-36"
    >
      {/* ================= LUXURY PATTERN BACKGROUND ================= */}
      <div
        className="pointer-events-none absolute inset-0 z-0 opacity-[0.06]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='120' height='120' viewBox='0 0 120 120' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='%238C7355' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M60 10 C70 30 90 40 60 60 C30 40 50 30 60 10 Z'/%3E%3Cpath d='M60 110 C50 90 30 80 60 60 C90 80 70 90 60 110 Z'/%3E%3Cpath d='M10 60 C30 50 40 30 60 60 C40 90 30 70 10 60 Z'/%3E%3Cpath d='M110 60 C90 70 80 90 60 60 C80 30 90 50 110 60 Z'/%3E%3Ccircle cx='60' cy='60' r='4' fill='%238C7355'/%3E%3Ccircle cx='0' cy='0' r='4' fill='%238C7355'/%3E%3Ccircle cx='120' cy='0' r='4' fill='%238C7355'/%3E%3Ccircle cx='0' cy='120' r='4' fill='%238C7355'/%3E%3Ccircle cx='120' cy='120' r='4' fill='%238C7355'/%3E%3C/g%3E%3C/svg%3E")`,
          backgroundSize: "200px 200px"
        }}
      />

      {/* Subtle Paper Grain */}
      <div
        className="pointer-events-none absolute inset-0 z-0 opacity-40 mix-blend-multiply"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.15'/%3E%3C/svg%3E")`
        }}
      />

      {/* Background Glows */}
      <div className="pointer-events-none absolute -right-32 top-20 h-96 w-96 rounded-full bg-[color:var(--w-accent,#D4AF37)]/10 blur-[120px]" />
      <div className="pointer-events-none absolute -left-32 bottom-20 h-96 w-96 rounded-full bg-[color:var(--w-accent,#D4AF37)]/10 blur-[120px]" />

      <div className="relative z-10 mx-auto max-w-7xl">

        {/* ================= SECTION HEADING ================= */}
        <div className="wedding-heading mb-20 flex flex-col items-center text-center">
          <div className="mb-6 flex items-center justify-center gap-3">
            <span className="h-px w-12 bg-gradient-to-r from-transparent to-[color:var(--w-accent,#8C7355)]" />
            <Sparkles size={16} className="text-[color:var(--w-accent,#8C7355)]" strokeWidth={1.5} />
            <span className="font-(family-name:--font-montserrat) text-[10px] font-semibold uppercase tracking-[0.4em] text-[color:var(--w-accent,#8C7355)]">
              {content.details.eyebrow}
            </span>
            <Sparkles size={16} className="text-[color:var(--w-accent,#8C7355)]" strokeWidth={1.5} />
            <span className="h-px w-12 bg-gradient-to-l from-transparent to-[color:var(--w-accent,#8C7355)]" />
          </div>

          <h2 className="font-(family-name:--font-cormorant) text-5xl font-medium text-[color:var(--w-text,#222222)] md:text-7xl">
            {content.details.titleLineOne} <span className="italic text-[color:var(--w-accent,#B79A50)]">{content.details.titleLineTwo}</span>
          </h2>

          <p className="mx-auto mt-6 max-w-xl font-(family-name:--font-montserrat) text-xs leading-7 text-[color:var(--w-muted,#777777)] md:text-sm">
            {content.details.description}
          </p>
        </div>

        {/* ================= INFORMATION CARDS ================= */}
        <div className="wedding-info-grid grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {weddingInfo.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.number}
                className="wedding-info-card group relative overflow-hidden rounded-2xl border border-[color:var(--w-accent,#D4AF37)]/30 bg-white/60 px-7 py-10 backdrop-blur-md transition-all duration-500 hover:-translate-y-2 hover:border-[color:var(--w-accent,#D4AF37)] hover:shadow-[0_20px_50px_-12px_rgba(100,80,30,0.15)]"
              >
                {/* Decorative Inner Frame */}
                <div className="absolute inset-2 rounded-xl border border-[color:var(--w-accent,#D4AF37)]/10 pointer-events-none" />

                {/* Card Number */}
                <span className="absolute right-6 top-6 font-(family-name:--font-cormorant) text-4xl font-light text-[color:var(--w-accent,#D4AF37)]/30">
                  {item.number}
                </span>

                {/* Icon */}
                <div className="mb-7 flex h-14 w-14 items-center justify-center rounded-full border border-[color:var(--w-accent,#D4AF37)]/30 bg-[color:var(--w-bg,#FDFBF7)] shadow-sm transition-all duration-500 group-hover:bg-[color:var(--w-accent,#D4AF37)] group-hover:shadow-[0_0_15px_color-mix(in_srgb,var(--w-accent,#D4AF37)_40%,transparent)]">
                  <Icon
                    size={22}
                    strokeWidth={1.4}
                    className="text-[color:var(--w-accent,#B79A50)] transition-colors duration-500 group-hover:text-white"
                  />
                </div>

                {/* Card Content */}
                <p className="font-(family-name:--font-montserrat) text-[9px] font-bold uppercase tracking-[0.3em] text-[color:var(--w-accent,#A58A46)]">
                  {item.label}
                </p>

                <h3 className="mt-3 font-(family-name:--font-cormorant) text-2xl font-semibold text-[color:var(--w-text,#222222)]">
                  {item.title}
                </h3>

                <p className="mt-2 font-(family-name:--font-montserrat) text-xs tracking-wide text-[color:var(--w-muted,#888888)]">
                  {item.subtitle}
                </p>

                {/* Bottom Accent Line */}
                <div className="absolute bottom-0 left-0 h-[3px] w-0 bg-gradient-to-r from-[color:var(--w-accent,#D4AF37)] to-[color:var(--w-accent-soft,#E8D9A9)] transition-all duration-500 group-hover:w-full" />
              </div>
            );
          })}
        </div>

        {/* ================= VENUE & MAP SECTION ================= */}
        <div id="location" className="wedding-venue-section mt-28 grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-20">

          {/* Google Maps Iframe Wrapper */}
          <div className="relative">
            {/* Clip-path reveal wrapper */}
            <div className="wedding-map-wrapper relative aspect-[4/3] w-full overflow-hidden rounded-2xl border-4 border-white bg-[color:var(--w-bg-alt,#EDE8DF)] shadow-2xl">

              {embeddedMapUrl ? (
                <iframe
                  src={embeddedMapUrl}
                  className="absolute inset-0 h-full w-full rounded-xl border-0"
                  allowFullScreen={true}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  title={content.details.mapTitle}
                ></iframe>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center" data-testid="map-placeholder">
                  <span className="font-(family-name:--font-cormorant) text-2xl text-[color:var(--w-text,#222222)]">{content.details.venueFallback}</span>
                  {directionsUrl && <span className="text-xs text-[color:var(--w-muted,#555555)]">Use Directions to open the location.</span>}
                </div>
              )}

              {/* Floating Glass Badge over Map */}
              <div className="pointer-events-none absolute right-3 top-3 flex max-w-[48%] items-center gap-2 rounded-full border border-white/50 bg-white/80 px-4 py-2 shadow-lg backdrop-blur-md">
                <MapPin size={14} className="shrink-0 text-[color:var(--w-accent,#B79A50)]" />
                <span className="font-(family-name:--font-montserrat) truncate text-[9px] font-bold uppercase tracking-widest text-[#222]">
                  {wedding?.venueName || content.details.venueFallback}
                </span>
              </div>
            </div>

            {/* Gold frame, evenly around the map */}
            <div className="pointer-events-none absolute -inset-3 rounded-3xl border border-[color:var(--w-accent,#D4AF37)]/50" />
          </div>

          {/* Venue Information Text */}
          <div className="wedding-venue-content">
            <p className="mb-5 flex items-center gap-2 font-(family-name:--font-montserrat) text-[10px] font-bold uppercase tracking-[0.35em] text-[color:var(--w-accent,#A58A46)]">
              <Navigation size={12} />
              {content.details.venueEyebrow}
            </p>

            <h3 className="font-(family-name:--font-cormorant) text-5xl font-medium leading-tight text-[color:var(--w-text,#222222)] md:text-6xl">
              {content.details.venueTitleLineOne} <br />
              <span className="font-(family-name:--font-great-vibes) text-6xl italic text-[color:var(--w-accent,#B79A50)] md:text-7xl">
                {content.details.venueTitleLineTwo}
              </span>
            </h3>

            <div className="my-8 h-px w-24 bg-gradient-to-r from-[color:var(--w-accent,#D4AF37)] to-transparent" />

            <div className="flex items-start gap-5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[color:var(--w-accent,#D4AF37)]/30 bg-white/50 backdrop-blur-sm">
                <MapPin size={24} strokeWidth={1.4} className="text-[color:var(--w-accent,#B79A50)]" />
              </div>

              <div>
                <h4 className="font-(family-name:--font-cormorant) text-2xl font-semibold text-[color:var(--w-text,#222222)]">
                  {wedding?.venueName || content.details.venueFallback}
                </h4>
                <p className="mt-2 font-(family-name:--font-montserrat) text-xs leading-7 text-[color:var(--w-muted,#777777)] md:text-sm">
                  {wedding?.venueAddress || content.details.venueAddressFallback}
                </p>
              </div>
            </div>

            {/* Directions Button */}
            {directionsUrl && <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative mt-10 inline-flex items-center gap-3 overflow-hidden rounded-full bg-gradient-to-r from-[color:var(--w-accent,#B89546)] via-[color:var(--w-accent,#C9A85F)] to-[color:var(--w-accent,#B89546)] px-8 py-4 font-(family-name:--font-montserrat) text-[10px] font-semibold uppercase tracking-[0.2em] text-white shadow-[0_10px_30px_-10px_color-mix(in_srgb,var(--w-accent,#B89546)_80%,transparent)] transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_15px_40px_-10px_color-mix(in_srgb,var(--w-accent,#B89546)_100%,transparent)]"
            >
              <span className="relative z-10">{content.details.directionsLabel}</span>
              <ArrowUpRight
                size={16}
                className="relative z-10 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1"
              />
              {/* Shine Sweep */}
              <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full" />
            </a>}
          </div>
        </div>

        {/* ================= BOTTOM NOTE ================= */}
        <div className="mt-28 border-t border-[color:var(--w-accent,#D4AF37)]/20 pt-16 text-center">
          <Heart size={20} strokeWidth={1.2} className="mx-auto mb-6 fill-[color:var(--w-accent,#D4AF37)] text-[color:var(--w-accent,#D4AF37)]" />
          <p className="font-(family-name:--font-cormorant) text-3xl italic text-[color:var(--w-muted,#555555)] md:text-4xl">
            {content.details.bottomQuote}
          </p>
          <p className="mt-5 font-(family-name:--font-montserrat) text-[9px] font-bold uppercase tracking-[0.4em] text-[color:var(--w-accent,#A58A46)]">
            {content.details.bottomNote}
          </p>
        </div>

      </div>
    </section>
  );
}
