import Link from "next/link";
import LegalLinks from "./LegalLinks";

export const UPDATED = "14 December 2026";

export type Section = { title: string; text?: string[]; points?: string[] };

export default function LegalPage({ title, intro, sections }: { title: string; intro: string; sections: Section[] }) {
  const email = process.env.SUPPORT_EMAIL?.trim();
  return (
    <main className="min-h-screen bg-[#F7F4EE] px-4 py-12 text-[#29251F]">
      <article className="mx-auto max-w-2xl rounded-3xl border border-[#E8E1D4] bg-white p-6 sm:p-10">
        <Link className="text-sm text-[#8A6B25] underline" href="/">Invitation Sites</Link>
        <h1 className="mt-4 font-serif text-3xl">{title}</h1>
        <p className="mt-1 text-xs text-[#6F675B]">Last updated {UPDATED}</p>
        <p className="mt-5 text-sm leading-7">{intro}</p>
        {sections.map((section) => (
          <section className="mt-7" key={section.title}>
            <h2 className="font-serif text-xl">{section.title}</h2>
            {section.text?.map((paragraph) => <p className="mt-2 text-sm leading-7" key={paragraph}>{paragraph}</p>)}
            {section.points && <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-7">{section.points.map((point) => <li key={point}>{point}</li>)}</ul>}
          </section>
        ))}
        <section className="mt-7">
          <h2 className="font-serif text-xl">Contact us</h2>
          <p className="mt-2 text-sm leading-7">
            {email ? <>Email <a className="underline" href={`mailto:${email}`}>{email}</a>.</> : "Contact us through the person or business who gave you access to Invitation Sites."}
          </p>
        </section>
      </article>
      <LegalLinks className="mt-6" />
    </main>
  );
}
