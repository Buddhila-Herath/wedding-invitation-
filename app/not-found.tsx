import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: false } };

/** Any address that does not exist. Private invitation links that are wrong or expired have their own message. */
export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 py-12 text-[#29251F]">
      <section className="w-full max-w-md rounded-3xl border border-[#D4AF37]/25 bg-white p-8 text-center shadow-[0_24px_80px_-32px_rgba(47,39,24,0.3)]">
        <p className="text-xs uppercase tracking-[0.3em] text-[#6F675B]">404</p>
        <h1 className="mt-2 font-serif text-3xl">We can&apos;t find that page</h1>
        <p className="mt-3 text-sm leading-6 text-[#70695D]">The link may be mistyped or the page may have moved. If someone sent you an invitation link, ask them to send it again.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link className="rounded-full bg-[#302B22] px-5 py-2.5 text-sm text-white" href="/templates">Browse templates</Link>
          <Link className="rounded-full border border-[#E6E0D4] px-5 py-2.5 text-sm" href="/">Go to the home page</Link>
        </div>
      </section>
    </main>
  );
}
