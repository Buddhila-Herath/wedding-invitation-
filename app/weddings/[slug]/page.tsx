import { Suspense } from "react";
import type { Metadata } from "next";
import WeddingProvider from "@/components/wedding/WeddingProvider";
import WeddingSections from "@/components/wedding/WeddingSections";
import { toShareImageUrl } from "@/lib/server/app-url";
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
  return (
    <WeddingProvider weddingSlug={slug}>
      <WeddingSections />
    </WeddingProvider>
  );
}

function WeddingLoading() {
  return <main className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 text-sm text-[#70695D]">Loading wedding page...</main>;
}
