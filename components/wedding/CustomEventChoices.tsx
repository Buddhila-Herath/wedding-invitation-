import Link from "next/link";
import { LayoutTemplate, PencilRuler, Sparkles } from "lucide-react";

export const CUSTOM_PATHS = [
  { id: "build", title: "Build My Own Website", text: "Describe your event, start from a clean design and change it yourself.", icon: PencilRuler },
  { id: "template", title: "Request a Custom Template", text: "We design a template for your kind of event. You fill it in yourself.", icon: LayoutTemplate },
  { id: "website", title: "Request a Complete Website", text: "Tell us what you need and we build the whole website for you.", icon: Sparkles },
] as const;

/** Remembered through sign-up so the visitor lands back on the form they chose. */
function remember(path: string) {
  try { sessionStorage.setItem("customPath", path); } catch { /* storage may be blocked */ }
}

/** The three separate ways in for an event that fits no category. */
export default function CustomEventChoices() {
  return (
    <div className="mt-8">
      <p className="text-center text-sm text-[#70695D]">A cultural event, charity, launch, community gathering or anything else? Choose how you want your website.</p>
      <ul className="mt-5 grid gap-4 md:grid-cols-3">
        {CUSTOM_PATHS.map(({ id, title, text, icon: Icon }) => (
          <li key={id}>
            <Link className="block h-full rounded-2xl border border-[#E8E1D4] bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg" href={`/couple/custom?path=${id}`} onClick={() => remember(id)}>
              <Icon aria-hidden="true" className="text-[#80651F]" size={22} />
              <span className="mt-3 block font-serif text-xl">{title}</span>
              <span className="mt-2 block text-sm text-[#70695D]">{text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
