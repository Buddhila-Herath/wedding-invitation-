import type { Metadata } from "next";
import { Suspense } from "react";
import CoupleDashboard from "@/components/account/CoupleDashboard";
import { requireCouplePage } from "@/lib/server/couple-auth";

export const metadata: Metadata = { title: "Your wedding dashboard", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] text-sm">Checking your session...</main>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireCouplePage("/couple/dashboard");
  return <CoupleDashboard />;
}
