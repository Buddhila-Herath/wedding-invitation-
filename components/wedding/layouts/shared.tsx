"use client";

/**
 * What every page design shares: the data, the section order, visibility and behaviour
 * (wishes, gift box, photo viewer, countdown). Looks and composition live in the design files.
 */
import DownloadCard from "@/components/invitation/DownloadCard";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { useWedding, useWeddingContent } from "@/components/wedding/WeddingProvider";
import { useToast } from "@/components/ui/Toast";
import { request } from "@/lib/api-client";
import { defaultInviteMessage, displayNames, fillWording, isWedding } from "@/lib/wedding/events";
import { isShown } from "@/lib/wedding/visibility";
import { dateLocale, isTranslated, messagesFor, type Messages } from "@/lib/i18n/messages";

export const SECTION_KEYS = ["home", "couple", "story", "countdown", "details", "invitation", "schedule", "gallery", "gift", "wishes"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];
export type NavItem = { id: SectionKey; label: string };
type Wish = { id: string; name: string; message: string };

export type GuestMode = { token: string; greeting?: string; guestName?: string; actions: ReactNode };

function useWishes(enabled: boolean, weddingId: string | undefined, token: string | undefined, t: Messages) {
  const [list, setList] = useState<Wish[]>([]);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0);
  const toast = useToast();

  useEffect(() => {
    if (!enabled || !weddingId) return;
    const controller = new AbortController();
    request<{ wishes: Wish[] }>(`/api/wishes?wedding=${encodeURIComponent(weddingId)}`, { signal: controller.signal })
      .then((data) => setList(data.wishes))
      .catch((error: unknown) => {
        if (!(error instanceof Error && error.name === "AbortError")) console.error("Loading wishes failed:", error);
      });
    return () => controller.abort();
  }, [enabled, weddingId, version]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await request(`/api/invitations/${encodeURIComponent(token ?? "")}/wish`, { method: "POST", body: JSON.stringify({ message }) });
      setMessage("");
      toast.success(t.wishSent);
      setVersion((current) => current + 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t.wishFailed);
    } finally {
      setSaving(false);
    }
  }

  return { list, message, setMessage, saving, send, canSend: Boolean(token), visible: enabled && (Boolean(token) || list.length > 0) };
}

export function useInvite(guest?: GuestMode) {
  const wedding = useWedding();
  const content = useWeddingContent();
  const weddingSite = isWedding(wedding);
  const language = wedding?.language;
  const t = messagesFor(language);
  const names = displayNames(wedding, [content.couple.groomRole, content.couple.brideRole]).filter(Boolean);
  const date = wedding?.weddingDate ? new Date(`${wedding.weddingDate}T00:00:00`) : null;
  const format = (options: Intl.DateTimeFormatOptions) => date?.toLocaleDateString(dateLocale(language), options) ?? "";
  const photos = content.gallery.photos.filter(Boolean);
  const couple = content.couple;
  const description = wedding?.eventDescription || wedding?.weddingDescription || couple.description;
  const people = weddingSite
    ? [
      { name: wedding?.groomName || couple.groomRole, role: couple.groomRole, sub: couple.groomSubtitle, bio: couple.groomBio, image: couple.groomImageUrl },
      { name: wedding?.brideName || couple.brideRole, role: couple.brideRole, sub: couple.brideSubtitle, bio: couple.brideBio, image: couple.brideImageUrl },
    ]
    : [{ name: wedding?.hostName || names[0] || "Your host", role: couple.groomRole, sub: couple.groomSubtitle, bio: couple.groomBio, image: couple.groomImageUrl }];
  const wording = content.invitation.inviteMessage?.trim() || (weddingSite && !isTranslated(language) ? "" : defaultInviteMessage(wedding ?? undefined, language));
  const personal = guest && wording && guest.guestName
    ? fillWording(wording, {
      guestName: guest.guestName, groomName: wedding?.groomName ?? "", brideName: wedding?.brideName ?? "",
      hostName: wedding?.hostName ?? "", eventTitle: wedding?.eventTitle ?? "", organizationName: wedding?.hostName ?? "",
    })
    : guest?.greeting ?? "";

  const wishes = useWishes(content.wishes.enabled, wedding?.id, guest?.token, t);
  const [giftOpen, setGiftOpen] = useState(false);
  const [zoomed, setZoomed] = useState<string | null>(null);

  // A section's title with its small heading above it, as one heading.
  const head = (eyebrow: string, title: string): ReactNode => (
    <>
      {eyebrow && <span className="mb-2 block font-sans text-[11px] font-normal normal-case not-italic leading-normal tracking-[0.3em] opacity-80" data-testid="eyebrow">{eyebrow.toUpperCase()}</span>}
      {title}
    </>
  );

  return {
    content,
    guest,
    language,
    t,
    head: {
      couple: head(couple.eyebrow, couple.title),
      story: head(content.story.eyebrow, `${content.story.titleLineOne} ${content.story.titleLineTwo}`.trim()),
      countdown: head(content.countdown.eyebrow, `${content.countdown.title} ${content.countdown.accentTitle}`.trim()),
      details: head(content.details.eyebrow, `${content.details.titleLineOne} ${content.details.titleLineTwo}`.trim()),
    },
    names,
    title: names.join(" & ") || "Your event",
    kicker: `${content.hero.titleLineOne} ${content.hero.titleLineTwo}`.trim(),
    date,
    day: format({ day: "numeric", month: "long", year: "numeric" }) || content.hero.weddingDateFallback,
    dayNumber: date ? String(date.getDate()).padStart(2, "0") : "··",
    month: format({ month: "long" }),
    weekday: format({ weekday: "long" }),
    year: date ? String(date.getFullYear()) : "",
    time: wedding?.weddingTime || content.details.timeFallback,
    venue: wedding?.venueName || content.details.venueFallback,
    address: wedding?.venueAddress || content.details.venueAddressFallback,
    mapsUrl: wedding?.googleMapsUrl || "",
    dressCode: wedding?.dressCode || "",
    description,
    contact: [wedding?.contactName, wedding?.contactPhone].filter(Boolean).join(" · "),
    people,
    aboutTitle: couple.title,
    quote: couple.quote,
    story: content.story.events,
    storyText: content.story.description,
    storyTitle: `${content.story.titleLineOne} ${content.story.titleLineTwo}`.trim(),
    cover: content.hero.imageUrl || photos[0] || "",
    photos,
    // Headings the owner can edit.
    countdownTitle: `${content.countdown.title} ${content.countdown.accentTitle}`.trim(),
    detailsTitle: `${content.details.titleLineOne} ${content.details.titleLineTwo}`.trim(),
    schedule: content.schedule.items.filter((item) => item.time || item.label),
    scheduleTitle: content.schedule.title,
    galleryTitle: content.gallery.title,
    gift: content.gift,
    giftOpen,
    toggleGift: () => setGiftOpen((open) => !open),
    wishes,
    wishesTitle: content.wishes.title,
    personal,
    familyLine: content.invitation.familyLine,
    inviteLine: content.invitation.inviteLine,
    closing: content.invitation.closingMessage,
    footer: content.footer,
    zoomed,
    zoom: setZoomed,
  };
}

export type Invite = ReturnType<typeof useInvite>;
export type Block = (props: { d: Invite }) => ReactNode;

export type Design = {
  /** Classes for the page itself: paper, texture, padding for fixed menus. */
  page: string;
  labels?: Partial<Record<SectionKey, string>>;
  Nav: (props: { d: Invite; items: NavItem[] }) => ReactNode;
  blocks: Record<SectionKey, Block>;
  Foot: Block;
};

/** Which sections this page has, in the order the design template lists them. */
export function sectionOrder(d: Invite, sections: string[], hidden: { hidden?: readonly string[] }): SectionKey[] {
  const has: Record<SectionKey, boolean> = {
    home: true,
    couple: isShown(hidden, "couple"),
    story: isShown(hidden, "story") && (d.story.length > 0 || Boolean(d.storyText)),
    countdown: isShown(hidden, "countdown") && Boolean(d.date),
    details: isShown(hidden, "details"),
    invitation: true,
    schedule: isShown(hidden, "schedule") && d.schedule.length > 0,
    gallery: isShown(hidden, "gallery") && d.photos.length > 0,
    gift: isShown(hidden, "gift") && Boolean(d.gift.qrImageUrl || d.gift.details),
    wishes: d.wishes.visible,
  };
  // A guest's link opens on the invitation itself, then only what they need.
  if (d.guest) return (["home", "invitation", "countdown", "schedule", "gallery", "gift", "wishes"] as SectionKey[]).filter((key) => has[key]);
  const order = sections.map((section) => (section === "hero" ? "home" : section) as SectionKey);
  if (!order.includes("home")) order.unshift("home");
  order.splice(order.includes("details") ? order.indexOf("details") + 1 : order.length, 0, "schedule");
  order.splice(order.includes("invitation") ? order.indexOf("invitation") : order.length, 0, "gallery");
  order.push("gift", "wishes");
  return order.filter((key) => has[key]);
}

export function useCountdown(date: Date | null, language?: string) {
  const t = messagesFor(language);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, []);
  const left = date && now ? Math.max(0, date.getTime() - now) : 0;
  const pad = (value: number) => String(value).padStart(2, "0");
  return [
    { label: t.days, value: pad(Math.floor(left / 86_400_000)) },
    { label: t.hours, value: pad(Math.floor(left / 3_600_000) % 24) },
    { label: t.minutes, value: pad(Math.floor(left / 60_000) % 60) },
    { label: t.seconds, value: pad(Math.floor(left / 1000) % 60) },
  ];
}

/** A photo filling its box; a soft patterned panel when the owner has not added one. */
export function Pic({ src, className = "", sizes = "(max-width: 768px) 100vw, 50vw", priority }: { src?: string; className?: string; sizes?: string; priority?: boolean }) {
  return (
    <span className={`block overflow-hidden ${/(^| )absolute( |$)/.test(className) ? "" : "relative"} ${className}`}>
      {src
        ? <Image alt="" className="object-cover" fill priority={priority} sizes={sizes} src={src} unoptimized={src.startsWith("https://")} />
        : <span aria-hidden="true" className="absolute inset-0 bg-[repeating-linear-gradient(135deg,var(--tint)_0_14px,color-mix(in_srgb,var(--a)_24%,var(--bg))_14px_28px)]" />}
    </span>
  );
}

/** A photo that opens large when pressed. */
export function ZoomPic({ d, src, label, className }: { d: Invite; src: string; label: string; className: string }) {
  return (
    <button aria-label={label} className={`block ${className}`} onClick={() => d.zoom(src)} type="button">
      <Pic className="h-full w-full" sizes="(max-width: 768px) 80vw, 33vw" src={src} />
    </button>
  );
}

export function PhotoViewer({ d }: { d: Invite }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (d.zoomed) dialog.current?.showModal(); }, [d.zoomed]);
  if (!d.zoomed) return null;
  return (
    <dialog aria-label={d.t.photo} className="m-auto h-[90vh] w-[94vw] bg-transparent backdrop:bg-black/90" onClose={() => d.zoom(null)} ref={dialog}>
      <button aria-label={d.t.closePhoto} className="absolute right-2 top-2 z-10 rounded-full bg-white p-2 text-black" onClick={() => dialog.current?.close()} type="button"><X size={18} /></button>
      <Image alt="" className="object-contain" fill sizes="94vw" src={d.zoomed} unoptimized={d.zoomed.startsWith("https://")} />
    </dialog>
  );
}

/** The gift button and what it reveals. Each design styles both. */
export function GiftBox({ d, button, panel }: { d: Invite; button: string; panel: string }) {
  return (
    <>
      <button aria-expanded={d.giftOpen} className={button} onClick={d.toggleGift} type="button">{d.giftOpen ? d.t.closeGift : d.t.openGift}</button>
      {d.giftOpen && (
        <div className={`mx-auto mt-6 max-w-xs bg-white p-5 text-[#222] ${panel}`}>
          {d.gift.qrImageUrl && (
            <span className="relative block aspect-square w-full"><Image alt={d.t.giftQr} className="object-contain" fill sizes="280px" src={d.gift.qrImageUrl} unoptimized /></span>
          )}
          {d.gift.details && <p className="mt-3 whitespace-pre-line text-sm">{d.gift.details}</p>}
        </div>
      )}
    </>
  );
}

/** The wish form (guests only) and the wishes so far. Each design styles the parts. */
export function WishWall({ d, list, item, button }: { d: Invite; list: string; item: string; button: string }) {
  const { wishes } = d;
  return (
    <>
      {wishes.canSend && (
        <form className="mx-auto mb-6 max-w-md text-left" onSubmit={wishes.send}>
          <label className="text-sm font-medium" htmlFor="wish-message">{d.t.yourWish}</label>
          <textarea className="mt-1 min-h-24 w-full border border-(--line) bg-white px-4 py-3 text-sm text-[#222]" id="wish-message" maxLength={300} onChange={(event) => wishes.setMessage(event.target.value)} required value={wishes.message} />
          <button className={`mt-2 w-full disabled:opacity-60 ${button}`} disabled={wishes.saving} type="submit">{wishes.saving ? d.t.sending : d.t.sendWish}</button>
        </form>
      )}
      <ul className={list}>
        {wishes.list.map((wish) => (
          <li className={item} key={wish.id}>
            <p className="text-sm">{wish.message}</p>
            <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-(--a)">{wish.name}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Directions({ d, className }: { d: Invite; className: string }) {
  if (!d.mapsUrl) return null;
  return <a className={className} href={d.mapsUrl} rel="noopener noreferrer" target="_blank">{d.content.details.directionsLabel}</a>;
}

export function BackToTop({ d, className }: { d: Invite; className: string }) {
  const { eyebrow, instagramUrl, instagramLabel, websiteUrl, websiteLabel } = d.footer;
  const links = [[instagramUrl, instagramLabel], [websiteUrl.startsWith("http") ? websiteUrl : "", websiteLabel]].filter(([url]) => url);
  return (
    <>
      {eyebrow && <span className="mt-2 block w-full text-[11px] uppercase tracking-[0.3em] opacity-80">{eyebrow}</span>}
      {links.length > 0 && (
        <span className="my-2 flex justify-center gap-5 text-sm underline underline-offset-4">
          {links.map(([url, label]) => <a href={url} key={label} rel="noopener noreferrer" target="_blank">{label}</a>)}
        </span>
      )}
      <button className={className} onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} type="button">{d.footer.backToTopLabel}</button>
    </>
  );
}

/** The rest of a section's editable wording: description and closing lines. */
export function Notes({ d, id }: { d: Invite; id: "couple" | "story" | "countdown" | "details" | "invitation" }) {
  const { couple, story, countdown, details, invitation } = d.content;
  const today = d.date && d.date.toDateString() === new Date().toDateString();
  const lines = {
    couple: [couple.description === d.description ? "" : couple.description, couple.quote && `“${couple.quote}”`, couple.attribution],
    story: [story.closingEyebrow, story.closingTitle, story.closingDescription, story.closingSignature],
    countdown: [today ? countdown.weddingDayMessage : "", today ? countdown.weddingDayCaption : "", countdown.description, countdown.closingMessage],
    details: [details.description, details.venueEyebrow, `${details.venueTitleLineOne} ${details.venueTitleLineTwo}`.trim(), details.bottomQuote, details.bottomNote],
    invitation: [invitation.eyebrow, invitation.title, invitation.description, invitation.receptionLine],
  }[id].filter(Boolean);
  const download = id === "invitation" && d.guest;
  if (!lines.length && !download) return null;
  return (
    <div className="mx-auto mt-6 w-full max-w-md space-y-1 text-center text-sm opacity-80" data-testid={`notes-${id}`}>
      {lines.map((line, index) => <p className={index || id !== "invitation" ? "" : "text-[11px] uppercase tracking-[0.3em]"} key={index}>{line}</p>)}
      {download && (
        <DownloadCard
          card={{
            top: d.personal ? "" : d.guest?.greeting || d.familyLine,
            names: d.names.length ? d.names : [d.title],
            joiner: invitation.joiner,
            invite: d.personal || d.inviteLine,
            date: [d.weekday, d.day].filter(Boolean).join(", "),
            time: d.time,
            venue: d.venue,
            address: d.address,
            closing: invitation.receptionLine,
          }}
          className="mt-3"
          language={d.language}
        />
      )}
    </div>
  );
}
