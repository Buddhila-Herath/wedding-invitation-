"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Eye, X } from "lucide-react";
import { samplePhotos } from "@/lib/wedding/samples";
import LayoutThumb from "@/components/wedding/layouts/Thumb";
import Ornament from "@/components/wedding/effects/Ornament";
import { OpeningMotif } from "@/components/wedding/effects/Opening";
import { isOpeningId, OPENING_EXPERIENCES } from "@/lib/wedding/openings";
import { request } from "@/lib/api-client";
import CustomEventChoices from "@/components/wedding/CustomEventChoices";
import { COVER_OPTIONS, designAttributes, PARTICLE_OPTIONS, PHOTO_MOTION_OPTIONS } from "@/lib/wedding/style";
import { CATEGORY_LABELS, eventTypeName, GALLERY_CATEGORIES, isEventCategory, isWedding, sampleEvent, type EventCategory } from "@/lib/wedding/events";
import { GALLERY_PAGE } from "@/lib/wedding/gallery";
import type { WeddingTemplateDefinition } from "@/lib/types";

type Tab = "all" | EventCategory;

/** The admin's preview image when there is one, otherwise a drawn sample of the design. */
function Preview({ template }: { template: WeddingTemplateDefinition }) {
  if (template.previewImageUrl) {
    return (
      <span className="relative block aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#EDE8DF]">
        <Image alt={`${template.name} preview`} className="object-cover" fill sizes="(max-width: 768px) 50vw, 25vw" src={template.previewImageUrl} unoptimized={template.previewImageUrl.startsWith("https://")} />
      </span>
    );
  }
  return <Art template={template} />;
}

/** Cards for templates with an opening experience: its drawing, the event kind and a sample title. */
function EventArt({ template }: { template: WeddingTemplateDefinition }) {
  const opening = template.style?.opening;
  const sample = sampleEvent(template);
  return (
    <div {...designAttributes({ template: template.theme, style: template.style })} className="relative flex aspect-[2/3] w-full flex-col items-center justify-center overflow-hidden rounded-xl bg-[color:var(--w-bg,#faf9f6)] px-3 text-center text-[color:var(--w-text,#222222)]">
      <span aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(80%_55%_at_50%_30%,color-mix(in_srgb,var(--w-accent,#b89546)_22%,transparent),transparent)]" />
      <Ornament kind={template.style?.ornament} size="34%" />
      {isOpeningId(opening) && <OpeningMotif className="relative h-[34%] w-[62%]" id={opening} />}
      <p className="relative mt-3 font-(family-name:--font-montserrat) text-[9px] uppercase tracking-[0.3em] text-[color:var(--w-accent,#b89546)]">{eventTypeName(template)}</p>
      <p className="relative mt-2 line-clamp-2 font-(family-name:--font-cormorant) text-xl leading-tight">{sample.eventTitle}</p>
      <p className="relative mt-1 font-(family-name:--font-great-vibes) text-base text-[color:var(--w-accent,#b89546)]">{sample.hostName}</p>
      <p className="relative mt-3 font-(family-name:--font-montserrat) text-[10px] tracking-widest">15 . 06 . 2027</p>
    </div>
  );
}

function Art({ template }: { template: WeddingTemplateDefinition }) {
  const { layout, variant = "a" } = template.style ?? {};
  if (layout) {
    return (
      <div {...designAttributes({ template: template.theme, style: template.style })} className="relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-[color:var(--w-bg,#faf9f6)] text-[color:var(--w-text,#222222)]">
        <LayoutThumb category={template.category} kind={eventTypeName(template)} layout={layout} title={sampleEvent(template).eventTitle} variant={variant} />
      </div>
    );
  }
  if (isOpeningId(template.style?.opening)) return <EventArt template={template} />;
  return (
    <div {...designAttributes({ template: template.theme, style: template.style })} className="relative flex aspect-[2/3] w-full flex-col items-center justify-center overflow-hidden rounded-xl bg-[color:var(--w-bg,#faf9f6)] px-3 text-center text-[color:var(--w-text,#222222)]">
      {template.style?.heroLayout === "cover" && (
        <>
          <Image alt="" className="object-cover opacity-25" fill sizes="(max-width: 768px) 50vw, 25vw" src={samplePhotos(template.category)[2]} />
        </>
      )}
      <Ornament kind={template.style?.ornament} size="42%" />
      <p className="font-(family-name:--font-montserrat) text-[9px] uppercase tracking-[0.3em] text-[color:var(--w-accent,#b89546)]">Save the date</p>
      {template.style?.heroLayout === "photos" && (
        <div className="mt-3 flex w-full justify-center">
          {[[samplePhotos(template.category)[1], "-rotate-6"], [samplePhotos(template.category)[2], "-ml-3 mt-4 rotate-6"]].map(([src, tilt]) => (
            <span className={`relative block aspect-[3/4] w-[42%] border-4 border-white shadow-md ${tilt}`} key={src}><Image alt="" className="object-cover" fill sizes="100px" src={src} /></span>
          ))}
        </div>
      )}
      {template.style?.heroLayout === "envelope" && (
        <div className="relative mt-3 h-28 w-3/4">
          <span className="absolute inset-x-4 top-0 block h-20 border-4 border-white shadow-md"><Image alt="" className="object-cover" fill sizes="120px" src={samplePhotos(template.category)[2]} /></span>
          <span className="absolute inset-x-0 bottom-0 h-16 rounded-b-md bg-[color:var(--w-accent,#b89546)] [clip-path:polygon(0_0,50%_55%,100%_0,100%_100%,0_100%)]" />
          <span className="absolute bottom-3 left-1/2 h-5 w-5 -translate-x-1/2 rounded-full bg-[color:var(--w-accent-soft,#e0cfa0)] shadow" />
        </div>
      )}
      {isWedding(template) ? (
        <>
          <p className="mt-4 font-(family-name:--font-cormorant) text-2xl">Alex</p>
          <p className="font-(family-name:--font-great-vibes) text-xl text-[color:var(--w-accent,#b89546)]">&amp;</p>
          <p className="font-(family-name:--font-cormorant) text-2xl">Jordan</p>
        </>
      ) : (
        <>
          <p className="mt-4 font-(family-name:--font-cormorant) text-2xl">{template.eventType === "birthday" ? "Nadeesha’s" : "You’re Invited"}</p>
          <p className="font-(family-name:--font-great-vibes) text-xl text-[color:var(--w-accent,#b89546)]">{eventTypeName(template)}</p>
        </>
      )}
      <p className="mt-4 font-(family-name:--font-montserrat) text-[10px] tracking-widest">15 . 06 . 2027</p>
    </div>
  );
}

function features(template: WeddingTemplateDefinition) {
  const { style = {}, sections } = template;
  return [
    isWedding(template) ? "Wedding details, couple profiles and your story" : `${eventTypeName(template)} details, host and agenda`,
    "Editable wording, photos and colours",
    "Personal guest names and private links",
    "Map, directions and calendar",
    "RSVP and WhatsApp sharing",
    isOpeningId(style.opening) ? `Opening: ${OPENING_EXPERIENCES[style.opening].label.toLowerCase()} (${OPENING_EXPERIENCES[style.opening].description.replace(/\.$/, "").toLowerCase()})`
      : style.cover && style.cover !== "none" && `Opening screen: ${COVER_OPTIONS[style.cover].toLowerCase()}`,
    style.particles && style.particles !== "none" && `Falling ${PARTICLE_OPTIONS[style.particles].toLowerCase()}`,
    style.photoMotion && style.photoMotion !== "none" && `Photo animation: ${PHOTO_MOTION_OPTIONS[style.photoMotion].toLowerCase()}`,
    sections.includes("countdown") && "Countdown to the day",
  ].filter((item): item is string => Boolean(item));
}

/** Picking a template remembers it through sign-up (see CoupleAuthForm / CoupleDashboard). */
function remember(id: string) {
  try { sessionStorage.setItem("chosenTemplate", id); } catch { /* storage may be blocked */ }
}

/**
 * The template gallery. `variant="section"` is the short version for the home page:
 * the first few templates and a link to all of them.
 */
type Listing = { templates: WeddingTemplateDefinition[]; total: number; page: number };

export default function TemplateGallery({ variant = "page", limit }: { variant?: "page" | "section"; limit?: number } = {}) {
  const [lists, setLists] = useState<Partial<Record<Tab, Listing>>>({});
  // Null until the address has been read, so the wrong tab is never fetched first.
  const [category, setCategoryState] = useState<Tab | null>(variant === "page" ? null : "all");
  const [currency, setCurrency] = useState("LKR");
  const [selected, setSelected] = useState<WeddingTemplateDefinition | null>(null);
  const [error, setError] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const size = limit ?? GALLERY_PAGE;
  /** Pages asked for already, including the one fetched ahead. */
  const pages = useRef(new Map<string, Promise<Listing & { currency: string }>>());

  const fetchPage = useCallback((tab: Tab, page: number) => {
    const key = `${tab}:${page}`;
    let found = pages.current.get(key);
    if (!found) {
      found = request<Listing & { currency: string }>(`/api/templates?category=${tab}&page=${page}&size=${size}`);
      pages.current.set(key, found);
      // A failed request may be tried again.
      found.catch(() => pages.current.delete(key));
    }
    return found;
  }, [size]);

  /** Adds a page to a tab, then quietly fetches the one after it, so "View more" shows at once. */
  const load = useCallback((tab: Tab, page: number) => fetchPage(tab, page)
    .then((data) => {
      setError("");
      setCurrency(data.currency);
      setLists((current) => {
        const before = page === 1 ? [] : current[tab]?.templates ?? [];
        const seen = new Set(before.map((template) => template.id));
        return { ...current, [tab]: { total: data.total, page, templates: [...before, ...data.templates.filter((template) => !seen.has(template.id))] } };
      });
      if (variant === "page" && page * size < data.total) void fetchPage(tab, page + 1).catch(() => undefined);
    })
    .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Unable to load templates.")), [fetchPage, size, variant]);

  const listing = category ? lists[category] : undefined;
  useEffect(() => {
    if (category && !listing) void load(category, 1);
  }, [category, listing, load]);

  useEffect(() => {
    if (selected) dialog.current?.showModal();
  }, [selected]);

  // ?category=celebration&template=golden-birthday: only ids, never anything private.
  useEffect(() => {
    if (variant !== "page") return;
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get("category");
    const open = params.get("template");
    queueMicrotask(() => setCategoryState(isEventCategory(wanted) ? wanted : "all"));
    // The linked template may be on a later page, so it is asked for by itself.
    if (open) request<{ template: WeddingTemplateDefinition }>(`/api/templates/${encodeURIComponent(open)}`)
      .then((data) => { if (data.template.isPublic !== false) setSelected(data.template); })
      .catch(() => undefined);
  }, [variant]);

  function updateUrl(next: { category?: Tab; template?: string | null }) {
    if (variant !== "page") return;
    const params = new URLSearchParams(window.location.search);
    if (next.category !== undefined) {
      if (next.category === "all") params.delete("category");
      else params.set("category", next.category);
    }
    if (next.template !== undefined) {
      if (next.template) params.set("template", next.template);
      else params.delete("template");
    }
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }

  function setCategory(next: Tab) {
    setCategoryState(next);
    setError("");
    updateUrl({ category: next });
  }

  function open(template: WeddingTemplateDefinition) {
    setSelected(template);
    updateUrl({ template: template.id });
  }

  const shown = listing?.templates ?? [];
  const total = listing?.total ?? 0;
  function viewMore() {
    if (!category || !listing) return;
    setLoadingMore(true);
    void load(category, listing.page + 1).finally(() => setLoadingMore(false));
  }
  const section = variant === "section";
  const Frame = section ? "section" : "main";

  return (
    <Frame aria-labelledby={section ? "templates-heading" : undefined} className={section ? "bg-[#F7F4EE] px-4 pb-16 pt-10 text-[#29251F] sm:px-6" : "min-h-screen bg-[#F7F4EE] px-4 py-10 text-[#29251F] sm:px-6"} id={section ? "templates" : undefined}>
      <div className="mx-auto max-w-6xl">
        <header className="text-center">
          {section
            ? <h1 className="font-(family-name:--font-cormorant) text-4xl leading-tight sm:text-5xl" id="templates-heading">Invitations your guests will remember</h1>
            : <h1 className="font-serif text-3xl sm:text-4xl">Invitation templates</h1>}
          <p className="mt-2 text-sm text-[#70695D]">{section ? "Weddings, birthdays, parties and more. Pick a design, preview it, then make it yours." : "Weddings, birthdays, parties and more. Pick a design, preview it, then make it yours. Colours, fonts and animations can all be changed."}</p>
        </header>

        <div className="mt-6 flex flex-wrap justify-center gap-2" role="group" aria-label="Filter by category">
          {(["all", ...GALLERY_CATEGORIES, "other"] as Tab[]).map((item) => (
            <button aria-pressed={category === item} className={`rounded-full border px-4 py-2 text-sm ${category === item ? "border-[#302B22] bg-[#302B22] text-white" : "border-[#E6E0D4] bg-white"}`} key={item} onClick={() => setCategory(item)} type="button">{item === "all" ? "All" : item === "other" ? "Other / Custom Event" : CATEGORY_LABELS[item]}</button>
          ))}
        </div>

        {category === "other" && <CustomEventChoices />}

        {category && listing && total === 0 && category !== "other" && (
          <p className="mt-10 text-center text-sm text-[#6F675B]">{category === "all" ? "No templates yet." : `${CATEGORY_LABELS[category]} templates are coming soon.`}</p>
        )}

        {error && <p className="mt-6 text-center text-sm text-red-700" role="alert">{error}</p>}
        {!listing && !error && <p className="sr-only" role="status">Loading templates...</p>}

        <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {/* Card-shaped placeholders, so nothing jumps when the designs arrive. */}
          {!listing && !error && Array.from({ length: size }, (_, index) => <li aria-hidden="true" className="aspect-[2/3] rounded-xl bg-[#ECE7DC] motion-safe:animate-pulse" key={index} />)}
          {shown.map((template) => (
            <li className="flex flex-col" key={template.id}>
              <button className="group block w-full text-left" onClick={() => open(template)} type="button">
                {/* The drawn preview is decoration: the name, kind and price below say the same in words. */}
                <span aria-hidden="true" className="block overflow-hidden rounded-xl border border-[#E8E1D4] shadow-sm transition group-hover:-translate-y-1 group-hover:shadow-xl">
                  <Preview template={template} />
                </span>
                <span className="mt-2 block text-sm font-medium">{template.name}<span className="sr-only"> details</span></span>
                <span className="block text-xs text-[#6F675B]">{[...new Set([CATEGORY_LABELS[template.category ?? "wedding"], eventTypeName(template), template.styleTag].filter(Boolean))].join(" · ")}</span>
                {template.description && <span className="mt-1 line-clamp-2 block text-xs text-[#70695D]">{template.description}</span>}
                <span className="block text-sm font-semibold">{template.price ? `${currency} ${template.price.toLocaleString()}` : "Free"}</span>
              </button>
              <span className="mt-2 flex flex-wrap gap-1.5">
                <Link className="inline-flex items-center gap-1 rounded-full border border-[#E6E0D4] bg-white px-2.5 py-1 text-xs" href={`/templates/${encodeURIComponent(template.id)}`} target="_blank"><Eye size={12} aria-hidden="true" />View Preview</Link>
                <Link className="rounded-full bg-[#302B22] px-2.5 py-1 text-xs text-white" href={`/couple/dashboard?template=${encodeURIComponent(template.id)}`} onClick={() => remember(template.id)}>Select Template</Link>
              </span>
            </li>
          ))}
        </ul>
        {!section && total > shown.length && (
          <p className="mt-8 text-center">
            <button aria-busy={loadingMore} className="rounded-full border border-[#302B22] px-6 py-2.5 text-sm disabled:opacity-60" disabled={loadingMore} onClick={viewMore} type="button">View more</button>
            <span className="mt-2 block text-xs text-[#6F675B]" role="status">{loadingMore ? "Loading..." : `Showing ${shown.length} of ${total}`}</span>
          </p>
        )}
        {section && category && total > shown.length && (
          <p className="mt-8 text-center"><Link className="rounded-full border border-[#302B22] px-5 py-2.5 text-sm" href={category === "all" ? "/templates" : `/templates?category=${category}`}>See all {total} templates</Link></p>
        )}
      </div>

      {selected && (
        <dialog aria-labelledby="template-title" className="m-auto max-h-[90vh] w-[min(46rem,94vw)] overflow-y-auto rounded-2xl p-5 text-[#29251F] backdrop:bg-black/60" onClose={() => { setSelected(null); updateUrl({ template: null }); }} ref={dialog}>
          <div className="flex justify-end">
            <button aria-label="Close" className="rounded-full border border-[#E6E0D4] p-2" onClick={() => dialog.current?.close()} type="button"><X size={16} /></button>
          </div>
          <div className="grid gap-6 sm:grid-cols-[15rem_1fr]">
            <div className="mx-auto w-full max-w-[15rem]"><Preview template={selected} /></div>
            <div>
              <h2 className="font-serif text-2xl" id="template-title">{selected.name}</h2>
              <p className="text-xs uppercase tracking-[0.2em] text-[#6F675B]">{CATEGORY_LABELS[selected.category ?? "wedding"]} · {eventTypeName(selected)}</p>
              <p className="mt-1 text-lg font-semibold">{selected.price ? `${currency} ${selected.price.toLocaleString()}` : "Free"}</p>
              <p className="mt-2 text-sm text-[#70695D]">{selected.description}</p>
              <ul className="mt-4 space-y-1.5 text-sm">
                {features(selected).map((feature) => <li className="flex gap-2" key={feature}><Check className="mt-0.5 shrink-0 text-emerald-700" size={15} />{feature}</li>)}
              </ul>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link className="rounded-full bg-[#302B22] px-5 py-2.5 text-sm text-white" href={`/couple/dashboard?template=${encodeURIComponent(selected.id)}`} onClick={() => remember(selected.id)}>Select Template</Link>
                <Link className="inline-flex items-center gap-2 rounded-full border border-[#E6E0D4] px-5 py-2.5 text-sm" href={`/templates/${encodeURIComponent(selected.id)}`} target="_blank"><Eye size={15} />Preview</Link>
              </div>
              <p className="mt-3 text-xs text-[#6F675B]">You will be asked to sign in or create a free account. The preview is free; editing unlocks after payment is approved.</p>
            </div>
          </div>
        </dialog>
      )}
    </Frame>
  );
}
