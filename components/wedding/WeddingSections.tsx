"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Couple from "@/components/wedding/sections/Couple";
import Countdown from "@/components/wedding/sections/Countdown";
import { Gift, Schedule, Wishes } from "@/components/wedding/sections/DayExtras";
import Gallery from "@/components/wedding/sections/Gallery";
import Footer from "@/components/wedding/sections/Footer";
import Hero from "@/components/wedding/sections/Hero";
import Invitation from "@/components/wedding/sections/Invitation";
import Navbar from "@/components/wedding/sections/Navbar";
import OurStory from "@/components/wedding/sections/OurStory";
import WeddingDetails from "@/components/wedding/sections/WeddingDetails";
import LayoutPage from "@/components/wedding/layouts/LayoutPage";
import Effects from "@/components/wedding/effects/Effects";
import Ornament from "@/components/wedding/effects/Ornament";
import { useWedding, useWeddingContent } from "@/components/wedding/WeddingProvider";
import type { WeddingSectionId } from "@/lib/types";
import { isShown } from "@/lib/wedding/visibility";
import { displayNames } from "@/lib/wedding/events";

const sections: Record<WeddingSectionId, React.ComponentType> = {
  hero: Hero,
  couple: Couple,
  story: OurStory,
  countdown: Countdown,
  details: WeddingDetails,
  invitation: Invitation,
};

/** `beforeFooter` lets the home page add its template showcase above the footer. */
export default function WeddingSections({ beforeFooter }: { beforeFooter?: ReactNode } = {}) {
  const content = useWeddingContent();
  const wedding = useWedding();
  if (!content.design.style?.layout) return <ClassicSections beforeFooter={beforeFooter} />;
  return (
    <main className="overflow-x-clip">
      <Effects style={content.design.style} names={wedding ? displayNames(wedding) : undefined} date={wedding?.weddingDate} music={content.music.url} language={wedding?.language} />
      <LayoutPage beforeFooter={beforeFooter} />
    </main>
  );
}

function ClassicSections({ beforeFooter }: { beforeFooter?: ReactNode }) {
  const content = useWeddingContent();
  const wedding = useWedding();
  const pageRef = useRef<HTMLElement>(null);

  // Scroll reveals measure positions once. Measure again when photos, fonts or
  // saved content change the page height, or sections stay invisible on screen.
  useEffect(() => {
    let timeout = 0;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => ScrollTrigger.refresh(), 200);
    });
    if (pageRef.current) observer.observe(pageRef.current);
    return () => {
      window.clearTimeout(timeout);
      observer.disconnect();
    };
  }, []);

  const shown = content.design.sections.filter((section) => isShown(content.design, section));
  // The gallery goes just before the invitation card, or at the end if there is none.
  const galleryAt = shown.includes("invitation") ? "invitation" : null;
  const gallery = isShown(content.design, "gallery") && <Gallery key="gallery" title={content.gallery.title} photos={content.gallery.photos} />;

  const scheduleAfter = shown.includes("details") ? "details" : null;
  const schedule = isShown(content.design, "schedule") && <Schedule key="schedule" schedule={content.schedule} />;

  return (
    <main ref={pageRef} className="relative min-h-screen overflow-x-clip bg-[color:var(--w-bg,#FAF9F6)]">
      <Effects style={content.design.style} names={wedding ? displayNames(wedding) : undefined} date={wedding?.weddingDate} music={content.music.url} language={wedding?.language} />
      <Navbar />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-screen">
        <Ornament kind={content.design.style?.ornament} />
      </div>
      {shown.map((section) => {
        const Component = sections[section];
        return [
          section === galleryAt && gallery,
          <Component key={section} />,
          section === scheduleAfter && schedule,
        ];
      })}
      {!galleryAt && gallery}
      {!scheduleAfter && schedule}
      {isShown(content.design, "gift") && <Gift gift={content.gift} language={wedding?.language} />}
      <Wishes wishes={content.wishes} weddingId={wedding?.id} language={wedding?.language} />
      {beforeFooter}
      <Footer />
    </main>
  );
}
