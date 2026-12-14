"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Home,
  Heart,
  CalendarDays,
  Timer,
  MapPin,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useWedding, useWeddingAnimationsEnabled, useWeddingContent } from "@/components/wedding/WeddingProvider";
import { monogram } from "@/lib/wedding/events";
import { isShown } from "@/lib/wedding/visibility";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const navLinkConfigs = [
  { key: "home", href: "#home", icon: Home },
  { key: "story", href: "#story", icon: Heart },
  { key: "wedding", href: "#wedding", icon: CalendarDays },
  { key: "countdown", href: "#countdown", icon: Timer },
  { key: "location", href: "#location", icon: MapPin },
] as const;

export default function Navbar() {
  const wedding = useWedding();
  const content = useWeddingContent();
  const animationsEnabled = useWeddingAnimationsEnabled();
  const navLinks = useMemo(
    () => navLinkConfigs.filter((link) => isShown(content.design, link.key === "wedding" || link.key === "location" ? "details" : link.key)).map((link) => ({
      name: content.navigation[link.key],
      href: link.href,
      icon: link.icon,
    })),
    [content.design, content.navigation],
  );
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState("home");

  const navRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  // The bottom bar sits outside the header, so it is animated by reference, never by a class lookup.
  const bottomNavRef = useRef<HTMLElement>(null);

  /* ----------------------------------------------------------------
     ENTRANCE ANIMATION (Top Bar + Bottom Nav)
  ----------------------------------------------------------------- */
  useGSAP(
    () => {
      if (!animationsEnabled) return;
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      tl.fromTo(
        ".nav-shell",
        { y: -50, opacity: 0 },
        { y: 0, opacity: 1, duration: 1 }
      )
        .fromTo(
          ".nav-logo",
          { y: -10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6 },
          "-=0.75"
        )
        .fromTo(
          ".nav-link",
          { y: -10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.45, stagger: 0.06 },
          "-=0.5"
        )
        .fromTo(
          ".nav-cta",
          { scale: 0.9, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.5 },
          "-=0.35"
        );
      // Bottom Nav Slide Up, only when the bar is on the page.
      if (bottomNavRef.current) {
        tl.fromTo(
          bottomNavRef.current,
          { y: 100, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.8, ease: "back.out(1.2)" },
          "-=0.6"
        );
      }
    },
    { scope: navRef, dependencies: [animationsEnabled], revertOnUpdate: true }
  );

  /* ----------------------------------------------------------------
     SCROLL STATE + READING PROGRESS
  ----------------------------------------------------------------- */
  useGSAP(
    () => {
      if (!animationsEnabled) return;
      const trigger = ScrollTrigger.create({
        trigger: document.documentElement,
        start: "top -20",
        onEnter: () => setIsScrolled(true),
        onLeaveBack: () => setIsScrolled(false),
      });

      if (progressRef.current) {
        const progress = gsap.to(progressRef.current, {
          scaleX: 1,
          ease: "none",
          scrollTrigger: {
            trigger: document.documentElement,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.4,
          },
        });

        return () => {
          trigger.kill();
          progress.scrollTrigger?.kill();
          progress.kill();
        };
      }

      return () => {
        trigger.kill();
      };
    },
    { scope: navRef, dependencies: [animationsEnabled], revertOnUpdate: true }
  );

  /* ----------------------------------------------------------------
     ACTIVE SECTION TRACKING
  ----------------------------------------------------------------- */
  useEffect(() => {
    const sections = navLinks
      .map((link) => document.querySelector(link.href))
      .filter(Boolean) as Element[];

    if (!sections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [navLinks]);

  return (
    <>
      <header
        ref={navRef}
        className="fixed inset-x-0 top-0 z-50 px-4 pt-4 sm:px-6 lg:px-8"
      >
        {/* Reading progress bar */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px]">
          <span
            ref={progressRef}
            className="block h-full w-full origin-left scale-x-0 bg-gradient-to-r from-[color:var(--w-accent,#D4AF37)] via-[color:var(--w-accent-soft,#E8D9A9)] to-[color:var(--w-accent,#B89546)]"
          />
        </div>

        {/* ================= TOP NAV SHELL ================= */}
        <div
          className={`nav-shell relative mx-auto flex max-w-[1240px] items-center justify-center gap-4 rounded-full border px-3 py-2.5 transition-all duration-500 sm:px-4 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:justify-between ${
            isScrolled
              ? "border-[color:var(--w-accent,#D4AF37)]/30 bg-[color:var(--w-bg,#FAF9F6)]/90 shadow-[0_16px_50px_-18px_rgba(0,0,0,0.28)] backdrop-blur-xl"
              : "border-[color:var(--w-accent,#D4AF37)]/20 bg-[color:var(--w-bg,#FAF9F6)]/60 shadow-[0_8px_30px_-16px_rgba(0,0,0,0.16)] backdrop-blur-md"
          }`}
        >
          {/* ---------------- LOGO (A&B Hidden on Mobile) ---------------- */}
          <Link
            href="#home"
            className="nav-logo group flex items-center gap-3 pl-1 lg:justify-self-start"
          >
            {/* A&B Circle - Hidden on Mobile */}
            <span className="relative hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[color:var(--w-accent,#D4AF37)]/40 bg-gradient-to-br from-[color:var(--w-accent,#D4AF37)]/20 via-transparent to-[color:var(--w-accent,#D4AF37)]/10 transition-all duration-500 group-hover:border-[color:var(--w-accent,#B89546)] group-hover:from-[color:var(--w-accent,#D4AF37)]/30 lg:flex">
              <span className="font-(family-name:--font-cormorant) text-[15px] font-semibold leading-none tracking-wide text-[color:var(--w-accent,#B89546)]">
                {monogram(wedding).map((letter, index) => (
                  <span key={`${letter}-${index}`}>
                    {index > 0 && <span className="mx-0.5 font-(family-name:--font-great-vibes) text-[12px] font-normal text-[#A8A8A8]">&</span>}
                    {letter}
                  </span>
                ))}
              </span>
            </span>

            {/* Together Forever Text (Centered on Mobile, Left on Desktop) */}
            <span className="flex flex-col items-center leading-none lg:items-start">
              <span className="font-(family-name:--font-montserrat) text-[8px] font-semibold uppercase tracking-[0.32em] text-[color:var(--w-muted,#8A8A8A)]">
                {content.navigation.brandKicker}
              </span>
              <span className="mt-1.5 font-(family-name:--font-great-vibes) text-[20px] leading-none text-[color:var(--w-accent,#B89546)] lg:text-[18px]">
                {content.navigation.brandScript}
              </span>
            </span>
          </Link>

          {/* ---------------- DESKTOP NAV ---------------- */}
          <nav
            aria-label="Primary"
            className="hidden items-center gap-1 rounded-full border border-[color:var(--w-accent,#D4AF37)]/15 bg-white/50 p-1 lg:flex lg:justify-self-center"
          >
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = activeSection === link.href.replace("#", "");

              return (
                <Link
                  key={link.name}
                  href={link.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`nav-link group relative flex items-center gap-2 rounded-full px-4 py-2.5 transition-all duration-300 ${
                    isActive
                      ? "bg-[color:var(--w-accent,#B89546)]/12 text-[color:var(--w-accent,#987A3F)]"
                      : "text-[color:var(--w-text,#4A4A4A)] hover:bg-[color:var(--w-accent,#D4AF37)]/10 hover:text-[color:var(--w-accent,#B89546)]"
                  }`}
                >
                  <Icon
                    size={14}
                    strokeWidth={1.6}
                    className={`transition-transform duration-300 group-hover:-translate-y-0.5 ${
                      isActive ? "text-[color:var(--w-accent,#B89546)]" : "text-[color:var(--w-accent,#C6A45C)]"
                    }`}
                  />
                  <span className="font-(family-name:--font-montserrat) text-[10px] font-medium uppercase tracking-[0.14em]">
                    {link.name}
                  </span>

                  <span
                    className={`absolute bottom-1 left-1/2 h-[2px] -translate-x-1/2 rounded-full bg-[color:var(--w-accent,#B89546)] transition-all duration-400 ${
                      isActive ? "w-4 opacity-100" : "w-0 opacity-0"
                    }`}
                  />
                </Link>
              );
            })}
          </nav>

          {/* ---------------- TOP CTA (Hidden on Mobile) ---------------- */}
          <Link
            href="#invitation"
            className="nav-cta group relative hidden items-center gap-2.5 overflow-hidden rounded-full bg-gradient-to-r from-[color:var(--w-accent,#B89546)] via-[color:var(--w-accent,#C9A85F)] to-[color:var(--w-accent,#B89546)] px-5 py-3 text-white shadow-[0_10px_26px_-12px_color-mix(in_srgb,var(--w-accent,#B89546)_95%,transparent)] transition-all duration-500 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_-10px_color-mix(in_srgb,var(--w-accent,#B89546)_95%,transparent)] lg:flex lg:justify-self-end"
          >
            <Sparkles
              size={14}
              className="transition-transform duration-500 group-hover:rotate-12"
            />
            <span className="font-(family-name:--font-montserrat) text-[9px] font-semibold uppercase tracking-[0.2em]">
              {content.navigation.invitation}
            </span>
            <ArrowUpRight
              size={13}
              className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
            <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full" />
          </Link>
        </div>
      </header>

      {/* ================= APP-LIKE BOTTOM NAVIGATION (Mobile Only) ================= */}
      <nav
        aria-label="Mobile Navigation"
        ref={bottomNavRef}
        className="mobile-bottom-nav fixed bottom-0 left-0 right-0 z-50 border-t border-[color:var(--w-accent,#D4AF37)]/20 bg-[color:var(--w-bg,#FAF9F6)]/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_40px_-10px_rgba(0,0,0,0.08)] backdrop-blur-xl lg:hidden"
      >
        <div className="flex h-[70px] items-center justify-around px-2">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = activeSection === link.href.replace("#", "");

            return (
              <Link
                key={link.name}
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={`group relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-2xl px-0 py-2 transition-all duration-300 ${
                  isActive ? "text-[color:var(--w-accent,#B89546)]" : "text-[color:var(--w-muted,#8A8A8A)] hover:text-[color:var(--w-accent,#B89546)]"
                }`}
              >
                {/* Active Background Highlight */}
                <span
                  className={`absolute inset-0 rounded-2xl bg-[color:var(--w-accent,#B89546)]/10 transition-all duration-300 ${
                    isActive ? "scale-100 opacity-100" : "scale-75 opacity-0"
                  }`}
                />

                <Icon
                  size={20}
                  strokeWidth={isActive ? 2 : 1.5}
                  className={`relative z-10 transition-transform duration-300 ${
                    isActive ? "-translate-y-0.5 scale-110" : "group-hover:-translate-y-0.5"
                  }`}
                />

                <span
                  className={`relative z-10 font-(family-name:--font-montserrat) max-w-full truncate text-[8px] font-semibold uppercase tracking-normal transition-all sm:text-[9px] sm:tracking-widest duration-300 ${
                    isActive ? "opacity-100" : "opacity-70"
                  }`}
                >
                  {link.name}
                </span>

                {/* Active Indicator Dot */}
                <span
                  className={`absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[color:var(--w-accent,#B89546)] transition-all duration-300 ${
                    isActive ? "opacity-100" : "opacity-0"
                  }`}
                />
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
