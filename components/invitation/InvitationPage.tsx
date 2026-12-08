"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
import type { PublicInvitation, WeddingPageContent } from "@/lib/types";

export default function InvitationPage({ token }: { token: string }) {
  const [invitation, setInvitation] = useState<PublicInvitation | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "invalid" | "error">("loading");
  const [siteContent, setSiteContent] = useState<WeddingPageContent>(DEFAULT_WEDDING_CONTENT);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/wedding", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load wedding site content.");
        const result: { success: boolean; data: { wedding: { content: WeddingPageContent } | null } } = await response.json();
        if (!result.success) throw new Error("Could not load wedding site content.");
        if (result.data.wedding) setSiteContent(result.data.wedding.content);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        console.error("Loading public wedding site content failed:", error);
      });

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
  }, [token]);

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
    return (
      <main
        {...designAttributes(siteContent.design)}
        className="flex min-h-screen items-center justify-center bg-[color:var(--w-bg,#FDFBF7)] px-6 py-16"
      >
        <section className="max-w-xl border border-[color:var(--w-accent,#D4AF37)]/30 bg-[color:var(--w-bg-alt,#F6F2EB)] px-8 py-16 text-center shadow-xl sm:px-16">
          <p className="font-(family-name:--font-montserrat) text-[10px] font-semibold uppercase tracking-[0.4em] text-[color:var(--w-accent,#A58A46)]">
            {siteContent.footer.eyebrow}
          </p>
          <h1 className="mt-5 font-(family-name:--font-cormorant) text-5xl text-[color:var(--w-text,#222222)]">
            {state === "error"
              ? siteContent.site.invitationErrorTitle
              : siteContent.site.invitationUnavailableTitle}
          </h1>
          <p className="mt-5 font-(family-name:--font-montserrat) text-sm leading-7 text-[color:var(--w-muted,#777777)]">
            {state === "error"
              ? siteContent.site.invitationErrorMessage
              : siteContent.site.invitationUnavailableMessage}
          </p>
          <Link href="/" className="mt-8 inline-block font-(family-name:--font-montserrat) text-xs uppercase tracking-[0.2em] text-[color:var(--w-accent,#8C7355)] underline underline-offset-4">
            {siteContent.site.invitationHomeLabel}
          </Link>
        </section>
      </main>
    );
  }

  const heroLayout = invitation.wedding.content.design.style?.heroLayout;

  return (
    <main
      {...designAttributes(invitation.wedding.content.design)}
      className="min-h-screen bg-[color:var(--w-bg,#FAF9F6)]"
    >
      <Effects
        style={invitation.wedding.content.design.style}
        names={[invitation.wedding.groomName, invitation.wedding.brideName]}
        date={invitation.wedding.weddingDate}
        greeting={invitation.guest.greeting}
        music={invitation.wedding.content.music.url}
      />
      {heroLayout && heroLayout !== "classic" && (
        <LoadedWeddingProvider wedding={invitation.wedding}>
          <HeroLayout layout={heroLayout} />
        </LoadedWeddingProvider>
      )}
      <Invitation greeting={invitation.guest.greeting} wedding={invitation.wedding} personalized />
      <GuestActions invitation={invitation} token={token} />
      {invitation.wedding.weddingDate && (
        <div className="px-5 pt-14">
          <MonthCalendar date={new Date(`${invitation.wedding.weddingDate}T00:00:00`)} />
        </div>
      )}
      <Schedule schedule={invitation.wedding.content.schedule} />
      <Gallery title={invitation.wedding.content.gallery.title} photos={invitation.wedding.content.gallery.photos} />
      <Gift gift={invitation.wedding.content.gift} />
      <Wishes wishes={invitation.wedding.content.wishes} weddingId={invitation.wedding.id} token={token} />
    </main>
  );
}
