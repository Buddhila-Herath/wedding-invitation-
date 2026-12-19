"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { ApiResult } from "@/lib/api-client";
import { DEFAULT_WEDDING_CONTENT, defaultContentFor } from "@/lib/wedding/default-content";
import { forDisplay, isWedding, sampleEvent } from "@/lib/wedding/events";
import { BUILT_IN_MUSIC } from "@/lib/wedding/music";
import { samplePhotos } from "@/lib/wedding/samples";
import { designAttributes } from "@/lib/wedding/style";
import { normalizeLanguage } from "@/lib/i18n/messages";
import type { WeddingInfo, WeddingPageContent, WeddingTemplateDefinition } from "@/lib/types";

const WeddingContext = createContext<WeddingInfo | null>(null);

export function useWedding() {
  return useContext(WeddingContext);
}

export function useWeddingContent(): WeddingPageContent {
  return useWedding()?.content ?? DEFAULT_WEDDING_CONTENT;
}

export function useWeddingAnimationsEnabled() {
  const { template, style } = useWeddingContent().design;
  return style?.scrollMotion ? style.scrollMotion === "on" : template !== "garden";
}

/** For pages that already have the wedding, such as a private invitation. */
export function LoadedWeddingProvider({ wedding, children }: { wedding: WeddingInfo; children: ReactNode }) {
  return <WeddingContext.Provider value={forDisplay(wedding)}>{children}</WeddingContext.Provider>;
}

function sampleExtras(content: WeddingPageContent, photos: string[]): Partial<WeddingPageContent> {
  const moment = (year: string, title: string, description: string, photo: number) => ({ id: year, year, title, subtitle: "", description, imageUrl: photos[photo], imageAlt: "", side: "left" as const, icon: "sparkles" as const });
  return {
    story: {
      ...content.story,
      events: [moment("2019", "Where it began", "A small gathering that became a tradition.", 0), moment("2023", "Growing together", "More friends, more stories, more reasons to meet.", 1), moment("2027", "This year", "We would love you to be part of it.", 2)],
    },
    gift: { ...content.gift, details: "Sample Bank\nAccount 000 000 0000" },
  };
}

/** Sample details a template preview shows: a couple for weddings, a birthday-style event otherwise. */
function previewSample(template: WeddingTemplateDefinition) {
  if (isWedding(template)) {
    return { groomName: "Alex", brideName: "Jordan", weddingDate: "2027-06-15", weddingTime: "4:00 PM", venueName: "The Garden Pavilion", venueAddress: "Sample venue for preview" };
  }
  return {
    eventType: template.eventType,
    groomName: "",
    brideName: "",
    // Each event type has its own believable sample, never a wedding couple.
    ...sampleEvent(template),
    weddingDate: "",
    weddingTime: "",
    eventDate: "2027-06-15",
    eventTime: "7:00 PM",
    venueName: "The Grand Hall",
    venueAddress: "Sample venue for preview",
  };
}

export default function WeddingProvider({
  children,
  weddingSlug,
  templateSlug,
}: {
  children: ReactNode;
  weddingSlug?: string;
  templateSlug?: string;
}) {
  const [wedding, setWedding] = useState<WeddingInfo | null>(null);
  const [template, setTemplate] = useState<WeddingTemplateDefinition | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const fetchData = async () => {
      try {
        if (templateSlug) {
          const response = await fetch(`/api/templates/${encodeURIComponent(templateSlug)}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          const result = await response.json() as ApiResult<{ template: WeddingTemplateDefinition | null }>;
          if (!response.ok || !result.success || !result.data.template) {
            throw new Error(result.success ? "Template not found." : result.error);
          }
          setTemplate(result.data.template);
        }

        const endpoint = weddingSlug
          ? `/api/wedding/${encodeURIComponent(weddingSlug)}`
          : templateSlug
            ? null
            : "/api/wedding";
        if (endpoint) {
          const response = await fetch(endpoint, { cache: "no-store", signal: controller.signal });
          const result = await response.json() as ApiResult<{ wedding: WeddingInfo | null }>;
          if (!response.ok || !result.success) {
            throw new Error(result.success ? "Could not load wedding information." : result.error);
          }
          setWedding(result.data.wedding);
        }
      } catch (error: unknown) {
        if (error instanceof Error && error.name === "AbortError") return;
        console.error("Loading wedding or template information failed:", error);
      }
    };

    void fetchData();

    return () => controller.abort();
  }, [templateSlug, weddingSlug]);

  const content = template
    ? {
      ...(wedding?.content ?? defaultContentFor(template, template.inviteMessage ?? "")),
      design: { template: template.theme, sections: template.sections, style: template.style },
      // Previews show off the gallery and music with sample media.
      gallery: { title: "Photo Gallery", photos: samplePhotos(template.category) },
      music: { url: BUILT_IN_MUSIC },
      // Page designs also preview a story and a gift box.
      ...(template.style?.layout ? sampleExtras(defaultContentFor(template, template.inviteMessage ?? ""), samplePhotos(template.category)) : {}),
      schedule: isWedding(template)
        ? { title: "The Day's Schedule", items: [{ time: "3:30 PM", label: "Guests arrive" }, { time: "4:00 PM", label: "Ceremony" }, { time: "5:30 PM", label: "Photos and drinks" }, { time: "7:00 PM", label: "Dinner and dancing" }] }
        : { title: "Programme", items: [{ time: "7:00 PM", label: "Guests arrive" }, { time: "7:30 PM", label: "Welcome" }, { time: "8:00 PM", label: "Dinner" }, { time: "9:00 PM", label: "Celebration" }] },
    }
    : wedding?.content ?? DEFAULT_WEDDING_CONTENT;
  const loaded = wedding ?? (template ? {
    ...previewSample(template),
    googleMapsUrl: "",
    dressCode: "",
    weddingDescription: "",
    content,
  } as WeddingInfo : null);
  const value = loaded ? forDisplay(loaded) : null;

  return (
    <WeddingContext.Provider value={value}>
      <div className="contents" {...designAttributes(content.design)} lang={normalizeLanguage(value?.language)}>
        {children}
      </div>
    </WeddingContext.Provider>
  );
}
