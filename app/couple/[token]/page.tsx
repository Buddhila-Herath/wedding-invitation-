import { Suspense } from "react";
import type { Metadata } from "next";
import CoupleGuests from "@/components/couple/CoupleGuests";

export const metadata: Metadata = { title: "Your wedding guests", robots: { index: false, follow: false } };

export default function CouplePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<main className="p-10 text-center text-sm">Loading...</main>}>
      <CoupleRoute params={params} />
    </Suspense>
  );
}

async function CoupleRoute({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <CoupleGuests token={token} />;
}
