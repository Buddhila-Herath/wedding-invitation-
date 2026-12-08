import { Suspense } from "react";
import WeddingProvider from "@/components/wedding/WeddingProvider";
import WeddingSections from "@/components/wedding/WeddingSections";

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
