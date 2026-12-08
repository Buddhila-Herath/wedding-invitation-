"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export default function Gallery({ title, photos }: { title: string; photos: string[] }) {
  const shown = photos.filter(Boolean);
  const count = shown.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const dragStart = useRef<number | null>(null);
  const active = count ? ((index % count) + count) % count : 0;

  useEffect(() => {
    if (count < 2 || paused || zoomed || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((current) => current + 1), 3500);
    return () => window.clearInterval(timer);
  }, [count, paused, zoomed]);

  useEffect(() => {
    if (zoomed) dialog.current?.showModal();
  }, [zoomed]);

  if (!count) return null;
  const arrow = "absolute top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm";

  return (
    <section id="gallery" aria-label={title} className="overflow-hidden bg-[color:var(--w-bg-alt,#F6F2EB)] py-20">
      <h2 className="px-5 text-center font-(family-name:--font-cormorant) text-4xl text-[color:var(--w-text,#222222)] md:text-5xl">{title}</h2>
      <div
        className="relative mx-auto mt-10 h-[min(112vw,28rem)] max-w-5xl touch-pan-y select-none [perspective:1200px]"
        onPointerEnter={(event) => { if (event.pointerType === "mouse") setPaused(true); }}
        onPointerLeave={() => setPaused(false)}
        onPointerDown={(event) => { dragStart.current = event.clientX; }}
        onPointerUp={(event) => {
          const moved = dragStart.current === null ? 0 : event.clientX - dragStart.current;
          dragStart.current = null;
          if (Math.abs(moved) > 40) setIndex(index - Math.sign(moved));
        }}
      >
        {shown.map((photo, position) => {
          // Shortest way round the loop, so photos slide in from the nearer side.
          let offset = position - active;
          if (offset > count / 2) offset -= count;
          if (offset < -count / 2) offset += count;
          const distance = Math.abs(offset);
          return (
            <button
              aria-label={offset ? `Show photo ${position + 1}` : `Enlarge photo ${position + 1}`}
              className="absolute left-1/2 top-0 h-full w-[min(68vw,20rem)] overflow-hidden rounded-2xl shadow-2xl transition-all duration-700 ease-out"
              key={`${photo}-${position}`}
              onClick={() => (offset ? setIndex(index + offset) : setZoomed(true))}
              style={{
                transform: `translateX(calc(-50% + ${offset * 56}%)) rotateY(${-Math.sign(offset) * 38}deg) scale(${1 - Math.min(distance, 3) * 0.14})`,
                zIndex: 10 - distance,
                opacity: distance > 2 ? 0 : 1 - distance * 0.22,
                pointerEvents: distance > 2 ? "none" : "auto",
              }}
              tabIndex={distance > 1 ? -1 : 0}
              type="button"
            >
              <Image alt="" className="object-cover" draggable={false} fill sizes="(max-width: 640px) 68vw, 320px" src={photo} unoptimized={photo.startsWith("https://")} />
            </button>
          );
        })}
        {count > 1 && (
          <>
            <button aria-label="Previous photo" className={`${arrow} left-3`} onClick={() => setIndex(index - 1)} type="button"><ChevronLeft size={20} /></button>
            <button aria-label="Next photo" className={`${arrow} right-3`} onClick={() => setIndex(index + 1)} type="button"><ChevronRight size={20} /></button>
          </>
        )}
      </div>
      <p className="mt-5 text-center font-(family-name:--font-montserrat) text-xs tracking-widest text-[color:var(--w-muted,#777777)]">{active + 1} / {count}</p>

      {zoomed && (
        <dialog aria-label="Photo" className="m-auto h-[90vh] w-[94vw] bg-transparent backdrop:bg-black/90" onClose={() => setZoomed(false)} ref={dialog}>
          <button aria-label="Close photo" className="absolute right-2 top-2 z-10 rounded-full bg-white p-2 text-black" onClick={() => dialog.current?.close()} type="button"><X size={18} /></button>
          <Image alt="" className="object-contain" fill sizes="94vw" src={shown[active]} unoptimized={shown[active].startsWith("https://")} />
        </dialog>
      )}
    </section>
  );
}
