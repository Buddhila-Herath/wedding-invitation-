import type { Metadata } from "next";
import { Suspense } from "react";
import { listPublicTemplates } from "@/lib/wedding/templates";
import { templatePreviewTitle } from "@/lib/wedding/events";
import WeddingProvider from "@/components/wedding/WeddingProvider";
import WeddingSections from "@/components/wedding/WeddingSections";

/** Event-aware tab title from the template itself; hidden or unknown templates get a generic one. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const template = (await listPublicTemplates().catch(() => [])).find((item) => item.id === id);
  return { title: templatePreviewTitle(template) };
}

export default async function WeddingTemplatePreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<TemplatePreviewLoading />}>
      <TemplatePreviewRoute params={params} />
    </Suspense>
  );
}

async function TemplatePreviewRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <WeddingProvider templateSlug={id}>
      <WeddingSections />
    </WeddingProvider>
  );
}

function TemplatePreviewLoading() {
  return <main className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 text-sm text-[#70695D]">Loading template preview...</main>;
}
