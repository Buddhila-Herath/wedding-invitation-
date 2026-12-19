"use client";

/** Poster: huge type blocks with an overlay menu. Gig Poster (a) and Holiday Poster (b). */
import { useState } from "react";
import { BackToTop, Directions, GiftBox, Notes, Pic, useCountdown, WishWall, ZoomPic, type Block, type Design, type Invite, type NavItem } from "./shared";

/** A menu button that opens a full-screen list of the sections. */
function Overlay({ items, button, sheet, link }: { items: NavItem[]; button: string; sheet: string; link: string }) {
  const [open, setOpen] = useState(false);
  return (
    <nav aria-label="Sections">
      <button aria-expanded={open} className={`fixed right-3 top-3 z-50 ${button}`} onClick={() => setOpen(!open)} type="button">{open ? "Close" : "Menu"}</button>
      {open && (
        <ul className={`fixed inset-0 z-40 flex flex-col justify-center overflow-y-auto p-8 ${sheet}`}>
          {items.map((item) => <li key={item.id}><a className={link} href={`#${item.id}`} onClick={() => setOpen(false)}>{item.label}</a></li>)}
        </ul>
      )}
    </nav>
  );
}

/* ===================== Gig Poster: stacked condensed type, lineup-style schedule ===================== */

const shout = "lo-h font-extrabold uppercase leading-[0.85] tracking-tighter";
const bandA = "border-b-4 border-(--fg) px-4 py-14";
const headA = `${shout} text-6xl sm:text-8xl`;
const wide = "mx-auto max-w-4xl";

const CountdownA: Block = function CountdownA({ d }) {
  const parts = useCountdown(d.date, d.language);
  return (
    <section className={`${bandA} bg-(--a) text-(--bg)`} id="countdown">
      <div className={wide}>
        <p className={`${shout} text-3xl`}>{d.head.countdown}</p>
        {parts.map((part) => (
          <p className="flex items-baseline justify-between border-b-2 border-(--bg) py-2" key={part.label}>
            <span className={`${shout} text-7xl tabular-nums sm:text-9xl`}>{part.value}</span><span className={`${shout} text-2xl`}>{part.label}</span>
          </p>
        ))}
      </div>
      <Notes d={d} id="countdown" />
    </section>
  );
};

export const gigPoster: Design = {
  page: "",
  Nav: ({ items }) => <Overlay button="border-2 border-(--fg) bg-(--a) px-4 py-2 text-sm font-extrabold uppercase text-(--bg)" items={items} link={`${shout} block py-2 text-5xl hover:text-(--fg)`} sheet="bg-(--bg) text-(--a)" />,
  blocks: {
    home: ({ d }) => (
      <section className="flex min-h-[100svh] flex-col border-b-4 border-(--fg)" id="home">
        <p className="bg-(--fg) py-2 pl-4 text-sm font-bold uppercase tracking-[0.3em] text-(--bg)">{d.kicker}</p>
        <h1 className={`${shout} hero-rise break-words px-3 py-4 text-[17vw] text-(--a) lg:text-[11rem]`}>{d.title}</h1>
        <div className="relative min-h-72 flex-1 border-y-4 border-(--fg)">
          <Pic className="absolute inset-0 grayscale" priority sizes="100vw" src={d.cover} />
          <span aria-hidden="true" className="absolute inset-0 bg-(--a) mix-blend-multiply" />
          <span className="absolute -top-6 right-4 flex h-28 w-28 rotate-12 flex-col items-center justify-center rounded-full bg-(--fg) text-(--bg)"><b className={`${shout} text-4xl`}>{d.dayNumber}</b><span className="text-xs font-bold uppercase">{d.month}</span></span>
        </div>
        <div className={`${shout} flex flex-wrap justify-between gap-2 px-4 py-4 text-2xl`}><span>{d.time}</span><span>{d.venue}</span></div>
      </section>
    ),
    couple: ({ d }) => (
      <section className={bandA} id="couple">
        <div className={wide}>
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-(--a)">Presented by</p>
          {d.people.map((person) => (
            <div key={person.role || person.name}>
              <h2 className={headA}>{person.name}</h2>
              <div className="mt-4 flex gap-4">{person.image && <Pic className="h-28 w-28 shrink-0 grayscale" src={person.image} />}<p className="max-w-md">{person.bio || person.sub || d.description}</p></div>
            </div>
          ))}
          {d.contact && <p className="mt-4 font-bold uppercase">{d.contact}</p>}
        </div>
        <Notes d={d} id="couple" />
      </section>
    ),
    story: ({ d }) => (
      <section className={bandA} id="story">
        <div className={wide}>
          <h2 className={headA}>{d.head.story}</h2><p className="mt-4 max-w-md">{d.storyText}</p>
          {d.story.map((event) => (
            <article className="mt-8 grid gap-4 border-t-4 border-(--fg) pt-4 sm:grid-cols-[10rem_1fr]" key={event.id}>
              <p className={`${shout} text-5xl text-(--a)`}>{event.year}</p>
              <div><p className={`${shout} text-3xl`}>{event.title}</p><p className="mt-2 text-sm">{event.description}</p>{event.imageUrl && <Pic className="mt-3 aspect-video grayscale" src={event.imageUrl} />}</div>
            </article>
          ))}
        </div>
        <Notes d={d} id="story" />
      </section>
    ),
    countdown: CountdownA,
    details: ({ d }) => (
      <section className={bandA} id="details">
        <div className={wide}>
          <p className={`${shout} mb-4 text-3xl`}>{d.head.details}</p>
          <h2 className={headA}>{d.weekday || "Date"}<br /><span className="text-(--a)">{d.day}</span></h2>
          <p className={`${shout} mt-8 text-4xl`}>{d.venue}</p><p>{d.address}</p><p className={`${shout} mt-4 text-3xl`}>{d.time}</p>
          {d.dressCode && <p className="mt-4 inline-block bg-(--fg) px-3 py-1 text-sm font-bold uppercase text-(--bg)">{d.content.details.dressCodeLabel}: {d.dressCode}</p>}
          <div><Directions className={`${shout} mt-6 inline-block border-4 border-(--fg) px-6 py-3 text-2xl`} d={d} /></div>
        </div>
        <Notes d={d} id="details" />
      </section>
    ),
    invitation: ({ d }) => (
      <section className={`${bandA} bg-(--fg) text-(--bg)`} id="invitation">
        <div className={wide}>
          <p className="text-xl font-bold">{d.personal || d.familyLine || "You're on the list."}</p>
          {d.guest && <span className="hidden" data-testid="invite-message">{d.personal}</span>}
          <p className="mt-6 text-sm uppercase tracking-[0.3em]">{d.inviteLine}</p>
          <h2 className={`${headA} mt-2 break-words`}>{d.title}</h2>
          <p className={`${shout} mt-4 text-2xl`}>{d.day} · {d.venue}</p><p className="mt-4">{d.closing}</p>
        </div>
        <Notes d={d} id="invitation" />
      </section>
    ),
    schedule: ({ d }) => (
      <section className={`${bandA} text-center`} id="schedule">
        <h2 className={`${shout} text-4xl text-(--a)`}>{d.scheduleTitle}</h2>
        {/* Lineup: the headliner is biggest, later acts get smaller. */}
        <ol className="mx-auto mt-8 max-w-3xl">
          {d.schedule.map((item, index) => (
            <li className="border-b-2 border-(--line) py-3" key={index}>
              <p className="text-xs font-bold tracking-[0.3em] text-(--a)">{item.time}</p>
              <p className={`${shout} ${["text-6xl", "text-5xl", "text-4xl", "text-3xl"][Math.min(index, 3)]}`}>{item.label}</p>
            </li>
          ))}
        </ol>
      </section>
    ),
    gallery: ({ d }) => (
      <section className="border-b-4 border-(--fg)" id="gallery">
        <h2 className={`${headA} px-4 py-6`}>{d.galleryTitle}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3">
          {d.photos.map((photo, index) => <ZoomPic className="aspect-square w-full border-2 border-(--fg) grayscale transition hover:grayscale-0" d={d} key={`${photo}-${index}`} label={`Enlarge photo ${index + 1}`} src={photo} />)}
        </div>
      </section>
    ),
    gift: ({ d }) => (
      <section className={bandA} id="gift">
        <div className={wide}><h2 className={headA}>{d.gift.title}</h2><p className="mt-4">{d.gift.note}</p><GiftBox button={`${shout} mt-6 bg-(--a) px-8 py-4 text-2xl text-(--bg)`} d={d} panel="!mx-0 border-4 border-black" /></div>
      </section>
    ),
    wishes: ({ d }) => (
      <section className={bandA} id="wishes">
        <div className={wide}><h2 className={`${headA} mb-6`}>{d.wishesTitle}</h2><WishWall button={`${shout} bg-(--a) px-6 py-3 text-xl text-(--bg)`} d={d} item="border-t-4 border-(--fg) py-4" list="grid gap-x-6 sm:grid-cols-2" /></div>
      </section>
    ),
  },
  Foot: ({ d }) => (
    <footer className="bg-(--a) p-4 text-(--bg)"><p className={`${shout} break-words text-5xl`}>{d.title}</p><BackToTop className="mt-4 border-2 border-(--bg) px-4 py-2 text-xs font-bold uppercase" d={d} /></footer>
  ),
};

/* ===================== Holiday Poster: centred print, arched photo, postcard gallery ===================== */

const sheetB = "mx-auto max-w-xl px-6 py-14 text-center";
const headB = "lo-h text-4xl uppercase tracking-[0.12em]";

/** A thin printed rule with an ornament in the middle. */
function Rule() {
  return <p aria-hidden="true" className="my-5 flex items-center gap-3 text-(--a) before:h-px before:flex-1 before:bg-current after:h-px after:flex-1 after:bg-current">✶</p>;
}

const CountdownB: Block = function CountdownB({ d }) {
  const parts = useCountdown(d.date, d.language);
  return (
    <section className={sheetB} id="countdown">
      <p className="lo-s text-4xl text-(--a)">{d.head.countdown}</p>
      <Rule />
      <div className="flex justify-center divide-x divide-(--line)">
        {parts.map((part) => <div className="flex-1 px-1" key={part.label}><b className="lo-h block text-4xl tabular-nums sm:text-5xl">{part.value}</b><span className="text-[10px] uppercase tracking-[0.25em]">{part.label}</span></div>)}
      </div>
      <Notes d={d} id="countdown" />
    </section>
  );
};

export const holidayPoster: Design = {
  // The double frame of a printed poster.
  page: "border-[10px] border-double border-(--a)",
  Nav: ({ items }) => <Overlay button="h-16 w-16 rounded-full border-2 border-(--a) bg-(--bg) text-[11px] uppercase tracking-widest text-(--a)" items={items} link="lo-s block py-2 text-4xl" sheet="items-center bg-(--a) text-(--bg)" />,
  blocks: {
    home: ({ d }) => (
      <section className={`${sheetB} hero-rise pt-20`} id="home">
        <p className="text-xs uppercase tracking-[0.5em]">{d.kicker}</p>
        <h1 className="lo-h mt-4 break-words text-5xl uppercase leading-tight tracking-wide text-(--a) sm:text-7xl">{d.title}</h1>
        <div className="mx-auto mt-8 w-[min(20rem,80%)] rounded-t-full border border-(--a) p-2"><Pic className="aspect-[4/5] rounded-t-full" priority src={d.cover} /></div>
        <Rule />
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 text-sm uppercase tracking-[0.2em]">
          <span>{d.weekday}</span><span className="lo-h text-5xl text-(--a)">{d.dayNumber}</span><span>{d.month}</span>
        </div>
        <p className="lo-s mt-3 text-2xl">{d.time} · {d.venue}</p>
      </section>
    ),
    couple: ({ d }) => (
      <section className={sheetB} id="couple">
        <h2 className={headB}>{d.head.couple}</h2><Rule />
        {d.people.map((person) => (
          <div className="mt-4" key={person.role || person.name}>
            {person.image && <Pic className="mx-auto h-32 w-32 rounded-full ring-2 ring-(--a) ring-offset-4 ring-offset-(--bg)" src={person.image} />}
            <p className="lo-s mt-4 text-4xl text-(--a)">{person.name}</p><p className="mt-2">{person.bio || person.sub || d.description}</p>
          </div>
        ))}
        {d.contact && <p className="mt-4 text-sm tracking-widest">{d.contact}</p>}
        <Notes d={d} id="couple" />
      </section>
    ),
    story: ({ d }) => (
      <section className={sheetB} id="story">
        <h2 className={headB}>{d.head.story}</h2><Rule /><p>{d.storyText}</p>
        {d.story.map((event) => (
          <article className="mt-8" key={event.id}>
            <p className="lo-h text-3xl text-(--a)">— {event.year} —</p><p className="lo-s text-3xl">{event.title}</p><p className="text-sm">{event.description}</p>
            {event.imageUrl && <Pic className="mx-auto mt-3 aspect-[3/2] w-4/5 rounded-[50%]" src={event.imageUrl} />}
          </article>
        ))}
        <Notes d={d} id="story" />
      </section>
    ),
    countdown: CountdownB,
    details: ({ d }) => (
      <section className={sheetB} id="details">
        <div className="border border-(--a) p-8">
          <p className="text-xs uppercase tracking-[0.4em]">{d.head.details}</p>
          <h2 className="lo-h mt-2 text-3xl uppercase">{d.venue}</h2><p className="text-sm text-(--mute)">{d.address}</p><Rule />
          <p className="lo-s text-3xl">{d.day}</p><p className="text-sm uppercase tracking-widest">{d.time}</p>
          {d.dressCode && <p className="mt-4 text-sm">{d.content.details.dressCodeLabel} — {d.dressCode}</p>}
          <Directions className="mt-6 inline-block rounded-full bg-(--a) px-7 py-3 text-xs uppercase tracking-widest text-(--bg)" d={d} />
        </div>
        <Notes d={d} id="details" />
      </section>
    ),
    invitation: ({ d }) => (
      <section className="bg-(--a) px-6 py-20 text-center text-(--bg)" id="invitation">
        <p className="lo-s mx-auto max-w-md text-4xl">{d.personal || d.familyLine || "Come celebrate with us"}</p>
        {d.guest && <span className="hidden" data-testid="invite-message">{d.personal}</span>}
        <p className="mt-6 text-xs uppercase tracking-[0.4em]">{d.inviteLine}</p>
        <h2 className="lo-h mx-auto mt-3 max-w-xl text-5xl uppercase tracking-wide">{d.title}</h2>
        <p className="mt-6">{d.day} · {d.venue}</p><p className="mt-4 text-sm">{d.closing}</p>
        <Notes d={d} id="invitation" />
      </section>
    ),
    schedule: ({ d }) => (
      <section className={sheetB} id="schedule">
        <h2 className={headB}>{d.scheduleTitle}</h2><Rule />
        <ol className="space-y-3">
          {d.schedule.map((item, index) => (
            <li className="flex items-baseline gap-3 text-left" key={index}><span>{item.label}</span><span aria-hidden="true" className="flex-1 border-b-2 border-dotted border-(--line)" /><span className="lo-h text-xl text-(--a)">{item.time}</span></li>
          ))}
        </ol>
      </section>
    ),
    gallery: ({ d }) => (
      <section className={sheetB} id="gallery">
        <h2 className={headB}>{d.galleryTitle}</h2><Rule />
        <div className="space-y-8">
          {d.photos.map((photo, index) => (
            <figure className={`bg-white p-3 text-[#333] shadow-xl ${index % 2 ? "ml-8 rotate-2" : "mr-8 -rotate-2"}`} key={`${photo}-${index}`}>
              <ZoomPic className="aspect-[3/2] w-full" d={d} label={`Enlarge photo ${index + 1}`} src={photo} />
              <figcaption className="flex items-center justify-between pt-3"><span className="lo-s text-2xl">Greetings from {d.title}</span><span aria-hidden="true" className="border-2 border-dashed border-current px-2 py-3 text-[10px]">{d.year || "POST"}</span></figcaption>
            </figure>
          ))}
        </div>
      </section>
    ),
    gift: ({ d }) => (
      <section className={sheetB} id="gift">
        <h2 className={headB}>{d.gift.title}</h2><Rule /><p>{d.gift.note}</p>
        <GiftBox button="mt-6 rounded-full border-2 border-(--a) px-8 py-3 text-xs uppercase tracking-widest text-(--a)" d={d} panel="border border-black" />
      </section>
    ),
    wishes: ({ d }) => (
      <section className={sheetB} id="wishes">
        <h2 className={headB}>{d.wishesTitle}</h2><Rule />
        <WishWall button="rounded-full bg-(--a) px-6 py-3 text-xs uppercase tracking-widest text-(--bg)" d={d} item="border-b border-(--line) py-4 text-center" list="" />
      </section>
    ),
  },
  Foot: ({ d }: { d: Invite }) => (
    <footer className="pb-12 text-center"><Rule /><p className="lo-s text-3xl text-(--a)">{d.title}</p><BackToTop className="mt-4 text-[11px] uppercase tracking-[0.3em]" d={d} /></footer>
  ),
};
