import { Suspense } from "react";
import type { Metadata } from "next";
import WeddingProvider from "@/components/wedding/WeddingProvider";
import WeddingSections from "@/components/wedding/WeddingSections";
import { toShareImageUrl } from "@/lib/server/app-url";
import { connectToDatabase } from "@/lib/server/mongodb";
import { safeWedding } from "@/lib/server/http";
import { PUBLIC_WEDDING } from "@/lib/server/home-wedding";
import Wedding from "@/models/Wedding";
import type { WeddingInfo } from "@/lib/types";
import { getWeddingMetadata } from "@/lib/wedding/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const site = await getWeddingMetadata(slug);
  const shareImage = toShareImageUrl(site.shareImageUrl);
  return {
    title: site.title,
    description: site.description,
    openGraph: {
      title: site.title,
      description: site.description,
      ...(shareImage ? { images: [shareImage] } : {}),
    },
  };
}

export default async function WeddingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<WeddingLoading />}>
      <WeddingPageContent params={params} />
    </Suspense>
  );
}

async function WeddingPageContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Read on the server so the visitor's first paint is their own invitation, never the generic default.
  const initialWedding = await loadPublicWedding(slug).catch(() => null);
  return (
    <WeddingProvider weddingSlug={slug} initialWedding={initialWedding}>
      <WeddingSections />
    </WeddingProvider>
  );
}

function WeddingLoading() {
  return <main className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 text-sm text-[#70695D]">Loading…</main>;
}

async function loadPublicWedding(slug: string): Promise<WeddingInfo | null> {
  await connectToDatabase();
  const wedding = slug === "main"
    ? await Wedding.findOne({ _id: "primary", ...PUBLIC_WEDDING }).lean()
    : await Wedding.findOne({ slug, ...PUBLIC_WEDDING }).lean();
  // Plain JSON so it can cross to the client component.
  return wedding ? JSON.parse(JSON.stringify(safeWedding(wedding))) as WeddingInfo : null;
}
