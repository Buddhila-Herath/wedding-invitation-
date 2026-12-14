import type { Metadata } from "next";
import { Suspense } from "react";
import { CUSTOM_TITLES, pageTitle } from "@/lib/page-titles";
import CustomEventForm from "@/components/account/CustomEventForm";
import { requireCouplePage } from "@/lib/server/couple-auth";

export async function generateMetadata({ searchParams }: PageProps<"/couple/custom">): Promise<Metadata> {
  const { path } = await searchParams;
  const name = typeof path === "string" && Object.hasOwn(CUSTOM_TITLES, path) ? CUSTOM_TITLES[path] : "Custom event";
  return { title: pageTitle(name), robots: { index: false, follow: false } };
}

export default function Page({ searchParams }: PageProps<"/couple/custom">) {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] text-sm">Checking your session...</main>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/couple/custom">, "searchParams">) {
  const { path } = await searchParams;
  await requireCouplePage("/couple/custom", typeof path === "string" && Object.hasOwn(CUSTOM_TITLES, path) ? path : undefined);
  return <CustomEventForm />;
}
