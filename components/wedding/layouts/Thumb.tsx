import type { ReactNode } from "react";
import Image from "next/image";
import { samplePhotos } from "@/lib/wedding/samples";
import type { PageLayout, PageVariant } from "@/lib/wedding/style";

const box = (className: string, children?: ReactNode) => <span className={`absolute ${className}`}>{children}</span>;

/** A small drawing of each page design for the gallery card. */
export default function LayoutThumb({ layout, variant, title, kind, category }: { layout: PageLayout; variant: PageVariant; title: string; kind: string; category?: string }) {
  const photos = samplePhotos(category);
  /** A sample photo filling a box of the drawing. */
  const photo = (className: string, number: number) => (
    <span className={`absolute overflow-hidden ${className}`}>
      <span className="relative block h-full w-full overflow-hidden"><Image alt="" className="object-cover" fill sizes="200px" src={photos[number - 1]} /></span>
    </span>
  );
  const a = "bg-[color:var(--w-accent,#b89546)]";
  const edge = "border-[color:var(--w-accent,#b89546)]";
  const soft = "bg-[color:color-mix(in_srgb,var(--w-accent,#b89546)_25%,transparent)]";
  const name = (className: string) => <span className={`absolute z-10 font-(family-name:--font-cormorant) leading-tight ${className}`}>{title}</span>;
  const tag = (className: string) => <span className={`absolute z-10 text-[8px] uppercase tracking-[0.25em] ${className}`}>{kind}</span>;
  const art: Record<`${PageLayout}-${PageVariant}`, ReactNode> = {
    "stories-a": <>{[0, 1, 2, 3].map((i) => <span className={`absolute top-[4%] h-1 w-[21%] rounded-full ${i ? soft : a}`} key={i} style={{ left: `${5 + i * 23}%` }} />)}{photo("inset-x-[6%] top-[9%] h-[55%] rounded-3xl", 3)}{box(`left-[14%] top-[56%] -rotate-6 rounded-xl px-3 py-1 text-[10px] text-[color:var(--w-bg,#fff)] ${a}`, kind)}{name("inset-x-[8%] top-[68%] text-xl font-bold")}</>,
    "stories-b": <>{box(`inset-x-[9%] inset-y-[6%] rounded-t-full rounded-b-xl border-2 ${edge}`)}{photo("inset-x-[17%] top-[12%] h-[45%] rounded-t-full", 2)}{box("left-1/2 top-[12%] h-[45%] w-1 -translate-x-1/2 bg-[color:var(--w-bg,#fff)]")}{name("inset-x-[14%] top-[63%] text-center text-lg")}{tag("inset-x-0 bottom-[12%] text-center")}</>,
    "bento-a": <>{box(`left-[6%] top-[6%] h-[24%] w-[55%] rounded-xl ${soft}`)}{photo("right-[6%] top-[8%] h-[32%] w-[30%] rotate-6 border-4 border-white shadow", 1)}{box(`left-[6%] top-[33%] h-[20%] w-[35%] rounded-xl ${a}`)}{photo("left-[44%] top-[44%] h-[22%] w-[48%] -rotate-3 border-4 border-white shadow", 4)}{name("inset-x-[8%] top-[72%] text-lg font-bold")}{tag("inset-x-[8%] top-[11%]")}</>,
    "bento-b": <>{box(`inset-x-[6%] top-[6%] h-[34%] border ${edge}`)}{name("left-[11%] top-[20%] w-[78%] text-base font-bold")}{box(`left-[6%] top-[42%] h-[18%] w-[43%] ${a}`)}{box(`right-[6%] top-[42%] h-[18%] w-[43%] border ${edge}`)}{[0, 1, 2, 3].map((i) => <span className={`absolute inset-x-[6%] h-[5%] ${i % 2 ? "" : soft}`} key={i} style={{ top: `${64 + i * 7}%` }} />)}{tag("left-[11%] top-[11%]")}</>,
    "poster-a": <>{box("inset-x-0 top-[5%] h-[6%] bg-[color:var(--w-text,#222)]")}{name("inset-x-[5%] top-[14%] break-words text-3xl font-extrabold uppercase !leading-[0.85] tracking-tighter text-[color:var(--w-accent,#b89546)]")}{photo("inset-x-0 bottom-[14%] h-[36%] grayscale", 3)}{box(`inset-x-0 bottom-[14%] h-[36%] mix-blend-multiply ${a}`)}{box("bottom-[44%] right-[8%] h-10 w-10 rotate-12 rounded-full bg-[color:var(--w-text,#222)]")}{tag("inset-x-[5%] bottom-[5%] font-bold")}</>,
    "poster-b": <>{box(`inset-[5%] border-4 border-double ${edge}`)}{tag("inset-x-0 top-[11%] text-center")}{name("inset-x-[10%] top-[17%] text-center text-lg uppercase text-[color:var(--w-accent,#b89546)]")}{photo("inset-x-[22%] top-[40%] h-[36%] rounded-t-full", 5)}{box(`inset-x-[16%] bottom-[13%] h-px ${a}`)}</>,
    "pass-a": <>{box(`left-1/2 top-0 h-[14%] w-4 -translate-x-1/2 ${a}`)}{box(`inset-x-[10%] top-[14%] bottom-[6%] rounded-2xl ${soft}`)}{box(`inset-x-[10%] top-[18%] py-1 text-center text-[8px] font-bold uppercase tracking-widest text-[color:var(--w-bg,#fff)] ${a}`, kind)}{photo("inset-x-[16%] top-[27%] h-[21%] rounded-lg", 2)}{name("inset-x-[15%] top-[52%] text-center text-lg font-black uppercase")}{box("inset-x-[20%] bottom-[12%] h-[9%] bg-[repeating-linear-gradient(90deg,currentColor_0_2px,transparent_2px_5px)]")}</>,
    "pass-b": <>{photo("inset-x-[6%] top-[10%] h-[30%] rounded-xl", 3)}{box(`inset-x-[6%] top-[36%] h-[44%] overflow-hidden rounded-xl border bg-[color:var(--w-bg,#fff)] shadow ${edge}`)}{box(`inset-x-[6%] top-[36%] rounded-t-xl py-1 pl-2 text-[8px] uppercase ${a} text-[color:var(--w-bg,#fff)]`, `✈ ${kind}`)}{name("inset-x-[11%] top-[46%] text-base font-bold uppercase")}{box(`inset-x-[6%] top-[68%] border-t-2 border-dashed ${edge}`)}</>,
    "magazine-a": <>{box("bottom-0 left-0 top-0 w-[22%] border-r border-current opacity-60")}{[1, 2, 3, 4].map((i) => <span className="absolute left-[5%] text-[9px]" key={i} style={{ top: `${10 + i * 8}%` }}>0{i}</span>)}{name("left-[28%] right-[5%] top-[10%] text-xl")}{photo("left-[28%] right-0 top-[42%] h-[36%]", 2)}{box(`left-[28%] right-[5%] top-[82%] h-1 ${a}`)}{tag("left-[28%] bottom-[7%]")}</>,
    "magazine-b": <>{box(`bottom-0 left-[9%] top-0 w-px ${a}`)}{tag("inset-x-0 top-[9%] text-center")}{name("inset-x-[16%] top-[16%] text-center text-lg italic")}{box(`inset-x-[18%] top-[40%] h-[28%] border p-1 ${edge}`, <span className="relative block h-full"><Image alt="" className="object-cover" fill sizes="120px" src={photos[3]} /></span>)}{box("inset-x-0 top-[72%] text-center text-[color:var(--w-accent,#b89546)]", "· ❀ ·")}{box("inset-x-[20%] top-[82%] h-px bg-current opacity-40")}{box("inset-x-[24%] top-[87%] h-px bg-current opacity-40")}</>,
    "timeline-a": <>{photo("inset-x-0 top-0 h-[34%] opacity-35", 1)}<svg aria-hidden="true" className="absolute inset-0 h-full w-full text-[color:var(--w-accent,#b89546)]" preserveAspectRatio="none" viewBox="0 0 100 100"><path d="M50 40 C90 55 10 75 50 100" fill="none" stroke="currentColor" strokeDasharray="2 5" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>{tag("inset-x-0 top-[9%] text-center")}{name("inset-x-[10%] top-[16%] text-center text-xl")}{box(`left-1/2 top-[38%] flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full border-2 bg-[color:var(--w-bg,#fff)] ${edge}`, "✺")}{box(`left-[12%] top-[58%] h-[13%] w-[48%] rounded-full ${soft}`)}{box(`right-[12%] top-[78%] h-[13%] w-[48%] rounded-full ${soft}`)}</>,
    "timeline-b": <>{name("inset-x-[7%] top-[9%] text-2xl")}{photo("left-[7%] top-[36%] h-[26%] w-[24%] sepia", 1)}{photo("left-[33%] top-[30%] h-[32%] w-[34%]", 3)}{photo("right-[7%] top-[36%] h-[26%] w-[24%] grayscale", 5)}{box(`inset-x-0 top-[70%] h-1 ${a}`)}{[14, 47, 80].map((left) => <span className={`absolute top-[68%] h-4 w-4 rounded-full border-2 bg-[color:var(--w-bg,#fff)] ${edge}`} key={left} style={{ left: `${left}%` }} />)}{tag("inset-x-0 top-[80%] text-center")}</>,
  };
  return <>{art[`${layout}-${variant}`]}</>;
}
