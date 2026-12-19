import type { Metadata } from "next";
import Link from "next/link";
import LegalLinks from "@/components/legal/LegalLinks";
import TemplateGallery from "@/components/wedding/TemplateGallery";

export const metadata: Metadata = {
  title: "Invitation Sites: weddings, birthdays and events",
  description: "Choose a template for your wedding, birthday or event, make it yours and send each guest a personal invitation link.",
  openGraph: { title: "Invitation Sites", description: "Invitation websites for weddings, birthdays and events.", type: "website" },
};

const STEPS = [
  ["Choose a template", "Pick a category and preview any design for free."],
  ["Create your account", "Select a design, then pay by bank transfer and upload the receipt."],
  ["Make it yours", "Once we approve the payment, add your names, photos and details."],
  ["Invite your guests", "Send each guest a personal link and follow their replies."],
];

/** The platform's front door. No couple's invitation is shown here: those open from their own links. */
export default function Home() {
  return (
    <div className="min-h-screen bg-[#F7F4EE] text-[#29251F]">
      <header className="border-b border-[#E8E1D4] bg-[#FCFBF8]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <p className="font-serif text-xl">Invitation Sites</p>
          <nav aria-label="Account" className="flex gap-2 text-sm">
            <Link className="rounded-full px-4 py-2" href="/couple/login">Sign in</Link>
            <Link className="rounded-full bg-[#302B22] px-4 py-2 text-white" href="/couple/register">Create account</Link>
          </nav>
        </div>
      </header>

      <main>
        <TemplateGallery limit={8} variant="section" />

        <section aria-labelledby="how-heading" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-center font-serif text-3xl" id="how-heading">How it works</h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, text], index) => (
              <li className="rounded-2xl border border-[#E8E1D4] bg-white p-5" key={title}>
                <span className="font-serif text-2xl text-[#80651F]">{index + 1}</span>
                <h3 className="mt-2 font-medium">{title}</h3>
                <p className="mt-1 text-sm text-[#70695D]">{text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <LegalLinks className="border-t border-[#E8E1D4] px-4 py-6" />
    </div>
  );
}
