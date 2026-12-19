"use client";

/** Stories: full-screen panels with a progress-bar menu. Birthday Stories (a) and Festive Stories (b). */
import { useEffect, useState } from "react";
import { BackToTop, Directions, GiftBox, Notes, Pic, useCountdown, WishWall, ZoomPic, type Block, type Design, type Invite, type NavItem } from "./shared";

/** The id of the section in the middle of the screen. */
function useCurrent(items: NavItem[]) {
  const [current, setCurrent] = useState<string>("home");
  const ids = items.map((item) => item.id).join(",");
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => { if (entry.isIntersecting) setCurrent(entry.target.id); }),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    ids.split(",").forEach((id) => { const found = document.getElementById(id); if (found) observer.observe(found); });
    return () => observer.disconnect();
  }, [ids]);
  return current;
}

/* ===================== Birthday Stories: photo-first, sticker captions, polaroids ===================== */

const panelA = "relative flex min-h-[100svh] flex-col justify-center overflow-hidden px-6 py-20";
const sticker = "lo-h inline-block -rotate-2 rounded-2xl bg-(--a) px-4 py-2 text-3xl font-bold text-(--bg) shadow-lg sm:text-4xl";
const bubble = "rounded-[2rem] bg-(--tint) p-6";

function NavA({ items }: { d: Invite; items: NavItem[] }) {
  const current = useCurrent(items);
  const at = items.findIndex((item) => item.id === current);
  return (
    <nav aria-label="Sections" className="fixed inset-x-0 top-0 z-40 flex gap-1 bg-gradient-to-b from-black/45 to-transparent px-3 pb-5 pt-3">
      {items.map((item, index) => (
        <a aria-current={index === at ? "true" : undefined} aria-label={item.label} className="flex-1 py-1.5" href={`#${item.id}`} key={item.id}>
          <span className={`block h-1 rounded-full ${index <= at ? "bg-white" : "bg-white/35"}`} />
          {index === at && <span className="mt-1 block whitespace-nowrap text-[10px] font-semibold text-white">{item.label}</span>}
        </a>
      ))}
    </nav>
  );
}

const CountdownA: Block = function CountdownA({ d }) {
  const parts = useCountdown(d.date, d.language);
  return (
    <section className={`${panelA} items-center bg-(--a) text-center text-(--bg)`} id="countdown">
      <p className="lo-s text-4xl">{d.head.countdown}</p>
      <p className="lo-h mt-4 text-[9rem] font-bold leading-none sm:text-[13rem]">{parts[0].value}</p>
      <p className="text-sm font-semibold uppercase tracking-[0.4em]">days to go</p>
      <div className="mt-10 flex gap-3">
        {parts.slice(1).map((part) => (
          <span className="w-24 rounded-full border-2 border-(--bg) py-3" key={part.label}>
            <b className="lo-h block text-3xl">{part.value}</b><small className="text-[10px] uppercase">{part.label}</small>
          </span>
        ))}
      </div>
      <Notes d={d} id="countdown" />
    </section>
  );
};

export const birthdayStories: Design = {
  page: "",
  Nav: NavA,
  blocks: {
    home: ({ d }) => (
      <section className="relative flex min-h-[100svh] flex-col justify-end overflow-hidden p-6 pb-14 text-white" id="home">
        <Pic className="absolute inset-0" priority sizes="100vw" src={d.cover} />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
        <div className="hero-rise relative mx-auto w-full max-w-2xl">
          <p className={`${sticker} !text-xl`}>{d.kicker}</p>
          <h1 className="lo-h mt-4 break-words text-[2.75rem] font-bold leading-[0.95] sm:text-8xl">{d.title}</h1>
          <p className="mt-5 inline-block rotate-1 rounded-full bg-white px-5 py-2 text-sm font-semibold text-black">{d.day} · {d.time}</p>
        </div>
      </section>
    ),
    couple: ({ d }) => (
      <section className={`${panelA} items-center text-center`} id="couple">
        <p className={sticker}>{d.head.couple}</p>
        <div className="mt-10 flex flex-wrap justify-center gap-8">
          {d.people.map((person) => (
            <figure className="w-64" key={person.role || person.name}>
              <Pic className="mx-auto aspect-square w-52 rounded-full border-8 border-(--a)" src={person.image || d.photos[1]} />
              <figcaption className="mt-4"><b className="lo-h block text-3xl">{person.name}</b><span className="text-sm text-(--mute)">{person.bio || person.sub || d.description}</span></figcaption>
            </figure>
          ))}
        </div>
        {d.contact && <p className="mt-8 rounded-full bg-(--tint) px-5 py-2 text-sm">{d.contact}</p>}
        <Notes d={d} id="couple" />
      </section>
    ),
    story: ({ d }) => (
      <section className={panelA} id="story">
        <p className={`${sticker} self-center`}>{d.head.story}</p>
        {d.storyText && <p className="mx-auto mt-6 max-w-md text-center text-(--mute)">{d.storyText}</p>}
        <div className="mx-auto mt-8 flex w-full max-w-4xl snap-x gap-4 overflow-x-auto pb-4">
          {d.story.map((event) => (
            <article className="relative h-[26rem] w-64 shrink-0 snap-center overflow-hidden rounded-[2rem] text-white" key={event.id}>
              <Pic className="absolute inset-0" src={event.imageUrl} />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-5 pt-16">
                <p className="lo-h text-3xl font-bold">{event.year}</p><p className="font-semibold">{event.title}</p><p className="text-xs opacity-80">{event.description}</p>
              </div>
            </article>
          ))}
        </div>
        <Notes d={d} id="story" />
      </section>
    ),
    countdown: CountdownA,
    details: ({ d }) => (
      <section className={`${panelA} items-center`} id="details">
        <p className={sticker}>{d.head.details}</p>
        <div className="mt-10 grid w-full max-w-md gap-4 text-center">
          <div className={`${bubble} -rotate-1`}><p className="text-xs uppercase tracking-widest text-(--a)">{d.weekday || "Date"}</p><p className="lo-h text-4xl font-bold">{d.day}</p><p>{d.time}</p></div>
          <div className={`${bubble} rotate-1`}><p className="lo-h text-3xl font-bold">{d.venue}</p><p className="text-sm text-(--mute)">{d.address}</p>
            <Directions className="mt-4 inline-block rounded-full bg-(--a) px-6 py-3 text-sm font-semibold text-(--bg)" d={d} /></div>
          {d.dressCode && <div className={`${bubble} -rotate-1`}><p className="text-xs uppercase tracking-widest text-(--a)">{d.content.details.dressCodeLabel}</p><p className="lo-h text-2xl">{d.dressCode}</p></div>}
        </div>
        <Notes d={d} id="details" />
      </section>
    ),
    invitation: ({ d }) => (
      <section className={`${panelA} items-center text-center`} id="invitation">
        <div className="w-full max-w-md rounded-[2.5rem] border-4 border-dashed border-(--a) p-8">
          <p className="lo-s text-4xl text-(--a)">{d.personal || d.familyLine || "You're invited"}</p>
          {d.guest && <span className="hidden" data-testid="invite-message">{d.personal}</span>}
          <h2 className="lo-h mt-5 text-4xl font-bold">{d.title}</h2>
          <p className="mt-4 text-sm">{d.inviteLine}</p>
          <p className="lo-h mt-4 text-2xl">{d.day}</p><p className="text-sm text-(--mute)">{d.venue}</p>
          <p className="mt-6 text-sm">{d.closing}</p>
        </div>
        <Notes d={d} id="invitation" />
      </section>
    ),
    schedule: ({ d }) => (
      <section className={`${panelA} items-center bg-(--tint)`} id="schedule">
        <p className={sticker}>{d.scheduleTitle}</p>
        <ol className="mt-10 w-full max-w-sm space-y-3">
          {d.schedule.map((item, index) => (
            <li className={`flex w-[85%] flex-col rounded-3xl p-4 shadow ${index % 2 ? "ml-auto rounded-br-sm bg-(--a) text-(--bg)" : "rounded-bl-sm bg-(--bg)"}`} key={index}>
              <b className="lo-h text-xl">{item.time}</b><span>{item.label}</span>
            </li>
          ))}
        </ol>
      </section>
    ),
    gallery: ({ d }) => (
      <section className={`${panelA} items-center`} id="gallery">
        <p className={sticker}>{d.galleryTitle}</p>
        <div className="mt-10 grid w-full max-w-3xl grid-cols-2 gap-4 sm:grid-cols-3">
          {d.photos.map((photo, index) => (
            <div className={`bg-white p-2 pb-8 shadow-xl ${["-rotate-3", "rotate-2", "-rotate-1", "rotate-3"][index % 4]}`} key={`${photo}-${index}`}>
              <ZoomPic className="aspect-square w-full" d={d} label={`Enlarge photo ${index + 1}`} src={photo} />
            </div>
          ))}
        </div>
      </section>
    ),
    gift: ({ d }) => (
      <section className={`${panelA} items-center text-center`} id="gift">
        <p className={sticker}>{d.gift.title}</p>
        <p className="mt-6 max-w-sm text-(--mute)">{d.gift.note}</p>
        <GiftBox button="mt-8 rounded-full bg-(--a) px-8 py-4 font-semibold text-(--bg)" d={d} panel="rounded-3xl" />
      </section>
    ),
    wishes: ({ d }) => (
      <section className={`${panelA} items-center`} id="wishes">
        <p className={`${sticker} mb-8`}>{d.wishesTitle}</p>
        <div className="w-full max-w-md">
          <WishWall button="rounded-full bg-(--a) px-6 py-3 text-sm font-semibold text-(--bg)" d={d} item="rounded-3xl rounded-bl-sm bg-(--tint) p-4" list="space-y-3" />
        </div>
      </section>
    ),
  },
  Foot: ({ d }) => (
    <footer className="bg-(--a) px-6 py-12 text-center text-(--bg)">
      <p className="lo-s text-4xl">See you there!</p><p className="lo-h mt-2 text-xl">{d.title}</p>
      <BackToTop className="mt-6 rounded-full border-2 border-(--bg) px-5 py-2 text-xs font-semibold" d={d} />
    </footer>
  ),
};

/* ===================== Festive Stories: framed windows, centred cards, advent countdown ===================== */

const panelB = "relative flex min-h-[100svh] flex-col items-center justify-center p-4 py-16 text-center";
const pane = "w-full max-w-lg rounded-t-[12rem] rounded-b-2xl border-2 border-(--a) p-2";
const inner = "rounded-t-[11.5rem] rounded-b-xl border border-(--line) bg-(--tint) px-6 pb-10 pt-20";
const titleB = "lo-h text-4xl sm:text-5xl";

/** A framed window holding one story panel. */
function Pane({ children }: { children: React.ReactNode }) {
  return <div className={pane}><div className={inner}>{children}</div></div>;
}

function NavB({ items }: { d: Invite; items: NavItem[] }) {
  const current = useCurrent(items);
  return (
    <nav aria-label="Sections" className="fixed left-1/2 top-3 z-40 flex -translate-x-1/2 gap-1 rounded-full border border-(--a) bg-(--bg) px-3 py-1 shadow-lg">
      {items.map((item) => (
        <a aria-label={item.label} className="flex h-7 w-6 items-center justify-center" href={`#${item.id}`} key={item.id}>
          <span className={`block rotate-45 border border-(--a) ${current === item.id ? "h-3 w-3 bg-(--a)" : "h-2 w-2"}`} />
        </a>
      ))}
    </nav>
  );
}

const CountdownB: Block = function CountdownB({ d }) {
  const parts = useCountdown(d.date, d.language);
  return (
    <section className={panelB} id="countdown">
      <h2 className={titleB}>{d.head.countdown}</h2>
      <div className="mt-10 grid w-full max-w-sm grid-cols-2 gap-3">
        {parts.map((part, index) => (
          <div className={`flex aspect-square flex-col items-center justify-center rounded-lg border-2 border-(--a) ${index % 3 ? "bg-(--tint)" : "bg-(--a) text-(--bg)"}`} key={part.label}>
            <span className="text-xs">No. {index + 1}</span><b className="lo-h text-5xl">{part.value}</b><span className="text-[10px] uppercase tracking-[0.3em]">{part.label}</span>
          </div>
        ))}
      </div>
      <Notes d={d} id="countdown" />
    </section>
  );
};

export const festiveStories: Design = {
  page: "",
  Nav: NavB,
  blocks: {
    home: ({ d }) => (
      <section className={panelB} id="home">
        <div className={`${pane} hero-rise`}>
          <div className="relative overflow-hidden rounded-t-[11.5rem] rounded-b-xl">
            <Pic className="aspect-[3/4] max-h-[62svh] w-full" priority src={d.cover} />
            {/* Window bars */}
            <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-1.5 -translate-x-1/2 bg-(--bg)/80" />
            <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-1.5 bg-(--bg)/80" />
          </div>
          <div className="px-3 py-6">
            <p className="text-[11px] uppercase tracking-[0.4em] text-(--a)">{d.kicker}</p>
            <h1 className="lo-h mt-3 break-words text-4xl leading-tight sm:text-5xl">{d.title}</h1>
            <p className="lo-s mt-2 text-2xl text-(--a)">{d.day}</p>
          </div>
        </div>
      </section>
    ),
    couple: ({ d }) => (
      <section className={panelB} id="couple">
        <Pane>
          <h2 className={titleB}>{d.head.couple}</h2>
          {d.people.map((person) => (
            <div className="mt-8" key={person.role || person.name}>
              <Pic className="mx-auto h-36 w-28 rounded-t-full border-2 border-(--a)" src={person.image || d.photos[1]} />
              <p className="lo-h mt-3 text-2xl">{person.name}</p><p className="text-sm text-(--mute)">{person.bio || person.sub || d.description}</p>
            </div>
          ))}
          {d.contact && <p className="mt-6 text-sm">{d.contact}</p>}
        </Pane>
        <Notes d={d} id="couple" />
      </section>
    ),
    story: ({ d }) => (
      <section className={panelB} id="story">
        <h2 className={titleB}>{d.head.story}</h2>
        {d.storyText && <p className="mt-4 max-w-md text-(--mute)">{d.storyText}</p>}
        <div className="mt-8 grid max-w-3xl gap-4 sm:grid-cols-3">
          {d.story.map((event) => (
            <article className="rounded-t-full border border-(--a) p-3 pb-5" key={event.id}>
              <Pic className="aspect-[3/4] rounded-t-full" src={event.imageUrl} />
              <p className="lo-s mt-3 text-2xl text-(--a)">{event.year}</p><p className="font-semibold">{event.title}</p><p className="text-xs text-(--mute)">{event.description}</p>
            </article>
          ))}
        </div>
        <Notes d={d} id="story" />
      </section>
    ),
    countdown: CountdownB,
    details: ({ d }) => (
      <section className={panelB} id="details">
        <Pane>
          <h2 className={titleB}>{d.head.details}</h2>
          <p className="lo-h mt-8 text-7xl text-(--a)">{d.dayNumber}</p><p>{d.weekday}, {d.month} {d.year}</p><p className="text-sm">{d.time}</p>
          <p aria-hidden="true" className="my-6 tracking-[0.8em] text-(--a)">✦ ✦ ✦</p>
          <p className="lo-h text-2xl">{d.venue}</p><p className="text-sm text-(--mute)">{d.address}</p>
          {d.dressCode && <p className="mt-4 text-sm">{d.content.details.dressCodeLabel}: {d.dressCode}</p>}
          <Directions className="mt-6 inline-block border-2 border-(--a) px-6 py-3 text-sm" d={d} />
        </Pane>
        <Notes d={d} id="details" />
      </section>
    ),
    invitation: ({ d }) => (
      <section className={panelB} id="invitation">
        <div className="w-full max-w-md border-y-4 border-double border-(--a) py-12">
          <p aria-hidden="true" className="text-3xl text-(--a)">❄</p>
          <p className="lo-s mt-4 text-3xl">{d.personal || d.familyLine || "With warm wishes"}</p>
          {d.guest && <span className="hidden" data-testid="invite-message">{d.personal}</span>}
          <p className="mt-5 text-sm uppercase tracking-[0.3em]">{d.inviteLine}</p>
          <h2 className="lo-h mt-4 text-4xl">{d.title}</h2>
          <p className="mt-4">{d.day} · {d.venue}</p><p className="mt-5 text-sm text-(--mute)">{d.closing}</p>
        </div>
        <Notes d={d} id="invitation" />
      </section>
    ),
    schedule: ({ d }) => (
      <section className={panelB} id="schedule">
        <Pane>
          <h2 className={titleB}>{d.scheduleTitle}</h2>
          <ol className="mt-8">
            {d.schedule.map((item, index) => (
              <li className="border-b border-dotted border-(--a) py-4 last:border-0" key={index}><span className="lo-s block text-2xl text-(--a)">{item.time}</span>{item.label}</li>
            ))}
          </ol>
        </Pane>
      </section>
    ),
    gallery: ({ d }) => (
      <section className={panelB} id="gallery">
        <h2 className={titleB}>{d.galleryTitle}</h2>
        <div className="mt-10 grid w-full max-w-3xl grid-cols-2 gap-4 sm:grid-cols-3">
          {d.photos.map((photo, index) => (
            <div className="rounded-full border-2 border-(--a) p-1.5" key={`${photo}-${index}`}>
              <ZoomPic className="aspect-square w-full overflow-hidden rounded-full" d={d} label={`Enlarge photo ${index + 1}`} src={photo} />
            </div>
          ))}
        </div>
      </section>
    ),
    gift: ({ d }) => (
      <section className={panelB} id="gift">
        <Pane>
          <h2 className={titleB}>{d.gift.title}</h2>
          <p className="mt-4 text-sm text-(--mute)">{d.gift.note}</p>
          <GiftBox button="mt-6 border-2 border-(--a) bg-(--a) px-7 py-3 text-sm text-(--bg)" d={d} panel="rounded-xl" />
        </Pane>
      </section>
    ),
    wishes: ({ d }) => (
      <section className={panelB} id="wishes">
        <h2 className={`${titleB} mb-8`}>{d.wishesTitle}</h2>
        <div className="w-full max-w-md">
          <WishWall button="bg-(--a) px-6 py-3 text-sm text-(--bg)" d={d} item="border-4 border-double border-(--a) p-4" list="space-y-3" />
        </div>
      </section>
    ),
  },
  Foot: ({ d }) => (
    <footer className="border-t-4 border-double border-(--a) px-6 py-12 text-center">
      <p className="lo-s text-3xl text-(--a)">Season&apos;s greetings</p><p className="lo-h mt-2">{d.title}</p>
      <BackToTop className="mt-6 text-xs underline underline-offset-4" d={d} />
    </footer>
  ),
};
