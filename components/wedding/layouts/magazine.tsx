"use client";

/** Magazine: editorial pages with a side index. Annual Report (a) and Sacred Journal (b). */
import type { ReactNode } from "react";
import { useState } from "react";
import { BackToTop, Directions, GiftBox, Notes, Pic, useCountdown, WishWall, ZoomPic, type Block, type Design } from "./shared";

/* ===================== Annual Report: numbered chapters, side rail, figures ===================== */

const pageA = "border-t border-(--fg) px-5 py-16 md:px-12";
const figure = "lo-h text-5xl leading-none text-(--a) sm:text-7xl";
const small = "text-[11px] font-semibold uppercase tracking-[0.25em]";

/** A chapter: title in the margin, content beside it. */
function Chapter({ id, title, children }: { id: string; title: ReactNode; children: React.ReactNode }) {
  return (
    <section className={pageA} id={id}>
      <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-[14rem_1fr]">
        <h2 className="lo-h text-3xl leading-tight">{title}</h2>
        <div>{children}</div>
      </div>
    </section>
  );
}

const CountdownA: Block = function CountdownA({ d }) {
  const parts = useCountdown(d.date, d.language);
  return (
    <Chapter id="countdown" title={d.head.countdown}>
      <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
        {parts.map((part, index) => (
          <div key={part.label}>
            <p className={`${figure} tabular-nums`}>{part.value}</p>
            <div aria-hidden="true" className="mt-3 h-1.5 bg-(--tint)"><div className="h-full bg-(--a)" style={{ width: `${100 - index * 22}%` }} /></div>
            <p className={`${small} mt-2`}>{part.label}</p>
          </div>
        ))}
      </div>
      <Notes d={d} id="countdown" />
    </Chapter>
  );
};

export const annualReport: Design = {
  page: "lg:pl-56",
  Nav: ({ d, items }) => (
    <nav aria-label="Sections" className="sticky top-0 z-40 border-b border-(--fg) bg-(--bg) lg:fixed lg:inset-y-0 lg:left-0 lg:w-56 lg:border-b-0 lg:border-r lg:p-6">
      <p className={`${small} hidden text-(--a) lg:block`}>Annual report {d.year}</p>
      <ol className="flex gap-5 overflow-x-auto px-4 py-3 lg:mt-8 lg:block lg:space-y-4 lg:p-0">
        {items.map((item, index) => (
          <li className="whitespace-nowrap" key={item.id}><a className="text-sm hover:text-(--a)" href={`#${item.id}`}><span className="mr-2 font-mono text-xs text-(--a)">{String(index + 1).padStart(2, "0")}</span>{item.label}</a></li>
        ))}
      </ol>
    </nav>
  ),
  blocks: {
    home: ({ d }) => (
      <section className="grid min-h-[92svh] md:grid-cols-2" id="home">
        <div className="hero-rise flex flex-col justify-between gap-10 p-6 md:p-12">
          <p className={`${small} flex justify-between`}><span>{d.kicker}</span><span>Vol. {d.year}</span></p>
          <h1 className="lo-h break-words text-5xl leading-[1.02] sm:text-7xl">{d.title}</h1>
          <div className="flex items-end gap-6 border-t-4 border-(--a) pt-4">
            <p className={figure}>{d.dayNumber}</p><p className="text-sm">{d.month} {d.year}<br />{d.time}<br />{d.venue}</p>
          </div>
        </div>
        <Pic className="min-h-72" priority src={d.cover} />
      </section>
    ),
    couple: ({ d }) => (
      <Chapter id="couple" title={d.head.couple}>
        {d.people.map((person) => (
          <div className="grid gap-6 sm:grid-cols-[10rem_1fr]" key={person.role || person.name}>
            <Pic className="aspect-[3/4] grayscale" src={person.image || d.photos[1]} />
            <div><p className={small}>Letter from the host</p><p className="lo-h mt-2 text-2xl">{person.name}</p><p className="mt-3 first-letter:float-left first-letter:mr-2 first-letter:text-6xl first-letter:leading-none first-letter:text-(--a)">{person.bio || d.description || "We look forward to marking the year together."}</p>{d.contact && <p className="mt-4 text-sm">{d.contact}</p>}</div>
          </div>
        ))}
        <Notes d={d} id="couple" />
      </Chapter>
    ),
    story: ({ d }) => (
      <Chapter id="story" title={d.head.story}>
        <p className="lo-h text-2xl">{d.storyText}</p>
        <div className="mt-6 grid gap-8 sm:grid-cols-2">
          {d.story.map((event) => (
            <article key={event.id}><p className={figure}>{event.year}</p><p className="mt-2 font-semibold">{event.title}</p><p className="text-sm text-(--mute)">{event.description}</p>{event.imageUrl && <Pic className="mt-3 aspect-video" src={event.imageUrl} />}</article>
          ))}
        </div>
        <Notes d={d} id="story" />
      </Chapter>
    ),
    countdown: CountdownA,
    details: ({ d }) => (
      <Chapter id="details" title={d.head.details}>
        <dl>
          {[[d.content.details.dateLabel, `${d.weekday}, ${d.day}`], [d.content.details.timeLabel, d.time], [d.content.details.venueLabel, d.venue], ["Address", d.address], ...(d.dressCode ? [[d.content.details.dressCodeLabel, d.dressCode]] : [])].map(([label, value]) => (
            <div className="flex justify-between gap-6 border-b border-(--line) py-4" key={label}><dt className={`${small} text-(--a)`}>{label}</dt><dd className="lo-h text-right text-xl">{value}</dd></div>
          ))}
        </dl>
        <Directions className={`${small} mt-6 inline-block bg-(--fg) px-6 py-3 text-(--bg)`} d={d} />
        <Notes d={d} id="details" />
      </Chapter>
    ),
    invitation: ({ d }) => (
      <section className="bg-(--fg) px-6 py-24 text-(--bg)" id="invitation">
        <div className="mx-auto max-w-3xl">
          <p className="lo-h text-2xl">{d.personal || d.familyLine || "The board and team request your company."}</p>
          {d.guest && <span className="hidden" data-testid="invite-message">{d.personal}</span>}
          <p className={`${small} mt-8`}>{d.inviteLine}</p>
          <h2 className="lo-h mt-2 text-5xl sm:text-6xl">{d.title}</h2>
          <p className="mt-6">{d.day} · {d.venue}</p><p className="mt-3 text-sm">{d.closing}</p>
        </div>
        <Notes d={d} id="invitation" />
      </section>
    ),
    schedule: ({ d }) => (
      <Chapter id="schedule" title={d.scheduleTitle}>
        <ol>
          {d.schedule.map((item, index) => (
            <li className="grid grid-cols-[3rem_1fr_auto] items-baseline gap-3 border-b border-(--line) py-5" key={index}><span className="lo-h text-2xl text-(--a)">{index + 1}</span><span className="lo-h text-xl">{item.label}</span><span className="font-mono text-sm">{item.time}</span></li>
          ))}
        </ol>
      </Chapter>
    ),
    gallery: ({ d }) => (
      <Chapter id="gallery" title={d.galleryTitle}>
        <div className="grid grid-cols-3 gap-2">
          {d.photos.map((photo, index) => (
            <figure className={index % 4 === 0 ? "col-span-3" : ""} key={`${photo}-${index}`}>
              <ZoomPic className={`w-full ${index % 4 === 0 ? "aspect-[21/9]" : "aspect-[3/4]"}`} d={d} label={`Enlarge photo ${index + 1}`} src={photo} />
              <figcaption className="mt-1 font-mono text-[10px] text-(--mute)">Fig. {index + 1}</figcaption>
            </figure>
          ))}
        </div>
      </Chapter>
    ),
    gift: ({ d }) => (
      <Chapter id="gift" title={d.gift.title}><p>{d.gift.note}</p><GiftBox button={`${small} mt-5 border border-(--fg) px-6 py-3`} d={d} panel="!mx-0 border border-black" /></Chapter>
    ),
    wishes: ({ d }) => (
      <Chapter id="wishes" title={d.wishesTitle}><WishWall button={`${small} bg-(--a) px-6 py-3 text-(--bg)`} d={d} item="border-t-2 border-(--fg) pt-3" list="grid gap-6 sm:grid-cols-2" /></Chapter>
    ),
  },
  Foot: ({ d }) => (
    <footer className="flex flex-wrap items-center justify-between gap-4 border-t-4 border-(--fg) px-6 py-8"><p className={small}>{d.title} — end of report</p><BackToTop className={`${small} text-(--a)`} d={d} /></footer>
  ),
};

/* ===================== Sacred Journal: one quiet column, drop caps, photo plates ===================== */

const leaf = "mx-auto max-w-md px-6 py-14";
const headB = "lo-s text-center text-4xl text-(--a)";
const dropCap = "leading-8 first-letter:float-left first-letter:mr-2 first-letter:mt-1 first-letter:text-6xl first-letter:leading-[0.8] first-letter:text-(--a)";
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** The small mark between journal entries. */
function Mark() {
  return <p aria-hidden="true" className="mb-6 text-center tracking-[1em] text-(--a)">· ❀ ·</p>;
}

function Contents({ items }: { items: { id: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <nav aria-label="Sections" className="fixed right-0 top-24 z-40">
      <button aria-expanded={open} className="ml-auto block rounded-l-md bg-(--a) px-2 py-3 text-[11px] uppercase tracking-[0.3em] text-(--bg) [writing-mode:vertical-rl]" onClick={() => setOpen(!open)} type="button">Contents</button>
      {open && (
        <ol className="absolute right-9 top-0 w-48 border border-(--a) bg-(--bg) p-4 shadow-xl">
          {items.map((item, index) => <li key={item.id}><a className="flex justify-between py-1.5 text-sm" href={`#${item.id}`} onClick={() => setOpen(false)}>{item.label}<span className="text-(--a)">{ROMAN[index]}</span></a></li>)}
        </ol>
      )}
    </nav>
  );
}

const CountdownB: Block = function CountdownB({ d }) {
  const parts = useCountdown(d.date, d.language);
  return (
    <section className={`${leaf} text-center`} id="countdown">
      <Mark />
      <p className="lo-h text-xl italic">{Number(parts[0].value)} days, {Number(parts[1].value)} hours and {Number(parts[2].value)} minutes remain</p>
      <p className="mt-2 text-xs uppercase tracking-[0.3em] text-(--mute)">until {d.day}</p>
      <Notes d={d} id="countdown" />
    </section>
  );
};

export const sacredJournal: Design = {
  page: "bg-[linear-gradient(90deg,transparent_1.5rem,var(--line)_1.5rem,var(--line)_calc(1.5rem+1px),transparent_calc(1.5rem+1px))]",
  Nav: ({ items }) => <Contents items={items} />,
  blocks: {
    home: ({ d }) => (
      <section className={`${leaf} hero-rise flex min-h-[100svh] flex-col items-center justify-center text-center`} id="home">
        <p className="text-xs uppercase tracking-[0.5em] text-(--mute)">{d.kicker}</p>
        <h1 className="lo-h mt-6 break-words text-5xl italic leading-tight">{d.title}</h1>
        <figure className="mt-8 w-full border border-(--a) p-3">
          <Pic className="aspect-[4/3] w-full sepia-[0.3]" priority src={d.cover} />
          <figcaption className="pt-2 text-xs italic">Plate I — {d.venue}</figcaption>
        </figure>
        <p className="lo-s mt-8 text-3xl text-(--a)">{d.weekday}, {d.day}</p><p className="text-sm">{d.time}</p>
      </section>
    ),
    couple: ({ d }) => (
      <section className={leaf} id="couple">
        <Mark /><h2 className={headB}>{d.head.couple}</h2>
        {d.people.map((person) => (
          <div className="mt-6" key={person.role || person.name}>
            {person.image && <Pic className="float-right ml-4 h-32 w-28 rounded-t-full" src={person.image} />}
            <p className="lo-h text-2xl">{person.name}</p><p className={`${dropCap} mt-3`}>{person.bio || d.description || "With folded hands and grateful hearts, we invite you to share this moment with us."}</p>
          </div>
        ))}
        {d.contact && <p className="mt-6 clear-both text-sm italic">Enquiries: {d.contact}</p>}
        <Notes d={d} id="couple" />
      </section>
    ),
    story: ({ d }) => (
      <section className={leaf} id="story">
        <Mark /><h2 className={headB}>{d.head.story}</h2><p className={`${dropCap} mt-6`}>{d.storyText}</p>
        {d.story.map((event) => (
          <article className="mt-8" key={event.id}>
            <p className="text-xs uppercase tracking-[0.4em] text-(--a)">{event.year}</p><h3 className="lo-h text-2xl italic">{event.title}</h3><p className="mt-1 leading-8">{event.description}</p>
            {event.imageUrl && <Pic className="mt-3 aspect-[3/2] border border-(--a)" src={event.imageUrl} />}
          </article>
        ))}
        <Notes d={d} id="story" />
      </section>
    ),
    countdown: CountdownB,
    details: ({ d }) => (
      <section className={`${leaf} text-center`} id="details">
        <Mark /><h2 className={headB}>{d.head.details}</h2>
        <p className="mt-6 leading-9">We meet on<br /><b className="lo-h text-2xl font-normal">{d.weekday}, {d.day}</b><br />at {d.time}<br />at<br /><b className="lo-h text-2xl font-normal">{d.venue}</b><br /><span className="text-sm text-(--mute)">{d.address}</span></p>
        {d.dressCode && <p className="mt-4 text-sm italic">Kindly dress in {d.dressCode}.</p>}
        <Directions className="mt-6 inline-block border-b border-(--a) pb-1 text-(--a)" d={d} />
        <Notes d={d} id="details" />
      </section>
    ),
    invitation: ({ d }) => (
      <section className={leaf} id="invitation">
        <div className="border-y border-(--a) py-1"><div className="border-y border-(--a) py-10 text-center">
          <p className="lo-h text-2xl italic">{d.personal || d.familyLine || "With reverence and joy"}</p>
          {d.guest && <span className="hidden" data-testid="invite-message">{d.personal}</span>}
          <p className="mt-5 text-sm">{d.inviteLine}</p><h2 className="lo-h mt-3 text-4xl">{d.title}</h2>
          <p className="mt-4 text-sm">{d.day} · {d.venue}</p><p className="lo-s mt-5 text-3xl text-(--a)">{d.closing}</p>
        </div></div>
        <Notes d={d} id="invitation" />
      </section>
    ),
    schedule: ({ d }) => (
      <section className={leaf} id="schedule">
        <Mark /><h2 className={headB}>{d.scheduleTitle}</h2>
        <ol className="mt-8">
          {d.schedule.map((item, index) => (
            <li className="flex gap-5 py-3" key={index}><span className="lo-h w-10 shrink-0 text-right text-(--a)">{ROMAN[index] ?? index + 1}.</span><p><span className="lo-h block text-xl">{item.label}</span><span className="text-sm italic text-(--mute)">{item.time}</span></p></li>
          ))}
        </ol>
      </section>
    ),
    gallery: ({ d }) => (
      <section className={leaf} id="gallery">
        <Mark /><h2 className={headB}>{d.galleryTitle}</h2>
        {d.photos.map((photo, index) => (
          <figure className="mt-8 border border-(--a) p-3" key={`${photo}-${index}`}>
            <ZoomPic className="aspect-[4/3] w-full" d={d} label={`Enlarge photo ${index + 1}`} src={photo} />
            <figcaption className="pt-2 text-center text-xs italic">Plate {ROMAN[index + 1] ?? index + 2}</figcaption>
          </figure>
        ))}
      </section>
    ),
    gift: ({ d }) => (
      <section className={`${leaf} text-center`} id="gift">
        <Mark /><h2 className={headB}>{d.gift.title}</h2><p className="mt-4 italic">{d.gift.note}</p>
        <GiftBox button="mt-6 border border-(--a) px-7 py-3 text-sm text-(--a)" d={d} panel="border border-black" />
      </section>
    ),
    wishes: ({ d }) => (
      <section className={leaf} id="wishes">
        <Mark /><h2 className={`${headB} mb-6`}>{d.wishesTitle}</h2>
        <WishWall button="border border-(--a) bg-(--a) px-6 py-3 text-sm text-(--bg)" d={d} item="border-b border-dashed border-(--line) py-4 italic" list="" />
      </section>
    ),
  },
  Foot: ({ d }) => (
    <footer className="pb-14 text-center"><Mark /><p className="lo-h italic">{d.title}</p><BackToTop className="mt-4 text-xs uppercase tracking-[0.3em] text-(--a)" d={d} /></footer>
  ),
};
