"use client";

/** Renders a site with one of the page designs (style.layout + style.variant). */
import type { CSSProperties, ReactNode } from "react";
import { annualReport, sacredJournal } from "./magazine";
import { keepsakeGrid, launchBoard } from "./bento";
import { backstagePass, boardingReunion } from "./pass";
import { birthdayStories, festiveStories } from "./stories";
import { gigPoster, holidayPoster } from "./poster";
import { pilgrimPath, yearsTogether } from "./timeline";
import { PhotoViewer, sectionOrder, useInvite, type Design, type GuestMode, type NavItem } from "./shared";
import type { PageLayout, PageVariant } from "@/lib/wedding/style";

const DESIGNS: Record<PageLayout, Record<PageVariant, Design>> = {
  stories: { a: birthdayStories, b: festiveStories },
  bento: { a: keepsakeGrid, b: launchBoard },
  poster: { a: gigPoster, b: holidayPoster },
  pass: { a: backstagePass, b: boardingReunion },
  magazine: { a: annualReport, b: sacredJournal },
  timeline: { a: pilgrimPath, b: yearsTogether },
};

/** The design's colour names, from the site's chosen colours. */
const PALETTE = {
  "--a": "var(--w-accent, #b89546)",
  "--bg": "var(--w-bg, #faf9f6)",
  "--fg": "var(--w-text, #222222)",
  "--mute": "color-mix(in srgb, var(--fg) 72%, transparent)",
  "--line": "color-mix(in srgb, var(--fg) 18%, transparent)",
  "--tint": "color-mix(in srgb, var(--a) 12%, var(--bg))",
} as CSSProperties;

export default function LayoutPage({ guest, beforeFooter }: { guest?: GuestMode; beforeFooter?: ReactNode }) {
  const d = useInvite(guest);
  const { layout, variant } = d.content.design.style ?? {};
  const design = DESIGNS[layout ?? "stories"][variant ?? "a"];
  const order = sectionOrder(d, d.content.design.sections, d.content.design);
  // Menu names come from the owner's wording.
  const { navigation } = d.content;
  const labels: Record<string, string> = {
    home: navigation.home, couple: d.aboutTitle, story: navigation.story, countdown: navigation.countdown, details: navigation.wedding,
    invitation: navigation.invitation, schedule: d.scheduleTitle, gallery: d.galleryTitle, gift: d.gift.title, wishes: d.wishesTitle,
  };
  const items: NavItem[] = order.map((id) => ({ id, label: design.labels?.[id] ?? labels[id] }));

  return (
    <div className={`lo-b relative min-h-screen scroll-smooth bg-(--bg) text-(--fg) ${design.page}`} data-layout={`${layout}-${variant ?? "a"}`} style={PALETTE}>
      <design.Nav d={d} items={items} />
      {order.map((id) => {
        const Section = design.blocks[id];
        return [
          <Section d={d} key={id} />,
          // RSVP, calendar and directions sit right under the invitation on a guest's link.
          id === "invitation" && guest ? <div key="actions">{guest.actions}</div> : null,
        ];
      })}
      {beforeFooter}
      <design.Foot d={d} />
      <PhotoViewer d={d} />
    </div>
  );
}
