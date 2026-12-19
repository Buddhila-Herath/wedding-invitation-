import type { Metadata } from "next";
import { Suspense } from "react";
import { pageTitle } from "@/lib/page-titles";
import CoupleWorkspace from "@/components/account/CoupleWorkspace";
import { findOwnedWedding, getAuthenticatedCouple, requireCouplePage } from "@/lib/server/couple-auth";
import { isWedding } from "@/lib/wedding/events";

/** "Wedding Dashboard" for a couple's wedding site, "Event Dashboard" for every other event. */
export async function generateMetadata(): Promise<Metadata> {
  const robots = { index: false, follow: false };
  try {
    const couple = await getAuthenticatedCouple();
    const site = couple ? await findOwnedWedding(couple) : null;
    if (site) return { title: pageTitle(isWedding(site) ? "Wedding Dashboard" : "Event Dashboard"), robots };
  } catch {
    // The page itself handles a missing or expired session.
  }
  return { title: pageTitle("Your Dashboard"), robots };
}

export default function Page({ searchParams }: PageProps<"/couple/dashboard">) {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] text-sm">Checking your session...</main>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/couple/dashboard">["searchParams"] }) {
  const template = (await searchParams).template;
  await requireCouplePage("/couple/dashboard", undefined, typeof template === "string" ? template : undefined);
  return <CoupleWorkspace />;
}
