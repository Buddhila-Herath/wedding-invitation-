"use client";

import { dateLocale } from "@/lib/i18n/messages";
import { useRef } from "react";
import DownloadCard from "@/components/invitation/DownloadCard";
import { Heart, Sparkles } from "lucide-react";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useWedding, useWeddingContent } from "@/components/wedding/WeddingProvider";
import type { WeddingInfo } from "@/lib/types";
import { isTranslated } from "@/lib/i18n/messages";
import { defaultInviteMessage, displayNames, fillWording, forDisplay, isWedding, monogram } from "@/lib/wedding/events";

gsap.registerPlugin(ScrollTrigger);

interface InvitationProps {
  greeting?: string;
  /** The guest's name only ("Sandun & Samantha"), for {guestName} in the wording. Never the greeting. */
  guestName?: string;
  wedding?: WeddingInfo;
  personalized?: boolean;
}

export default function Invitation({
  greeting,
  guestName,
  wedding: invitationWedding,
  personalized = false,
}: InvitationProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const homepageWedding = useWedding();
  const homepageContent = useWeddingContent();
  const shown = invitationWedding ?? homepageWedding;
  const wedding = shown ? forDisplay(shown) : null;
  const content = wedding?.content ?? homepageContent;
  const weddingSite = isWedding(wedding);
  const names = displayNames(wedding, [content.couple.groomRole, content.couple.brideRole]);
  const letters = monogram(wedding);
  // Organizer's sentence ("Dear {guestName}, you are invited to …"). Weddings without one keep the classic wording.
  // An English wedding keeps the classic cover wording; Sinhala and Tamil weddings start from a translated sentence.
  const wording = content.invitation.inviteMessage?.trim() || (weddingSite && !isTranslated(wedding?.language) ? "" : defaultInviteMessage(wedding, wedding?.language));
  const personalLine = personalized && wording && guestName
    ? fillWording(wording, {
      guestName,
      groomName: wedding?.groomName ?? "",
      brideName: wedding?.brideName ?? "",
      hostName: wedding?.hostName ?? "",
      eventTitle: wedding?.eventTitle ?? "",
      organizationName: wedding?.hostName ?? "",
    })
    : "";
  const animationsEnabled = content.design.template !== "garden";
  const weddingDate = wedding?.weddingDate ? new Date(`${wedding.weddingDate}T00:00:00`) : null;

  useGSAP(
    () => {
      if (!animationsEnabled) return;
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 70%",
        },
      });

      // Card Reveal
      timeline.fromTo(
        ".invitation-card",
        { opacity: 0, y: 80, scale: 0.95, rotateX: 10, transformPerspective: 1000 },
        { opacity: 1, y: 0, scale: 1, rotateX: 0, duration: 1.4, ease: "power4.out" }
      )
      // Floral SVGs Draw/Fade In
      .fromTo(
        ".floral-svg",
        { opacity: 0, scale: 0.9 },
        { opacity: 1, scale: 1, duration: 1.2, stagger: 0.2, ease: "power3.out" },
        "-=1"
      )
      // Text Stagger Reveal
      .fromTo(
        ".invitation-text",
        { opacity: 0, y: 15 },
        { opacity: 1, y: 0, duration: 0.8, stagger: 0.1, ease: "power3.out" },
        "-=0.8"
      )
      // Monogram Reveal
      .fromTo(
        ".monogram",
        { opacity: 0, scale: 0.5 },
        { opacity: 1, scale: 1, duration: 0.8, ease: "back.out(1.5)" },
        "-=0.6"
      );

      gsap.to(".invitation-floating-heart", {
        y: -8,
        duration: 2,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
    },
    { scope: sectionRef, dependencies: [animationsEnabled], revertOnUpdate: true }
  );

  return (
    <section
      ref={sectionRef}
      id="invitation"
      className="relative isolate overflow-hidden [contain:paint] bg-[color:var(--w-bg,#FDFBF7)] px-4 py-24 md:px-10 md:py-32"
    >
      {/* ================= LUXURY PATTERN BACKGROUND ================= */}
      <div
        className="pointer-events-none absolute inset-0 z-0 opacity-[0.06]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='120' height='120' viewBox='0 0 120 120' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='%238C7355' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M60 10 C70 30 90 40 60 60 C30 40 50 30 60 10 Z'/%3E%3Cpath d='M60 110 C50 90 30 80 60 60 C90 80 70 90 60 110 Z'/%3E%3Cpath d='M10 60 C30 50 40 30 60 60 C40 90 30 70 10 60 Z'/%3E%3Cpath d='M110 60 C90 70 80 90 60 60 C80 30 90 50 110 60 Z'/%3E%3Ccircle cx='60' cy='60' r='4' fill='%238C7355'/%3E%3Ccircle cx='0' cy='0' r='4' fill='%238C7355'/%3E%3Ccircle cx='120' cy='0' r='4' fill='%238C7355'/%3E%3Ccircle cx='0' cy='120' r='4' fill='%238C7355'/%3E%3Ccircle cx='120' cy='120' r='4' fill='%238C7355'/%3E%3C/g%3E%3C/svg%3E")`,
          backgroundSize: "200px 200px"
        }}
      />

      {/* Background Glows */}
      <div className="pointer-events-none absolute -left-32 top-20 h-80 w-80 rounded-full bg-[color:var(--w-accent,#D4AF37)]/10 blur-[110px]" />
      <div className="pointer-events-none absolute -right-32 bottom-10 h-80 w-80 rounded-full bg-[color:var(--w-accent,#D4AF37)]/10 blur-[110px]" />

      {/* Section Intro */}
      <div className="relative z-10 mx-auto mb-16 max-w-3xl text-center">
        <div className="mb-6 flex items-center justify-center gap-3">
          <span className="h-px w-10 bg-gradient-to-r from-transparent to-[color:var(--w-accent,#8C7355)]" />
          <Sparkles size={16} className="text-[color:var(--w-accent,#8C7355)]" strokeWidth={1.4} />
          <span className="font-(family-name:--font-montserrat) text-[10px] font-semibold uppercase tracking-[0.4em] text-[color:var(--w-accent,#8C7355)]">
            {content.invitation.eyebrow}
          </span>
          <Sparkles size={16} className="text-[color:var(--w-accent,#8C7355)]" strokeWidth={1.4} />
          <span className="h-px w-10 bg-gradient-to-l from-transparent to-[color:var(--w-accent,#8C7355)]" />
        </div>

        <h2 className="font-(family-name:--font-cormorant) text-5xl font-medium text-[color:var(--w-text,#222222)] md:text-7xl">
          {content.invitation.title}
        </h2>

        <p className="mx-auto mt-5 max-w-lg font-(family-name:--font-montserrat) text-xs leading-7 text-[color:var(--w-muted,#666666)] md:text-sm">
          {content.invitation.description}
        </p>
      </div>

      {/* ================= INVITATION CARD ================= */}
      <div className="invitation-card relative mx-auto max-w-[650px] shadow-[0_30px_80px_-20px_rgba(90,70,30,0.25)]">

        {personalized && (
          <DownloadCard
            card={{
              top: personalLine ? "" : greeting || content.invitation.familyLine,
              names,
              joiner: content.invitation.joiner,
              invite: personalLine || content.invitation.inviteLine,
              date: weddingDate?.toLocaleDateString(dateLocale(wedding?.language), { weekday: "long", day: "numeric", month: "long", year: "numeric" }) ?? content.invitation.dateFallback,
              time: wedding?.weddingTime || content.invitation.timeFallback,
              venue: wedding?.venueName || content.invitation.venueFallback,
              address: wedding?.venueAddress || content.invitation.venueAddressFallback,
              closing: content.invitation.receptionLine,
            }}
            className="absolute right-3 top-3 z-40 bg-[color:var(--w-bg,#FAF9F6)] text-[color:var(--w-text,#4A4036)]"
            language={wedding?.language}
          />
        )}

        {/* Paper Texture Background */}
        <div
          className="absolute inset-0 z-0 bg-[color:var(--w-bg-alt,#F6F2EB)]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.05'/%3E%3C/svg%3E")`
          }}
        />

        {/* Deckled Edge Effect (Simulated with borders) */}
        <div className="absolute inset-0 border border-[color:var(--w-accent,#D4AF37)]/20 m-1 pointer-events-none z-10" />

        <div className="relative z-20 px-6 py-16 sm:px-12 sm:py-20 md:px-16 md:py-24">

          {/* Ornate Inner Frame (SVG) */}
          <svg className="pointer-events-none absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)] text-[color:var(--w-accent,#D4AF37)]/40" viewBox="0 0 100 140" preserveAspectRatio="none">
            <path
              d="M5,15 L15,5 L85,5 L95,15 L95,125 L85,135 L15,135 L5,125 Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.5"
            />
            {/* Decorative inner line */}
            <path
              d="M8,18 L18,8 L82,8 L92,18 L92,122 L82,132 L18,132 L8,122 Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.2"
            />
          </svg>

          {/* ================= FLORAL DECORATIONS ================= */}
          {/* Top Left Flower (Peony) */}
          <div className="floral-svg pointer-events-none absolute -left-4 -top-6 w-32 text-[color:var(--w-accent,#8C7355)] opacity-70 sm:w-48 md:-left-8 md:-top-8">
            <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M100 120 C80 140 40 150 20 120 C0 90 30 60 60 50 C90 40 120 60 130 80 C140 100 120 110 100 120 Z" stroke="currentColor" strokeWidth="1" />
              <path d="M60 50 C50 20 80 10 100 20 C120 10 150 20 140 50 C130 80 100 100 100 120 C100 100 70 80 60 50 Z" stroke="currentColor" strokeWidth="1" />
              <path d="M20 120 C10 140 30 160 50 150 C70 160 90 150 100 120 C90 140 50 150 20 120 Z" stroke="currentColor" strokeWidth="1" />
              <path d="M130 80 C150 90 170 130 140 150 C120 170 100 160 100 120 C110 140 120 110 130 80 Z" stroke="currentColor" strokeWidth="1" />
              <path d="M100 120 C80 130 60 170 80 190 C100 200 120 190 130 160 C120 150 110 130 100 120 Z" stroke="currentColor" strokeWidth="1" />
              <path d="M80 190 C60 200 40 180 50 160" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
              <path d="M130 160 C150 170 170 150 160 130" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
            </svg>
          </div>

          {/* Bottom Right Flower (Hibiscus) */}
          <div className="floral-svg pointer-events-none absolute -bottom-8 -right-4 w-32 text-[color:var(--w-accent,#8C7355)] opacity-70 sm:w-48 md:-bottom-10 md:-right-8">
            <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M100 20 C120 0 160 20 150 50 C140 80 110 100 100 120 C90 100 60 80 50 50 C40 20 80 0 100 20 Z" stroke="currentColor" strokeWidth="1" />
              <path d="M100 120 C80 140 40 150 20 120 C0 90 30 60 60 50 C90 40 120 60 130 80 C140 100 120 110 100 120 Z" stroke="currentColor" strokeWidth="1" />
              <path d="M100 120 C120 140 160 150 180 120 C200 90 170 60 140 50 C110 40 80 60 70 80 C60 100 80 110 100 120 Z" stroke="currentColor" strokeWidth="1" />
              <path d="M100 120 C80 140 60 180 80 200 C100 210 120 200 130 170 C120 150 110 130 100 120 Z" stroke="currentColor" strokeWidth="1" />
              <path d="M140 50 C160 30 190 50 180 80" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
              <path d="M60 50 C40 30 10 50 20 80" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
            </svg>
          </div>

          {/* ================= CARD CONTENT ================= */}
          <div className="relative z-30 flex flex-col items-center text-center">

            {/* Monogram */}
            <div className="monogram mb-8 flex flex-col items-center text-[color:var(--w-text,#5C4A3D)]">
              {/* Ornate Top Flourish */}
              <svg width="40" height="20" viewBox="0 0 40 20" fill="none" className="mb-1 text-[color:var(--w-accent,#B79A50)]">
                <path d="M20 20 C15 15 5 10 0 15 C5 5 15 5 20 10 C25 5 35 5 40 15 C35 10 25 15 20 20 Z" fill="currentColor" />
                <circle cx="20" cy="5" r="2" fill="currentColor" />
              </svg>

              <div className="flex items-center gap-3">
                {letters.map((letter, index) => (
                  <span className="contents" key={`${letter}-${index}`}>
                    {index > 0 && <span className="h-8 w-px bg-[color:var(--w-accent,#B79A50)]"></span>}
                    <span className="font-(family-name:--font-cormorant) text-4xl font-medium tracking-widest">{letter}</span>
                  </span>
                ))}
              </div>

              {/* Ornate Bottom Flourish */}
              <svg width="40" height="20" viewBox="0 0 40 20" fill="none" className="mt-1 rotate-180 text-[color:var(--w-accent,#B79A50)]">
                <path d="M20 20 C15 15 5 10 0 15 C5 5 15 5 20 10 C25 5 35 5 40 15 C35 10 25 15 20 20 Z" fill="currentColor" />
                <circle cx="20" cy="5" r="2" fill="currentColor" />
              </svg>
            </div>

            {personalLine ? (
              <p className="invitation-text mb-5 max-w-md font-(family-name:--font-cormorant) text-2xl italic leading-snug text-[color:var(--w-text,#4A4036)] md:text-3xl" data-testid="invite-message">
                {personalLine}
              </p>
            ) : personalized && greeting && (
              <p className="invitation-text mb-5 font-(family-name:--font-cormorant) text-2xl italic text-[color:var(--w-text,#4A4036)] md:text-3xl">
                {greeting}
              </p>
            )}

            {/* Together with families */}
            {!personalLine && content.invitation.familyLine && (
              <p className="invitation-text font-(family-name:--font-montserrat) text-[9px] font-semibold uppercase tracking-[0.4em] text-[color:var(--w-accent,#8A7A56)]">
                {content.invitation.familyLine}
              </p>
            )}

            {/* Couple names, or the event title */}
            <div className="invitation-text mt-6 flex flex-col items-center text-[color:var(--w-text,#4A4036)]">
              {names.length === 2 ? (
                <>
                  <h3 className={`max-w-full text-center [overflow-wrap:anywhere] font-(family-name:--font-cormorant) uppercase tracking-[0.15em] ${nameSize(names[0])}`}>
                    {names[0]}
                  </h3>

                  <div className="my-2 flex items-center gap-4">
                    <span className="h-px w-8 bg-[color:var(--w-accent,#D4AF37)]/50" />
                    <span className="font-(family-name:--font-great-vibes) text-3xl text-[color:var(--w-accent,#B79A50)]">
                      {content.invitation.joiner}
                    </span>
                    <span className="h-px w-8 bg-[color:var(--w-accent,#D4AF37)]/50" />
                  </div>

                  <h3 className={`max-w-full text-center [overflow-wrap:anywhere] font-(family-name:--font-cormorant) uppercase tracking-[0.15em] ${nameSize(names[1])}`}>
                    {names[1]}
                  </h3>
                </>
              ) : (
                <h3 className={`max-w-full text-center [overflow-wrap:anywhere] font-(family-name:--font-cormorant) tracking-[0.08em] ${nameSize(names[0])}`}>
                  {names[0]}
                </h3>
              )}
            </div>

            {/* Invite Text */}
            {!personalLine && content.invitation.inviteLine && (
              <p className="invitation-text mt-6 font-(family-name:--font-montserrat) text-[9px] font-semibold uppercase tracking-[0.4em] text-[color:var(--w-accent,#8A7A56)]">
                {content.invitation.inviteLine}
              </p>
            )}

            {/* Date Block */}
            <div className="invitation-text mt-8 flex w-full max-w-sm flex-col items-center">
              <p className="font-(family-name:--font-montserrat) text-[10px] font-semibold uppercase tracking-[0.3em] text-[color:var(--w-accent,#8A7A56)]">
                {weddingDate?.toLocaleDateString(dateLocale(wedding?.language), { month: "long" }) ?? content.invitation.dateFallback}
              </p>

              <div className="my-3 flex w-full items-center justify-center gap-6 sm:gap-10">
                {/* Left Side */}
                <div className="flex flex-1 flex-col items-end">
                  <span className="font-(family-name:--font-montserrat) text-[8px] font-semibold uppercase tracking-[0.2em] text-[color:var(--w-accent,#8A7A56)]">
                    {weddingDate?.toLocaleDateString(dateLocale(wedding?.language), { weekday: "long" }) ?? ""}
                  </span>
                </div>

                {/* Center Date */}
                <div className="border-x border-[color:var(--w-accent,#D4AF37)]/50 px-6 py-1">
                  <p className="font-(family-name:--font-cormorant) text-5xl font-medium leading-none text-[color:var(--w-text,#2A2A2A)] sm:text-6xl">
                    {weddingDate?.toLocaleDateString(dateLocale(wedding?.language), { day: "numeric" }) ?? "—"}
                  </p>
                </div>

                {/* Right Side */}
                <div className="flex flex-1 flex-col items-start">
                  <span className="font-(family-name:--font-montserrat) text-[8px] font-semibold uppercase tracking-[0.2em] text-[color:var(--w-accent,#8A7A56)]">
                    {weddingDate?.toLocaleDateString(dateLocale(wedding?.language), { year: "numeric" }) ?? ""}
                  </span>
                </div>
              </div>

              <p className="mt-3 font-(family-name:--font-montserrat) text-[9px] font-semibold uppercase tracking-[0.3em] text-[color:var(--w-accent,#8A7A56)]">
                {wedding?.weddingTime || content.invitation.timeFallback}
              </p>
            </div>

            {/* Venue */}
            <div className="invitation-text mt-8 flex flex-col items-center">
              <p className="font-(family-name:--font-cormorant) text-2xl font-semibold uppercase tracking-widest text-[color:var(--w-text,#4A4036)] md:text-3xl">
                {wedding?.venueName || content.invitation.venueFallback}
              </p>
              <p className="mt-2 font-(family-name:--font-montserrat) text-[9px] font-medium uppercase tracking-[0.3em] text-[color:var(--w-accent,#8A7A56)]">
                {wedding?.venueAddress || content.invitation.venueAddressFallback}
              </p>
            </div>

            {/* Bottom Script */}
            <div className="invitation-text mt-10 flex flex-col items-center">
              <p className="font-(family-name:--font-great-vibes) text-3xl text-[color:var(--w-accent,#8C7355)] md:text-4xl">
                {content.invitation.receptionLine}
              </p>

              {/* Bottom Ornament */}
              <div className="mt-4 flex items-center justify-center gap-2 text-[color:var(--w-accent,#B79A50)]">
                <span className="h-px w-6 bg-current opacity-50" />
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" className="opacity-80">
                  <path d="M12 2C12 2 14 8 18 12C14 16 12 22 12 22C12 22 10 16 6 12C10 8 12 2 12 2Z" fill="currentColor" />
                </svg>
                <span className="h-px w-6 bg-current opacity-50" />
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Closing Message */}
      <div className="invitation-text relative z-10 mt-16 text-center">
        <Heart size={18} className="invitation-floating-heart mx-auto mb-4 fill-[color:var(--w-accent,#D4AF37)] text-[color:var(--w-accent,#D4AF37)]" strokeWidth={1} />
        <p className="font-(family-name:--font-cormorant) text-2xl italic text-[color:var(--w-muted,#555555)] md:text-3xl">
          {content.invitation.closingMessage}
        </p>
        <p className="mt-4 font-(family-name:--font-montserrat) text-[9px] font-semibold uppercase tracking-[0.4em] text-[color:var(--w-accent,#A58A46)]">
          {wedding?.weddingDate
            ? `${content.invitation.closingDatePrefix} ${weddingDate?.toLocaleDateString(dateLocale(wedding?.language), { month: "long", day: "numeric", year: "numeric" })}`
            : content.invitation.detailsUnavailable}
        </p>
      </div>

    </section>
  );
}

/** Long names (a hyphenated surname, a full Sinhala or Tamil name) start smaller on phones so they wrap instead of running off the screen. */
function nameSize(name: string) {
  return name.length > 14 ? "text-2xl sm:text-4xl md:text-5xl" : "text-4xl sm:text-5xl md:text-6xl";
}
