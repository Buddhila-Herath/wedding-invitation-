"use client";

/** Timeline: a journey along a line, with a dot menu. Pilgrim Path (a) and Years Together (b). */
import type { ReactNode } from "react";
import { BackToTop, Directions, GiftBox, Notes, Pic, useCountdown, WishWall, ZoomPic, type Block, type Design, type NavItem } from "./shared";

/* ===================== Pilgrim Path: a winding path with stations ===================== */

/** A stop on the path: a lamp marker, then the content, leaning left or right on wide screens. */
function Station({ id, title, side, children }: { id: string; title: ReactNode; side: "left" | "right" | "center"; children: React.ReactNode }) {
  return (
    <section className="relative px-4 py-10" id={id}>
      {/* The path winds: one curve per station. */}
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full text-(--a)" preserveAspectRatio="none" viewBox="0 0 100 100">
        <path d={side === "right" ? "M50 0 C10 30 90 70 50 100" : "M50 0 C90 30 10 70 50 100"} fill="none" stroke="currentColor" strokeDasharray="2 6" strokeLinecap="round" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className={`relative mx-auto flex max-w-4xl ${side === "left" ? "md:justify-start" : side === "right" ? "md:justify-end" : ""} justify-center`}>
        <div className="w-full max-w-md text-center">
          <span aria-hidden="true" className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-(--a) bg-(--bg) text-2xl text-(--a)">✺</span>
          <div className="mt-3 rounded-[2.5rem] border border-(--line) bg-(--bg) p-7 shadow-[0_20px_50px_-30px_rgba(0,0,0,0.5)]">
            <h2 className="lo-h mb-4 text-3xl text-(--a)">{title}</h2>
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}

const CountdownA: Block = function CountdownA({ d }) {
  const parts = useCountdown(d.date, d.language);
  return (
    <Station id="countdown" side="center" title={d.head.countdown}>
      <div className="flex justify-center gap-2">
        {parts.map((part) => (
          <div className="flex h-[4.5rem] w-[4.5rem] flex-col items-center justify-center rounded-full border-2 border-(--a)" key={part.label}><b className="lo-h text-2xl tabular-nums">{part.value}</b><span className="text-[9px] uppercase">{part.label}</span></div>
        ))}
      </div>
      <Notes d={d} id="countdown" />
    </Station>
  );
};

function Dots({ items }: { items: NavItem[] }) {
  return (
    <nav aria-label="Sections" className="fixed right-2 top-1/2 z-40 flex -translate-y-1/2 flex-col rounded-full bg-(--bg)/85 p-1 shadow">
      {items.map((item) => (
        <a aria-label={item.label} className="group relative flex h-7 w-6 items-center justify-center" href={`#${item.id}`} key={item.id}>
          <span className="h-2.5 w-2.5 rounded-full border-2 border-(--a) group-hover:bg-(--a)" />
          <span className="pointer-events-none absolute right-7 hidden whitespace-nowrap rounded bg-(--fg) px-2 py-1 text-xs text-(--bg) group-hover:block group-focus-visible:block">{item.label}</span>
        </a>
      ))}
    </nav>
  );
}

export const pilgrimPath: Design = {
  page: "",
  Nav: ({ items }) => <Dots items={items} />,
  blocks: {
    home: ({ d }) => (
      <section className="relative flex min-h-[100svh] flex-col items-center justify-end overflow-hidden px-5 pb-12 text-center" id="home">
        <Pic className="absolute inset-x-0 top-0 h-[62%] [mask-image:linear-gradient(black_55%,transparent)]" priority sizes="100vw" src={d.cover} />
        <div className="hero-rise relative">
          <p className="text-xs uppercase tracking-[0.45em]">{d.kicker}</p>
          <h1 className="lo-h mt-3 max-w-2xl break-words text-5xl leading-tight sm:text-7xl">{d.title}</h1>
          <p className="lo-s mt-3 text-3xl text-(--a)">{d.day}</p><p className="text-sm">{d.venue}</p>
          <a className="mt-6 inline-block rounded-full border-2 border-(--a) px-7 py-3 text-xs uppercase tracking-[0.25em] text-(--a)" href="#invitation">Begin the path ↓</a>
        </div>
      </section>
    ),
    couple: ({ d }) => (
      <Station id="couple" side="left" title={d.head.couple}>
        {d.people.map((person) => (
          <div key={person.role || person.name}>
            {person.image && <Pic className="mx-auto h-28 w-28 rounded-full" src={person.image} />}
            <p className="lo-h mt-2 text-2xl">{person.name}</p><p className="text-sm text-(--mute)">{person.bio || person.sub || d.description}</p>
          </div>
        ))}
        {d.contact && <p className="mt-3 text-sm">{d.contact}</p>}
        <Notes d={d} id="couple" />
      </Station>
    ),
    story: ({ d }) => (
      <Station id="story" side="right" title={d.head.story}>
        <p className="text-sm">{d.storyText}</p>
        {d.story.map((event) => (
          <article className="mt-5 border-t border-(--line) pt-4" key={event.id}>
            <p className="lo-s text-3xl text-(--a)">{event.year}</p><p className="font-semibold">{event.title}</p><p className="text-sm text-(--mute)">{event.description}</p>
            {event.imageUrl && <Pic className="mt-3 aspect-video rounded-3xl" src={event.imageUrl} />}
          </article>
        ))}
        <Notes d={d} id="story" />
      </Station>
    ),
    countdown: CountdownA,
    details: ({ d }) => (
      <Station id="details" side="left" title={d.head.details}>
        <p className="lo-h text-2xl">{d.venue}</p><p className="text-sm text-(--mute)">{d.address}</p>
        <p className="mt-4">{d.weekday}, {d.day}</p><p>{d.time}</p>
        {d.dressCode && <p className="mt-3 text-sm">{d.content.details.dressCodeLabel}: {d.dressCode}</p>}
        <Directions className="mt-5 inline-block rounded-full bg-(--a) px-6 py-3 text-sm text-(--bg)" d={d} />
        <Notes d={d} id="details" />
      </Station>
    ),
    invitation: ({ d }) => (
      <Station id="invitation" side="center" title={d.content.invitation.title}>
        <p className="lo-h text-xl italic">{d.personal || d.familyLine || "Walk this day with us."}</p>
        {d.guest && <span className="hidden" data-testid="invite-message">{d.personal}</span>}
        <p className="mt-3 text-sm">{d.inviteLine}</p><p className="lo-h mt-3 text-4xl">{d.title}</p><p className="mt-3 text-sm">{d.day} · {d.venue}</p><p className="lo-s mt-4 text-2xl text-(--a)">{d.closing}</p>
        <Notes d={d} id="invitation" />
      </Station>
    ),
    schedule: ({ d }) => (
      <Station id="schedule" side="right" title={d.scheduleTitle}>
        <ol>
          {d.schedule.map((item, index) => (
            <li className="flex flex-col items-center" key={index}>
              {index > 0 && <span aria-hidden="true" className="h-6 w-px bg-(--a)" />}
              <span className="rounded-full bg-(--tint) px-4 py-1 text-sm font-semibold text-(--a)">{item.time}</span><span className="mt-1">{item.label}</span>
            </li>
          ))}
        </ol>
      </Station>
    ),
    gallery: ({ d }) => (
      <Station id="gallery" side="left" title={d.galleryTitle}>
        <div className="grid grid-cols-2 gap-3">
          {d.photos.map((photo, index) => <ZoomPic className={`w-full overflow-hidden rounded-t-full ${index % 2 ? "mt-6" : ""} aspect-[3/4]`} d={d} key={`${photo}-${index}`} label={`Enlarge photo ${index + 1}`} src={photo} />)}
        </div>
      </Station>
    ),
    gift: ({ d }) => (
      <Station id="gift" side="right" title={d.gift.title}><p className="text-sm">{d.gift.note}</p><GiftBox button="mt-4 rounded-full border-2 border-(--a) px-6 py-3 text-sm text-(--a)" d={d} panel="rounded-3xl border" /></Station>
    ),
    wishes: ({ d }) => (
      <Station id="wishes" side="center" title={d.wishesTitle}><WishWall button="rounded-full bg-(--a) px-6 py-3 text-sm text-(--bg)" d={d} item="rounded-3xl bg-(--tint) p-4" list="space-y-3" /></Station>
    ),
  },
  Foot: ({ d }) => (
    <footer className="bg-(--tint) px-4 py-12 text-center"><p aria-hidden="true" className="text-3xl text-(--a)">✺</p><p className="lo-h mt-2 text-xl">{d.title}</p><BackToTop className="mt-4 text-xs uppercase tracking-[0.3em] text-(--a)" d={d} /></footer>
  ),
};

/* ===================== Years Together: a dated horizontal reel ===================== */

const block = "mx-auto max-w-5xl px-5 py-14";
const headB = "lo-h text-4xl sm:text-5xl";
const reel = "mt-8 flex snap-x gap-0 overflow-x-auto pb-4";
const frame = "w-64 shrink-0 snap-start border-t-4 border-(--a) pr-6 pt-6 relative before:absolute before:-top-3 before:left-0 before:h-5 before:w-5 before:rounded-full before:border-4 before:border-(--a) before:bg-(--bg)";

const CountdownB: Block = function CountdownB({ d }) {
  const parts = useCountdown(d.date, d.language);
  return (
    <section className={`${block} text-center`} id="countdown">
      <p className="text-sm uppercase tracking-[0.3em] text-(--mute)">{d.head.countdown}</p>
      <p className="lo-h mt-3 flex items-baseline justify-center gap-3">
        {parts.map((part) => <span key={part.label}><b className="text-4xl tabular-nums text-(--a) sm:text-7xl">{part.value}</b><small className="text-xs">{part.label.charAt(0).toLowerCase()}</small></span>)}
      </p>
      <Notes d={d} id="countdown" />
    </section>
  );
};

export const yearsTogether: Design = {
  page: "pt-14",
  Nav: ({ items }) => (
    <nav aria-label="Sections" className="fixed inset-x-0 top-0 z-40 overflow-x-auto border-b border-(--line) bg-(--bg)">
      <ol className="relative mx-auto flex w-fit min-w-full justify-center px-3 before:absolute before:inset-x-0 before:top-4 before:h-px before:bg-(--a)">
        {items.map((item) => (
          <li className="relative" key={item.id}><a className="flex flex-col items-center gap-1 whitespace-nowrap px-3 py-2.5 text-[11px]" href={`#${item.id}`}><span className="h-3 w-3 rounded-full border-2 border-(--a) bg-(--bg)" />{item.label}</a></li>
        ))}
      </ol>
    </nav>
  ),
  blocks: {
    home: ({ d }) => (
      <section className={`${block} hero-rise`} id="home">
        <p className="text-sm uppercase tracking-[0.3em] text-(--a)">{d.kicker}</p>
        <h1 className="lo-h mt-2 break-words text-5xl leading-none sm:text-8xl">{d.title}</h1>
        <div className="mt-8 grid grid-cols-[1fr_1.6fr_1fr] items-end gap-2">
          <Pic className="aspect-[3/4] sepia" src={d.photos[1]} />
          <Pic className="aspect-[3/4]" priority src={d.cover} />
          <Pic className="aspect-[3/4] grayscale" src={d.photos[2]} />
        </div>
        <div className="relative mt-6 border-t-4 border-(--a) pt-4">
          <span aria-hidden="true" className="absolute -top-3 left-1/2 h-5 w-5 -translate-x-1/2 rounded-full bg-(--a)" />
          <p className="flex flex-wrap justify-between gap-2 text-sm"><span>{d.weekday}</span><b className="lo-h text-2xl">{d.day}</b><span>{d.time}</span></p>
          <p className="lo-s text-center text-3xl text-(--a)">{d.venue}</p>
        </div>
      </section>
    ),
    couple: ({ d }) => (
      <section className={block} id="couple">
        <h2 className={headB}>{d.head.couple}</h2>
        {d.people.map((person) => (
          <div className="mt-6 flex flex-col gap-5 sm:flex-row-reverse sm:items-center" key={person.role || person.name}>
            {person.image && <Pic className="aspect-square w-full rounded-full sm:w-56" src={person.image} />}
            <div className="flex-1 bg-(--tint) p-6"><p className="lo-h text-3xl">{person.name}</p><p className="mt-2">{person.bio || person.sub || d.description}</p>{d.contact && <p className="mt-3 text-sm text-(--a)">{d.contact}</p>}</div>
          </div>
        ))}
        <Notes d={d} id="couple" />
      </section>
    ),
    story: ({ d }) => (
      <section className={block} id="story">
        <h2 className={headB}>{d.head.story}</h2><p className="mt-2 text-(--mute)">{d.storyText}</p>
        <div className={reel}>
          {d.story.map((event) => (
            <article className={frame} key={event.id}>
              <p className="lo-h text-6xl text-(--a)">{event.year}</p>{event.imageUrl && <Pic className="mt-3 aspect-square" src={event.imageUrl} />}
              <p className="mt-3 font-semibold">{event.title}</p><p className="text-sm text-(--mute)">{event.description}</p>
            </article>
          ))}
        </div>
        <Notes d={d} id="story" />
      </section>
    ),
    countdown: CountdownB,
    details: ({ d }) => (
      <section className={block} id="details">
        <h2 className={headB}>{d.head.details}</h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-3">
          {[[d.year || "Date", d.day, d.time], [d.content.details.venueLabel, d.venue, d.address], ...(d.dressCode ? [[d.content.details.dressCodeLabel, d.dressCode, ""]] : [])].map(([label, value, note]) => (
            <div className="border-l-4 border-(--a) pl-5" key={label}><p className="text-xs uppercase tracking-[0.3em] text-(--a)">{label}</p><p className="lo-h mt-1 text-2xl">{value}</p><p className="text-sm text-(--mute)">{note}</p></div>
          ))}
        </div>
        <Directions className="mt-8 inline-block bg-(--a) px-7 py-3 text-sm text-(--bg)" d={d} />
        <Notes d={d} id="details" />
      </section>
    ),
    invitation: ({ d }) => (
      <section className={block} id="invitation">
        <div className="bg-(--fg) p-8 text-center text-(--bg) sm:p-14">
          <p className="lo-s text-3xl">{d.personal || d.familyLine || "Another year, another memory"}</p>
          {d.guest && <span className="hidden" data-testid="invite-message">{d.personal}</span>}
          <p className="mt-4 text-sm">{d.inviteLine}</p><h2 className="lo-h mt-3 text-4xl sm:text-6xl">{d.title}</h2><p className="mt-4">{d.day} · {d.venue}</p><p className="mt-4 text-sm">{d.closing}</p>
        </div>
        <Notes d={d} id="invitation" />
      </section>
    ),
    schedule: ({ d }) => (
      <section className={block} id="schedule">
        <h2 className={headB}>{d.scheduleTitle}</h2>
        <ol className={reel}>
          {d.schedule.map((item, index) => <li className={`${frame} !w-44`} key={index}><p className="lo-h text-3xl text-(--a)">{item.time}</p><p className="mt-1">{item.label}</p></li>)}
        </ol>
      </section>
    ),
    gallery: ({ d }) => (
      <section className="py-14" id="gallery">
        <h2 className={`${headB} px-5 text-center`}>{d.galleryTitle}</h2>
        <div className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4">
          {d.photos.map((photo, index) => (
            <figure className="w-[78vw] max-w-md shrink-0 snap-center" key={`${photo}-${index}`}>
              <ZoomPic className="aspect-[4/3] w-full" d={d} label={`Enlarge photo ${index + 1}`} src={photo} />
              <figcaption className="lo-h mt-2 border-t border-(--a) pt-1 text-right">{index + 1} / {d.photos.length}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    ),
    gift: ({ d }) => (
      <section className={block} id="gift"><h2 className={headB}>{d.gift.title}</h2><p className="mt-3">{d.gift.note}</p><GiftBox button="mt-5 border-b-4 border-(--a) pb-1 text-lg" d={d} panel="!mx-0 border" /></section>
    ),
    wishes: ({ d }) => (
      <section className={block} id="wishes"><h2 className={`${headB} mb-6`}>{d.wishesTitle}</h2><WishWall button="bg-(--a) px-6 py-3 text-sm text-(--bg)" d={d} item="border-t-4 border-(--a) bg-(--tint) p-4" list="grid gap-4 sm:grid-cols-3" /></section>
    ),
  },
  Foot: ({ d }) => (
    <footer className="border-t-4 border-(--a) px-5 py-10 text-center"><p className="lo-h text-2xl">{d.title} · to be continued</p><BackToTop className="mt-4 text-xs uppercase tracking-[0.3em] text-(--a)" d={d} /></footer>
  ),
};
