import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { authTitle } from "@/lib/page-titles";
import CoupleAuthForm from "@/components/account/CoupleAuthForm";
import { getAuthenticatedCouple } from "@/lib/server/couple-auth";

/** Says what the visitor is signing in for, when they came from one of the custom event choices. */
export async function generateMetadata({ searchParams }: PageProps<"/couple/register">): Promise<Metadata> {
  return { title: authTitle("Create account", (await searchParams).for), robots: { index: false, follow: false } };
}

export default function Page() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] text-sm">Loading...</main>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  if (await getAuthenticatedCouple()) redirect("/couple/dashboard");
  return <CoupleAuthForm mode="register" />;
}
