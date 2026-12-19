"use client";

/** Pass: ticket and boarding-pass cards with bottom tabs. Backstage Pass (a) and Boarding Reunion (b). */
import type { ReactNode } from "react";
import { BackToTop, Directions, GiftBox, Notes, Pic, useCountdown, WishWall, ZoomPic, type Block, type Design, type NavItem } from "./shared";

/** Bars drawn like a barcode. */
function Barcode({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`block bg-[repeating-linear-gradient(90deg,currentColor_0_2px,transparent_2px_4px,currentColor_4px_7px,transparent_7px_9px)] ${className}`} />;
}

function Tabs({ items, bar, tab }: { items: NavItem[]; bar: string; tab: string }) {
  return (
    <nav aria-label="Sections" className={`fixed inset-x-0 bottom-0 z-40 flex overflow-x-auto ${bar}`}>
      {items.map((item) => <a className={`min-w-20 flex-1 whitespace-nowrap px-2 py-3 text-center ${tab}`} href={`#${item.id}`} key={item.id}>{item.label}</a>)}
    </nav>
  );
}

/* ===================== Backstage Pass: vertical lanyard badge, set-list schedule ===================== */

const wrapA = "mx-auto max-w-sm px-4 py-8";
const badge = "overflow-hidden rounded-3xl border border-(--line) bg-(--tint) shadow-2xl";
const stripe = "bg-(--a) px-5 py-3 text-center text-xs font-black uppercase tracking-[0.4em] text-(--bg)";
const headA = "lo-h text-3xl font-black uppercase";

/** A laminated card hanging from a clip, with a coloured title stripe. */
function Card({ title, children }: { title: ReactNode; children: React.ReactNode }) {
  return (
    <div className={badge}>
      <span aria-hidden="true" className="mx-auto mt-3 block h-2 w-16 rounded-full bg-(--bg)" />
      <h2 className={`${stripe} mt-3`}>{title}</h2>
      <div className="p-5 text-center">{children}</div>
    </div>
  );
}

const CountdownA: Block = function CountdownA({ d }) {
  const parts = useCountdown(d.date, d.language);
  return (
    <section className={wrapA} id="countdown">
      <Card title={d.head.countdown}>
        <p className="font-mono text-4xl font-bold tabular-nums">{parts.map((part) => part.value).join(":")}</p>
        <p className="mt-1 flex justify-around text-[9px] uppercase tracking-widest text-(--mute)">{parts.map((part) => <span key={part.label}>{part.label}</span>)}</p>
      </Card>
      <Notes d={d} id="countdown" />
    </section>
  );
};

export const backstagePass: Design = {
  page: "pb-16",
  Nav: ({ items }) => <Tabs bar="border-t-2 border-(--a) bg-(--bg)" items={items} tab="text-[10px] font-black uppercase tracking-widest hover:bg-(--a) hover:text-(--bg)" />,
  blocks: {
    home: ({ d }) => (
      <section className={`${wrapA} flex min-h-[100svh] flex-col items-center justify-start !pt-0`} id="home">
        <span aria-hidden="true" className="h-20 w-8 bg-[repeating-linear-gradient(45deg,var(--a)_0_8px,color-mix(in_srgb,var(--a)_60%,black)_8px_16px)]" />
        <span aria-hidden="true" className="-mt-1 mb-[-10px] h-7 w-7 rounded-full border-4 border-(--mute)" />
        <div className={`${badge} hero-rise w-full`}>
          <p className={stripe}>{d.kicker}</p>
          <Pic className="aspect-square w-full" priority src={d.cover} />
          <div className="p-5 text-center">
            <h1 className="lo-h break-words text-4xl font-black uppercase leading-none">{d.title}</h1>
            <p className="mt-3 text-sm">{d.day} · {d.time}</p>
            <p className="mt-4 inline-block border-4 border-(--a) px-4 py-1 text-2xl font-black uppercase tracking-[0.3em] text-(--a)">All access</p>
            <Barcode className="mt-4 h-10 w-full" />
          </div>
        </div>
      </section>
    ),
    couple: ({ d }) => (
      <section className={wrapA} id="couple">
        <Card title={d.head.couple}>
          {d.people.map((person) => (
            <div key={person.role || person.name}>
              {person.image && <Pic className="mx-auto h-28 w-28 rounded-full" src={person.image} />}
              <p className={`${headA} mt-3`}>{person.name}</p><p className="text-sm text-(--mute)">{person.bio || person.sub || d.description}</p>
            </div>
          ))}
          {d.contact && <p className="mt-3 border-t border-(--line) pt-3 text-sm">Crew: {d.contact}</p>}
        </Card>
        <Notes d={d} id="couple" />
      </section>
    ),
    story: ({ d }) => (
      <section className={wrapA} id="story">
        <h2 className={`${headA} text-center`}>{d.head.story}</h2><p className="mt-2 text-center text-sm text-(--mute)">{d.storyText}</p>
        {d.story.map((event) => (
          <article className="mt-4 flex overflow-hidden rounded-2xl bg-(--tint)" key={event.id}>
            <p className="flex items-center bg-(--a) px-2 text-xs font-black text-(--bg) [writing-mode:vertical-rl]">{event.year}</p>
            <div className="p-4"><p className="font-bold uppercase">{event.title}</p><p className="text-sm text-(--mute)">{event.description}</p>{event.imageUrl && <Pic className="mt-3 aspect-video rounded-lg" src={event.imageUrl} />}</div>
          </article>
        ))}
        <Notes d={d} id="story" />
      </section>
    ),
    countdown: CountdownA,
    details: ({ d }) => (
      <section className={wrapA} id="details">
        <Card title={d.head.details}>
          <p className={headA}>{d.venue}</p><p className="text-sm text-(--mute)">{d.address}</p>
          <dl className="mt-4 grid grid-cols-2 gap-px bg-(--line) text-sm">
            {[["Date", d.day], ["Doors", d.time], ["Day", d.weekday], [d.content.details.dressCodeLabel, d.dressCode || "Anything goes"]].map(([label, value]) => (
              <div className="bg-(--bg) p-3" key={label}><dt className="text-[9px] uppercase tracking-widest text-(--a)">{label}</dt><dd className="font-bold">{value}</dd></div>
            ))}
          </dl>
          <Directions className="mt-4 block rounded-full bg-(--a) py-3 text-sm font-black uppercase text-(--bg)" d={d} />
        </Card>
        <Notes d={d} id="details" />
      </section>
    ),
    invitation: ({ d }) => (
      <section className={wrapA} id="invitation">
        <div className="rounded-2xl border-2 border-dashed border-(--a) p-6 text-center">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-(--a)">Admit one</p>
          <p className="mt-3 text-lg">{d.personal || d.familyLine || "Your name is on the door."}</p>
          {d.guest && <span className="hidden" data-testid="invite-message">{d.personal}</span>}
          <h2 className={`${headA} mt-3`}>{d.title}</h2>
          <p className="mt-2 text-sm">{d.inviteLine}</p><p className="mt-2 font-mono text-sm">{d.day} / {d.venue}</p><p className="mt-3 text-sm text-(--mute)">{d.closing}</p>
        </div>
        <Notes d={d} id="invitation" />
      </section>
    ),
    schedule: ({ d }) => (
      <section className={wrapA} id="schedule">
        {/* A set list taped to the stage floor. */}
        <div className="-rotate-1 bg-[#f7f5ee] p-6 text-[#161616] shadow-xl">
          <h2 className="border-b-2 border-black pb-2 font-mono text-xl font-bold uppercase">{d.scheduleTitle} — set list</h2>
          <ol className="mt-3 font-mono">
            {d.schedule.map((item, index) => <li className="flex gap-3 py-2" key={index}><b>{index + 1}.</b><span className="flex-1 text-lg font-bold uppercase">{item.label}</span><span>{item.time}</span></li>)}
          </ol>
        </div>
      </section>
    ),
    gallery: ({ d }) => (
      <section className="py-8" id="gallery">
        <h2 className={`${headA} text-center`}>{d.galleryTitle}</h2>
        {/* Film strip */}
        <div className="mt-5 flex snap-x gap-2 overflow-x-auto border-y-[14px] border-dotted border-(--fg) bg-black px-4 py-3">
          {d.photos.map((photo, index) => <ZoomPic className="h-64 w-48 shrink-0 snap-center" d={d} key={`${photo}-${index}`} label={`Enlarge photo ${index + 1}`} src={photo} />)}
        </div>
      </section>
    ),
    gift: ({ d }) => (
      <section className={wrapA} id="gift">
        <Card title={d.gift.title}><p className="text-sm">{d.gift.note}</p><GiftBox button="mt-4 rounded-full border-2 border-(--a) px-6 py-2 text-sm font-black uppercase text-(--a)" d={d} panel="rounded-2xl" /></Card>
      </section>
    ),
    wishes: ({ d }) => (
      <section className={wrapA} id="wishes">
        <h2 className={`${headA} mb-4 text-center`}>{d.wishesTitle}</h2>
        <WishWall button="rounded-full bg-(--a) px-6 py-3 text-sm font-black uppercase text-(--bg)" d={d} item="rounded-2xl bg-(--tint) p-4" list="space-y-2" />
      </section>
    ),
  },
  Foot: ({ d }) => (
    <footer className="px-4 py-10 text-center"><Barcode className="mx-auto h-8 w-40" /><p className="mt-2 text-xs uppercase tracking-[0.3em]">{d.title}</p><BackToTop className="mt-4 text-xs font-bold uppercase text-(--a)" d={d} /></footer>
  ),
};

/* ===================== Boarding Reunion: horizontal boarding stubs, itinerary rows, stamp gallery ===================== */

const wrapB = "mx-auto max-w-3xl px-4 py-6";
const headB = "lo-h text-2xl font-bold uppercase tracking-wide";
const fieldLabel = "block text-[9px] uppercase tracking-[0.25em] text-(--mute)";

/** A horizontal ticket: main part, a torn line and a stub. Stacks on phones. */
function Ticket({ tag, children, stub }: { tag: ReactNode; children: React.ReactNode; stub: React.ReactNode }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-(--line) bg-(--bg) shadow-lg sm:flex-row">
      <div className="min-w-0 flex-1">
        <p className="flex justify-between bg-(--a) px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.3em] text-(--bg)"><span>✈ {tag}</span><span>Boarding pass</span></p>
        <div className="p-5">{children}</div>
      </div>
      <div className="flex shrink-0 flex-col items-center justify-center border-t-2 border-dashed border-(--a) bg-(--tint) p-5 text-center sm:w-44 sm:border-l-2 sm:border-t-0">{stub}</div>
    </div>
  );
}

const CountdownB: Block = function CountdownB({ d }) {
  const parts = useCountdown(d.date, d.language);
  return (
    <section className={wrapB} id="countdown">
      {/* Departure board */}
      <div className="rounded-2xl bg-[#14171c] p-5 text-center text-[#f5d76e]">
        <h2 className="font-mono text-xs uppercase tracking-[0.3em]">Departures — {d.head.countdown}</h2>
        <div className="mt-3 grid grid-cols-4 gap-2 font-mono">
          {parts.map((part) => <div key={part.label}><b className="block rounded bg-black py-3 text-3xl tabular-nums sm:text-5xl">{part.value}</b><span className="text-[9px] uppercase">{part.label}</span></div>)}
        </div>
      </div>
      <Notes d={d} id="countdown" />
    </section>
  );
};

export const boardingReunion: Design = {
  page: "pb-20 bg-[linear-gradient(var(--line)_1px,transparent_1px),linear-gradient(90deg,var(--line)_1px,transparent_1px)] [background-size:44px_44px]",
  Nav: ({ items }) => <Tabs bar="mx-auto max-w-3xl rounded-t-2xl bg-(--fg) text-(--bg)" items={items} tab="font-mono text-[10px] uppercase hover:text-(--a)" />,
  blocks: {
    home: ({ d }) => (
      <section className={`${wrapB} pt-10`} id="home">
        <Pic className="hero-rise h-64 w-full rounded-2xl sm:h-96" priority sizes="(max-width: 768px) 100vw, 768px" src={d.cover} />
        <div className="relative -mt-10">
          <Ticket stub={<><span className={fieldLabel}>Gate opens</span><b className="lo-h text-6xl text-(--a)">{d.dayNumber}</b><span className="text-xs uppercase">{d.month} {d.year}</span></>} tag={d.kicker}>
            <h1 className="lo-h break-words text-4xl font-bold uppercase leading-none sm:text-5xl">{d.title}</h1>
            <div className="mt-5 flex items-center gap-3">
              <span className="lo-h text-3xl">THEN</span><span aria-hidden="true" className="flex-1 border-t-2 border-dashed border-(--a)" /><span className="text-(--a)">✈</span><span aria-hidden="true" className="flex-1 border-t-2 border-dashed border-(--a)" /><span className="lo-h text-3xl">NOW</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm font-semibold"><p><span className={fieldLabel}>Time</span>{d.time}</p><p><span className={fieldLabel}>Destination</span>{d.venue}</p></div>
          </Ticket>
        </div>
      </section>
    ),
    couple: ({ d }) => (
      <section className={wrapB} id="couple">
        <Ticket stub={<><span className={fieldLabel}>Help desk</span><span className="text-sm">{d.contact || d.year}</span></>} tag={d.head.couple}>
          {d.people.map((person) => (
            <div className="flex gap-4" key={person.role || person.name}>
              <Pic className="h-24 w-20 shrink-0 rounded-md" src={person.image || d.photos[1]} />
              <div><span className={fieldLabel}>Your captain</span><p className={headB}>{person.name}</p><p className="text-sm">{person.bio || person.sub || d.description}</p></div>
            </div>
          ))}
        </Ticket>
        <Notes d={d} id="couple" />
      </section>
    ),
    story: ({ d }) => (
      <section className={wrapB} id="story">
        <h2 className={headB}>{d.head.story}</h2><p className="text-sm text-(--mute)">{d.storyText}</p>
        {d.story.map((event, index) => (
          <article className="mt-4" key={event.id}>
            <Ticket stub={event.imageUrl ? <Pic className="aspect-square w-32 rotate-3 border-4 border-white" src={event.imageUrl} /> : <b className="lo-h text-4xl text-(--a)">{event.year}</b>} tag={`Leg ${index + 1} · ${event.year}`}>
              <p className={headB}>{event.title}</p><p className="text-sm text-(--mute)">{event.description}</p>
            </Ticket>
          </article>
        ))}
        <Notes d={d} id="story" />
      </section>
    ),
    countdown: CountdownB,
    details: ({ d }) => (
      <section className={wrapB} id="details">
        <Ticket stub={<><Barcode className="h-20 w-full" /><Directions className="mt-3 rounded-full bg-(--a) px-4 py-2 text-xs font-semibold text-(--bg)" d={d} /></>} tag={d.head.details}>
          <div className="grid grid-cols-2 gap-4 font-semibold sm:grid-cols-3">
            <p><span className={fieldLabel}>Date</span>{d.day}</p><p><span className={fieldLabel}>Boarding</span>{d.time}</p><p><span className={fieldLabel}>Day</span>{d.weekday}</p>
            <p className="col-span-2"><span className={fieldLabel}>Destination</span>{d.venue}<br /><small className="font-normal">{d.address}</small></p>
            {d.dressCode && <p><span className={fieldLabel}>{d.content.details.dressCodeLabel}</span>{d.dressCode}</p>}
          </div>
        </Ticket>
        <Notes d={d} id="details" />
      </section>
    ),
    invitation: ({ d }) => (
      <section className={wrapB} id="invitation">
        <Ticket stub={<><span className={fieldLabel}>Seat</span><b className="lo-h text-4xl text-(--a)">1A</b><span className="text-xs">Saved for you</span></>} tag="Passenger">
          <p className="lo-s text-3xl">{d.personal || d.familyLine || "Dear old friend,"}</p>
          {d.guest && <span className="hidden" data-testid="invite-message">{d.personal}</span>}
          <p className="mt-2 text-sm">{d.inviteLine}</p><h2 className={`${headB} mt-2`}>{d.title}</h2><p className="text-sm">{d.day} · {d.venue}</p><p className="mt-3 text-sm text-(--mute)">{d.closing}</p>
        </Ticket>
        <Notes d={d} id="invitation" />
      </section>
    ),
    schedule: ({ d }) => (
      <section className={wrapB} id="schedule">
        <h2 className={headB}>{d.scheduleTitle} · Itinerary</h2>
        <ol className="mt-3 overflow-hidden rounded-2xl border border-(--line) bg-(--bg)">
          {d.schedule.map((item, index) => (
            <li className="grid grid-cols-[5rem_1fr_auto] items-center gap-3 border-b border-(--line) p-4 last:border-0" key={index}>
              <b className="font-mono">{item.time}</b><span>{item.label}</span><span className="rounded bg-(--tint) px-2 py-1 font-mono text-[10px] uppercase text-(--a)">Stop {index + 1}</span>
            </li>
          ))}
        </ol>
      </section>
    ),
    gallery: ({ d }) => (
      <section className={wrapB} id="gallery">
        <h2 className={headB}>{d.galleryTitle}</h2>
        {/* Postage stamps */}
        <div className="mt-4 grid grid-cols-2 gap-5 sm:grid-cols-3">
          {d.photos.map((photo, index) => (
            <div className={`border-[6px] border-dotted border-white bg-white p-1 shadow-md ${index % 2 ? "rotate-3" : "-rotate-2"}`} key={`${photo}-${index}`}>
              <ZoomPic className="aspect-[4/5] w-full" d={d} label={`Enlarge photo ${index + 1}`} src={photo} />
              <p className="pt-1 text-right font-mono text-[10px] text-[#444]">PAR AVION · {d.year}</p>
            </div>
          ))}
        </div>
      </section>
    ),
    gift: ({ d }) => (
      <section className={wrapB} id="gift">
        <Ticket stub={<span className="text-4xl">🎁</span>} tag="Extra baggage"><h2 className={headB}>{d.gift.title}</h2><p className="text-sm">{d.gift.note}</p><GiftBox button="mt-3 rounded-full bg-(--a) px-5 py-2 text-sm text-(--bg)" d={d} panel="!mx-0 rounded-xl border" /></Ticket>
      </section>
    ),
    wishes: ({ d }) => (
      <section className={wrapB} id="wishes">
        <h2 className={`${headB} mb-3`}>{d.wishesTitle}</h2>
        <WishWall button="rounded-full bg-(--a) px-6 py-3 text-sm text-(--bg)" d={d} item="border-l-8 border-(--a) bg-(--bg) p-4 shadow" list="grid gap-3 sm:grid-cols-2" />
      </section>
    ),
  },
  Foot: ({ d }) => (
    <footer className="px-4 py-10 text-center"><p className="font-mono text-xs uppercase tracking-[0.3em]">Have a good flight · {d.title}</p><BackToTop className="mt-4 rounded-full border border-(--a) px-4 py-2 text-xs text-(--a)" d={d} /></footer>
  ),
};
