"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import LayoutPage from "@/components/wedding/layouts/LayoutPage";
import Effects from "@/components/wedding/effects/Effects";
import Gallery from "@/components/wedding/sections/Gallery";
import { Gift, Schedule, Wishes } from "@/components/wedding/sections/DayExtras";
import HeroLayout from "@/components/wedding/sections/HeroLayout";
import MonthCalendar from "@/components/wedding/sections/MonthCalendar";
import { LoadedWeddingProvider } from "@/components/wedding/WeddingProvider";
import GuestActions from "@/components/invitation/GuestActions";
import Invitation from "@/components/wedding/sections/Invitation";
import { DEFAULT_WEDDING_CONTENT } from "@/lib/wedding/default-content";
import { designAttributes } from "@/lib/wedding/style";
import { isShown } from "@/lib/wedding/visibility";
import type { PublicInvitation, WeddingPageContent } from "@/lib/types";
import { displayNames, forDisplay } from "@/lib/wedding/events";
import { normalizeLanguage } from "@/lib/i18n/messages";

export default function InvitationPage({ token, initial = null }: { token: string; initial?: PublicInvitation | null }) {
  const [invitation, setInvitation] = useState<PublicInvitation | null>(initial);
  const [state, setState] = useState<"loading" | "ready" | "invalid" | "error">(initial ? "ready" : "loading");
  const [siteContent, setSiteContent] = useState<WeddingPageContent>(initial?.wedding.content ?? DEFAULT_WEDDING_CONTENT);

  useEffect(() => {
    // Already drawn from the server. This call only records that the link was opened (the server render does not,
    // because link-preview bots fetch pages too), and its answer is ignored so nothing redraws or replays.
    if (initial) {
      void fetch(`/api/invitations/${encodeURIComponent(token)}`, { cache: "no-store" }).catch(() => undefined);
      return;
    }
    const controller = new AbortController();
    fetch(`/api/invitations/${encodeURIComponent(token)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.status === 404) {
          setState("invalid");
          return;
        }
        if (!response.ok) throw new Error("The invitation could not be loaded.");
        const result: { success: boolean; data?: PublicInvitation } = await response.json();
        if (!result.success || !result.data) throw new Error("The invitation response was incomplete.");
        setInvitation(result.data);
        setSiteContent(result.data.wedding.content);
        setState("ready");
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        console.error("Loading invitation page failed:", error);
        setState("error");
      });

    return () => controller.abort();
  }, [token, initial]);

  if (state === "loading") {
    return (
      <main
        {...designAttributes(siteContent.design)}
        className="flex min-h-screen items-center justify-center bg-[color:var(--w-bg,#FDFBF7)] px-6 text-center"
      >
        <p className="font-(family-name:--font-cormorant) text-3xl text-[color:var(--w-accent,#8C7355)]">
          {siteContent.site.invitationLoadingMessage}
        </p>
      </main>
    );
  }

  if (state === "invalid" || state === "error" || !invitation) {
    // A wrong, revoked or failed link tells us nothing about the event, so the wording is neutral
    // (no couple, no wedding): it may belong to a birthday, a conference or a wedding.
    const neutral = {
      eyebrow: "Personal invitation",
      title: state === "error" ? "Invitation unavailable" : "This invitation isn’t available",
      message: state === "error"
        ? "We couldn’t load the invitation right now. Please try again later."
        : "This link may be incorrect or no longer active. Please contact the person who invited you.",
      home: "Go to the home page",
    };
    return (
      <main
        {...designAttributes(siteContent.design)}
        className="flex min-h-screen items-center justify-center bg-[color:var(--w-bg,#FDFBF7)] px-6 py-16"
      >
        <section className="max-w-xl border border-[color:var(--w-accent,#D4AF37)]/30 bg-[color:var(--w-bg-alt,#F6F2EB)] px-8 py-16 text-center shadow-xl sm:px-16">
          <p className="font-(family-name:--font-montserrat) text-[10px] font-semibold uppercase tracking-[0.4em] text-[color:var(--w-accent,#A58A46)]">
            {neutral.eyebrow}
          </p>
          <h1 className="mt-5 font-(family-name:--font-cormorant) text-5xl text-[color:var(--w-text,#222222)]">
            {neutral.title}
          </h1>
          <p className="mt-5 font-(family-name:--font-montserrat) text-sm leading-7 text-[color:var(--w-muted,#666666)]">
            {neutral.message}
          </p>
          <Link href="/" className="mt-8 inline-block font-(family-name:--font-montserrat) text-xs uppercase tracking-[0.2em] text-[color:var(--w-accent,#8C7355)] underline underline-offset-4">
            {neutral.home}
          </Link>
        </section>
      </main>
    );
  }

  const heroLayout = invitation.wedding.content.design.style?.heroLayout;
  // Events show their own date and title wherever a wedding shows its date and names.
  const site = forDisplay(invitation.wedding);

  // A page design draws the whole invitation itself, around the same guest actions.
  if (invitation.wedding.content.design.style?.layout) {
    return (
      <main {...designAttributes(invitation.wedding.content.design)} className="overflow-x-clip" lang={normalizeLanguage(invitation.wedding.language)}>
        <Effects style={invitation.wedding.content.design.style} names={displayNames(site)} date={site.weddingDate} greeting={invitation.guest.greeting} music={invitation.wedding.content.music.url} language={invitation.wedding.language} />
        <LoadedWeddingProvider wedding={invitation.wedding}>
          <LayoutPage guest={{
            token,
            greeting: invitation.guest.greeting,
            guestName: invitation.guest.guestName,
            actions: (
              <>
                <GuestActions invitation={invitation} token={token} />
                {site.weddingDate && <div className="px-5 pt-10"><MonthCalendar date={new Date(`${site.weddingDate}T00:00:00`)} language={invitation.wedding.language} /></div>}
              </>
            ),
          }} />
        </LoadedWeddingProvider>
      </main>
    );
  }

  return (
    <main
      {...designAttributes(invitation.wedding.content.design)}
      className="min-h-screen overflow-x-clip bg-[color:var(--w-bg,#FAF9F6)]"
      lang={normalizeLanguage(invitation.wedding.language)}
    >
      <Effects
        style={invitation.wedding.content.design.style}
        names={displayNames(site)}
        date={site.weddingDate}
        greeting={invitation.guest.greeting}
        music={invitation.wedding.content.music.url}
        language={invitation.wedding.language}
      />
      {heroLayout && heroLayout !== "classic" && (
        <LoadedWeddingProvider wedding={invitation.wedding}>
          <HeroLayout layout={heroLayout} />
        </LoadedWeddingProvider>
      )}
      <Invitation greeting={invitation.guest.greeting} guestName={invitation.guest.guestName} wedding={invitation.wedding} personalized />
      <GuestActions invitation={invitation} token={token} />
      {site.weddingDate && (
        <div className="px-5 pt-14">
          <MonthCalendar date={new Date(`${site.weddingDate}T00:00:00`)} language={invitation.wedding.language} />
        </div>
      )}
      {isShown(invitation.wedding.content.design, "schedule") && <Schedule schedule={invitation.wedding.content.schedule} />}
      {isShown(invitation.wedding.content.design, "gallery") && <Gallery title={invitation.wedding.content.gallery.title} photos={invitation.wedding.content.gallery.photos} />}
      {isShown(invitation.wedding.content.design, "gift") && <Gift gift={invitation.wedding.content.gift} language={invitation.wedding.language} />}
      <Wishes wishes={invitation.wedding.content.wishes} weddingId={invitation.wedding.id} token={token} language={invitation.wedding.language} />
    </main>
  );
}
