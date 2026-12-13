import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";

export const metadata: Metadata = { title: "You are offline", robots: { index: false, follow: false } };

/** Shown by the service worker when a page cannot load without a connection. */
export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-6 text-center text-[#29251F]">
      <div className="max-w-sm">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F2EBD9] text-[#9A7934]"><WifiOff size={24} aria-hidden="true" /></span>
        <h1 className="mt-5 font-serif text-3xl">You are offline</h1>
        <p className="mt-3 text-sm leading-6 text-[#70695D]">This page needs a connection. Pages you opened before may still work. Your dashboard and guest list load again as soon as you are back online.</p>
        <Link className="mt-6 inline-block rounded-full bg-[#302B22] px-5 py-2.5 text-sm text-white" href="/">Try again</Link>
      </div>
    </main>
  );
}
