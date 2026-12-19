"use client";

/** Bento: tile grids with a floating pill menu. Keepsake Grid (a) and Launch Board (b). */
import type { ReactNode } from "react";
import { BackToTop, Directions, GiftBox, Notes, Pic, useCountdown, WishWall, ZoomPic, type Block, type Design } from "./shared";

/* ===================== Keepsake Grid: uneven scrapbook tiles and taped photos ===================== */

const wrapA = "mx-auto max-w-4xl px-4 py-8";
const gridA = "grid grid-cols-2 gap-3 sm:grid-cols-6";
const tileA = "rounded-3xl bg-(--tint) p-5 shadow-sm";
const headA = "lo-s text-4xl text-(--a)";

/** A strip of sticky tape across the top of a scrap. */
function Tape() {
  return <span aria-hidden="true" className="absolute -top-3 left-1/2 z-10 h-6 w-20 -translate-x-1/2 -rotate-3 bg-(--a)/45" />;
}

const CountdownA: Block = function CountdownA({ d }) {
  const parts = useCountdown(d.date, d.language);
  return (
    <section className={wrapA} id="countdown">
      <h2 className={`${headA} mb-4`}>{d.head.countdown}</h2>
      <div className="grid grid-cols-4 gap-2">
        {parts.map((part, index) => (
          <div className={`relative bg-white px-1 py-5 text-center text-[#222] shadow-md ${index % 2 ? "rotate-2" : "-rotate-2"}`} key={part.label}>
            <b className="lo-h block text-3xl sm:text-5xl">{part.value}</b><span className="lo-s text-lg">{part.label}</span>
          </div>
        ))}
      </div>
      <Notes d={d} id="countdown" />
    </section>
  );
};

export const keepsakeGrid: Design = {
  page: "pb-24 bg-[radial-gradient(var(--line)_1px,transparent_1px)] [background-size:22px_22px]",
  Nav: ({ items }) => (
    <nav aria-label="Sections" className="fixed inset-x-3 bottom-4 z-40 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] gap-1 overflow-x-auto rounded-full bg-(--fg) p-1.5 text-(--bg) shadow-xl">
      {items.map((item) => <a className="whitespace-nowrap rounded-full px-3 py-2 text-xs hover:bg-(--a)" href={`#${item.id}`} key={item.id}>{item.label}</a>)}
    </nav>
  ),
  blocks: {
    home: ({ d }) => (
      <section className={`${wrapA} pt-10`} id="home">
        <div className={`${gridA} hero-rise auto-rows-[7rem]`}>
          <div className={`${tileA} col-span-2 row-span-2 flex flex-col justify-end sm:col-span-4`}>
            <p className="lo-s text-2xl text-(--a)">{d.kicker}</p>
            <h1 className="lo-h break-words text-4xl font-bold leading-none sm:text-6xl">{d.title}</h1>
          </div>
          <div className="relative col-span-1 row-span-3 rotate-2 bg-white p-2 pb-8 shadow-lg sm:col-span-2"><Tape /><Pic className="h-full w-full" priority src={d.cover} /></div>
          <div className="col-span-1 row-span-2 flex flex-col items-center justify-center rounded-3xl bg-(--a) text-(--bg) sm:col-span-2">
            <b className="lo-h text-6xl">{d.dayNumber}</b><span className="text-sm uppercase">{d.month}</span><span className="text-xs">{d.year}</span>
          </div>
          <div className={`${tileA} col-span-1 flex flex-col justify-center !rounded-full text-center`}><span className="lo-h text-xl">{d.time}</span></div>
          <div className="relative col-span-2 row-span-2 -rotate-1 bg-white p-2 shadow-lg sm:col-span-2"><Tape /><Pic className="h-full w-full" src={d.photos[1]} /></div>
        </div>
      </section>
    ),
    couple: ({ d }) => (
      <section className={wrapA} id="couple">
        <h2 className={`${headA} mb-4`}>{d.head.couple}</h2>
        <div className={gridA}>
          {d.people.map((person) => (
            <div className={`${tileA} col-span-2 flex items-center gap-4 sm:col-span-3`} key={person.role || person.name}>
              <Pic className="h-24 w-24 shrink-0 rotate-[-4deg] border-4 border-white shadow" src={person.image || d.photos[2]} />
              <div><p className="lo-h text-2xl font-bold">{person.name}</p><p className="text-sm text-(--mute)">{person.bio || person.sub || d.description}</p></div>
            </div>
          ))}
          {d.contact && <p className={`${tileA} col-span-2 sm:col-span-3`}>{d.contact}</p>}
        </div>
        <Notes d={d} id="couple" />
      </section>
    ),
    story: ({ d }) => (
      <section className={wrapA} id="story">
        <h2 className={headA}>{d.head.story}</h2>
        <p className="mt-1 text-sm text-(--mute)">{d.storyText}</p>
        <div className="mt-6 columns-1 gap-4 sm:columns-2">
          {d.story.map((event, index) => (
            <article className={`relative mb-6 break-inside-avoid bg-white p-3 text-[#222] shadow-lg ${index % 2 ? "rotate-1" : "-rotate-1"}`} key={event.id}>
              <Tape />
              {event.imageUrl && <Pic className={index % 2 ? "aspect-square" : "aspect-[4/3]"} src={event.imageUrl} />}
              <p className="lo-s mt-2 text-3xl">{event.year} · {event.title}</p><p className="text-sm">{event.description}</p>
            </article>
          ))}
        </div>
        <Notes d={d} id="story" />
      </section>
    ),
    countdown: CountdownA,
    details: ({ d }) => (
      <section className={wrapA} id="details">
        <div className={gridA}>
          <div className={`${tileA} col-span-2 sm:col-span-4`}>
            <h2 className={headA}>{d.head.details}</h2><p className="lo-h text-3xl font-bold">{d.venue}</p><p className="text-sm text-(--mute)">{d.address}</p>
            <Directions className="mt-3 inline-block rounded-full bg-(--fg) px-5 py-2 text-sm text-(--bg)" d={d} />
          </div>
          <div className="col-span-2 rounded-3xl border-2 border-dashed border-(--a) p-5 sm:col-span-2"><h2 className={headA}>{d.content.details.dateLabel}</h2><p>{d.weekday}</p><p className="lo-h text-xl">{d.day}</p><p>{d.time}</p></div>
          {d.dressCode && <div className="col-span-2 rounded-full bg-(--a) px-6 py-4 text-center text-(--bg) sm:col-span-6">{d.content.details.dressCodeLabel}: <b>{d.dressCode}</b></div>}
        </div>
        <Notes d={d} id="details" />
      </section>
    ),
    invitation: ({ d }) => (
      <section className={wrapA} id="invitation">
        <div className="relative mx-auto max-w-lg -rotate-1 bg-white px-6 py-12 text-center text-[#222] shadow-2xl [background-image:repeating-linear-gradient(transparent_0_31px,#e7e2da_31px_32px)]">
          <Tape />
          <p className="lo-s text-3xl leading-8">{d.personal || d.familyLine || "Dear friend,"}</p>
          {d.guest && <span className="hidden" data-testid="invite-message">{d.personal}</span>}
          <p className="mt-4 text-sm leading-8">{d.inviteLine}</p>
          <h2 className="lo-h text-4xl font-bold leading-10">{d.title}</h2>
          <p className="leading-8">{d.day} · {d.venue}</p><p className="lo-s text-2xl leading-8">{d.closing}</p>
        </div>
        <Notes d={d} id="invitation" />
      </section>
    ),
    schedule: ({ d }) => (
      <section className={wrapA} id="schedule">
        <h2 className={`${headA} mb-4`}>{d.scheduleTitle}</h2>
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {d.schedule.map((item, index) => (
            <li className={`rounded-3xl p-4 ${index % 3 === 0 ? "bg-(--a) text-(--bg)" : "bg-(--tint)"}`} key={index}><b className="lo-h block text-2xl">{item.time}</b><span className="text-sm">{item.label}</span></li>
          ))}
        </ol>
      </section>
    ),
    gallery: ({ d }) => (
      <section className={wrapA} id="gallery">
        <h2 className={`${headA} mb-6`}>{d.galleryTitle}</h2>
        <div className="grid grid-flow-dense auto-rows-[8rem] grid-cols-2 gap-3 sm:grid-cols-4">
          {d.photos.map((photo, index) => (
            <div className={`bg-white p-1.5 shadow-md ${index % 5 === 0 ? "col-span-2 row-span-2" : index % 5 === 3 ? "row-span-2 rotate-1" : "-rotate-1"}`} key={`${photo}-${index}`}>
              <ZoomPic className="h-full w-full" d={d} label={`Enlarge photo ${index + 1}`} src={photo} />
            </div>
          ))}
        </div>
      </section>
    ),
    gift: ({ d }) => (
      <section className={`${wrapA} text-center`} id="gift">
        <div className="mx-auto max-w-md rounded-3xl border-2 border-dashed border-(--a) p-8">
          <h2 className={headA}>{d.gift.title}</h2><p className="mt-2 text-sm text-(--mute)">{d.gift.note}</p>
          <GiftBox button="mt-5 rounded-full bg-(--a) px-6 py-3 text-sm text-(--bg)" d={d} panel="rotate-1 shadow-lg" />
        </div>
      </section>
    ),
    wishes: ({ d }) => (
      <section className={wrapA} id="wishes">
        <h2 className={`${headA} mb-4`}>{d.wishesTitle}</h2>
        <WishWall button="rounded-full bg-(--a) px-6 py-3 text-sm text-(--bg)" d={d} item="mb-3 break-inside-avoid rounded-sm bg-(--tint) p-4 shadow odd:-rotate-1 even:rotate-1" list="columns-2 gap-3" />
      </section>
    ),
  },
  Foot: ({ d }) => (
    <footer className="px-6 py-10 text-center"><p className="lo-s text-3xl text-(--a)">{d.title}</p><BackToTop className="mt-4 rounded-full border border-(--line) px-4 py-2 text-xs" d={d} /></footer>
  ),
};

/* ===================== Launch Board: strict dashboard grid, spec tiles, agenda table ===================== */

const wrapB = "mx-auto max-w-5xl px-4 py-3";
const boardB = "grid gap-px border border-(--line) bg-(--line)";
const cellB = "bg-(--bg) p-5";
const labelB = "font-mono text-[11px] uppercase tracking-[0.2em] text-(--a)";
const headB = "lo-h text-2xl font-semibold tracking-tight";

/** A tile's header row: name on the left, status light on the right. */
function Bar({ title, code }: { title: ReactNode; code: string }) {
  return (
    <div className="flex items-center justify-between border border-b-0 border-(--line) bg-(--tint) px-5 py-3">
      <h2 className={headB}>{title}</h2>
      <span className={`${labelB} flex items-center gap-2`}><i className="h-2 w-2 bg-(--a)" />{code}</span>
    </div>
  );
}

const CountdownB: Block = function CountdownB({ d }) {
  const parts = useCountdown(d.date, d.language);
  return (
    <section className={wrapB} id="countdown">
      <Bar code="T-minus" title={d.head.countdown} />
      <div className={`${boardB} grid-cols-4`}>
        {parts.map((part) => (
          <div className={cellB} key={part.label}><b className="block font-mono text-2xl tabular-nums sm:text-5xl">{part.value}</b><span className={`${labelB} !text-[9px]`}>{part.label}</span></div>
        ))}
      </div>
      <Notes d={d} id="countdown" />
    </section>
  );
};

export const launchBoard: Design = {
  page: "pt-16",
  Nav: ({ d, items }) => (
    <nav aria-label="Sections" className="fixed inset-x-3 top-3 z-40 mx-auto flex max-w-5xl items-center gap-4 rounded-full border border-(--line) bg-(--bg)/90 py-1.5 pl-4 pr-2 backdrop-blur">
      <span className="hidden truncate text-sm font-semibold sm:block">{d.title}</span>
      <div className="ml-auto flex gap-1 overflow-x-auto">
        {items.map((item) => <a className="whitespace-nowrap rounded-full px-3 py-1.5 font-mono text-[11px] uppercase hover:bg-(--a) hover:text-(--bg)" href={`#${item.id}`} key={item.id}>{item.label}</a>)}
      </div>
    </nav>
  ),
  blocks: {
    home: ({ d }) => (
      <section className={wrapB} id="home">
        <div className={`${boardB} hero-rise sm:grid-cols-4`}>
          <div className={`${cellB} flex min-h-64 flex-col justify-between sm:col-span-3`}>
            <span className={labelB}>● {d.kicker}</span>
            <h1 className="lo-h mt-10 break-words text-5xl font-bold leading-none tracking-tighter sm:text-7xl">{d.title}</h1>
          </div>
          <div className="flex flex-col justify-center bg-(--a) p-5 text-(--bg)"><span className="font-mono text-xs uppercase">{d.month} {d.year}</span><b className="lo-h text-8xl leading-none">{d.dayNumber}</b></div>
          <div className={cellB}><span className={labelB}>Start</span><p className={headB}>{d.time}</p></div>
          <div className={`${cellB} sm:col-span-3`}><span className={labelB}>Location</span><p className={headB}>{d.venue}</p></div>
          {d.cover && <Pic className="h-56 sm:col-span-4 sm:h-80" priority sizes="100vw" src={d.cover} />}
        </div>
      </section>
    ),
    couple: ({ d }) => (
      <section className={wrapB} id="couple">
        <Bar code="Host" title={d.head.couple} />
        <div className={`${boardB} sm:grid-cols-[2fr_1fr]`}>
          {d.people.map((person) => (
            <div className={`${cellB} flex gap-4`} key={person.role || person.name}>
              {person.image && <Pic className="h-20 w-20 shrink-0" src={person.image} />}
              <div><p className={headB}>{person.name}</p><p className="text-sm text-(--mute)">{person.bio || person.sub || d.description}</p></div>
            </div>
          ))}
          <div className={cellB}><span className={labelB}>Contact</span><p className="text-sm">{d.contact || "Reply from your invitation link"}</p></div>
        </div>
        <Notes d={d} id="couple" />
      </section>
    ),
    story: ({ d }) => (
      <section className={wrapB} id="story">
        <Bar code="Roadmap" title={d.head.story} />
        <div className={`${boardB} sm:grid-cols-3`}>
          {d.storyText && <p className={`${cellB} sm:col-span-3`}>{d.storyText}</p>}
          {d.story.map((event, index) => (
            <article className={cellB} key={event.id}>
              <span className={labelB}>v{index + 1}.0 · {event.year}</span><p className="mt-2 font-semibold">{event.title}</p><p className="text-sm text-(--mute)">{event.description}</p>
              {event.imageUrl && <Pic className="mt-3 aspect-video" src={event.imageUrl} />}
            </article>
          ))}
        </div>
        <Notes d={d} id="story" />
      </section>
    ),
    countdown: CountdownB,
    details: ({ d }) => (
      <section className={wrapB} id="details">
        <Bar code="Spec sheet" title={d.head.details} />
        <dl className={`${boardB} sm:grid-cols-2`}>
          {[[d.content.details.dateLabel, `${d.weekday} ${d.day}`], [d.content.details.timeLabel, d.time], [d.content.details.venueLabel, d.venue], ["Address", d.address], ...(d.dressCode ? [[d.content.details.dressCodeLabel, d.dressCode]] : [])].map(([label, value]) => (
            <div className={cellB} key={label}><dt className={labelB}>{label}</dt><dd className="mt-1 text-lg font-medium">{value}</dd></div>
          ))}
          {d.mapsUrl && <div className={cellB}><Directions className="inline-block bg-(--a) px-5 py-3 font-mono text-xs uppercase text-(--bg)" d={d} /></div>}
        </dl>
        <Notes d={d} id="details" />
      </section>
    ),
    invitation: ({ d }) => (
      <section className={wrapB} id="invitation">
        <div className="border-2 border-(--a) p-8 sm:p-14">
          <span className={labelB}>Access granted</span>
          <p className="mt-4 text-xl">{d.personal || d.familyLine || "You are on the list."}</p>
          {d.guest && <span className="hidden" data-testid="invite-message">{d.personal}</span>}
          <h2 className="lo-h mt-4 text-4xl font-bold tracking-tighter sm:text-6xl">{d.title}</h2>
          <p className="mt-4 font-mono text-sm">{d.day} / {d.time} / {d.venue}</p><p className="mt-4 text-sm text-(--mute)">{d.closing}</p>
        </div>
        <Notes d={d} id="invitation" />
      </section>
    ),
    schedule: ({ d }) => (
      <section className={wrapB} id="schedule">
        <Bar code={`${d.schedule.length} items`} title={d.scheduleTitle} />
        <table className="w-full border border-(--line) text-left text-sm">
          <thead><tr className={labelB}><th className="border-b border-(--line) p-3">#</th><th className="border-b border-(--line) p-3">Time</th><th className="border-b border-(--line) p-3">Session</th></tr></thead>
          <tbody>
            {d.schedule.map((item, index) => (
              <tr className="odd:bg-(--tint)" key={index}><td className="p-3 font-mono">{String(index + 1).padStart(2, "0")}</td><td className="p-3 font-mono">{item.time}</td><td className="p-3">{item.label}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    ),
    gallery: ({ d }) => (
      <section className={wrapB} id="gallery">
        <Bar code="Media" title={d.galleryTitle} />
        <div className={`${boardB} grid-cols-2 sm:grid-cols-3`}>
          {d.photos.map((photo, index) => <ZoomPic className="aspect-video w-full" d={d} key={`${photo}-${index}`} label={`Enlarge photo ${index + 1}`} src={photo} />)}
        </div>
      </section>
    ),
    gift: ({ d }) => (
      <section className={wrapB} id="gift">
        <Bar code="Optional" title={d.gift.title} />
        <div className="border border-(--line) p-5"><p className="text-sm text-(--mute)">{d.gift.note}</p><GiftBox button="mt-4 border border-(--a) px-5 py-2 font-mono text-xs uppercase text-(--a)" d={d} panel="!mx-0 border" /></div>
      </section>
    ),
    wishes: ({ d }) => (
      <section className={wrapB} id="wishes">
        <Bar code="Feed" title={d.wishesTitle} />
        <div className="border border-(--line) p-5"><WishWall button="bg-(--a) px-5 py-3 font-mono text-xs uppercase text-(--bg)" d={d} item="border-l-2 border-(--a) bg-(--tint) p-3" list="grid gap-2 sm:grid-cols-2" /></div>
      </section>
    ),
  },
  Foot: ({ d }) => (
    <footer className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-8 font-mono text-xs uppercase">
      <span>{d.title} · {d.year}</span><BackToTop className="border border-(--line) px-4 py-2" d={d} />
    </footer>
  ),
};
