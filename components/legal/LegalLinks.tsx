import Link from "next/link";

const PAGES = [["/privacy", "Privacy policy"], ["/terms", "Terms of service"], ["/refunds", "Refund policy"]] as const;

export default function LegalLinks({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="Legal" className={`flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-[#70695D] ${className}`}>
      {PAGES.map(([href, label]) => <Link className="underline" href={href} key={href}>{label}</Link>)}
    </nav>
  );
}
