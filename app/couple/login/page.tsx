import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import CoupleAuthForm from "@/components/account/CoupleAuthForm";
import { getAuthenticatedCouple } from "@/lib/server/couple-auth";

export const metadata: Metadata = { title: "Couple & Organizer Sign In", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] text-sm">Loading...</main>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  if (await getAuthenticatedCouple()) redirect("/couple/dashboard");
  return <CoupleAuthForm mode="login" />;
}
