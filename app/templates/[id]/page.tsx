import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import WeddingProvider from "@/components/wedding/WeddingProvider";
import WeddingSections from "@/components/wedding/WeddingSections";
import { findViewableTemplate } from "@/lib/server/template-access";
import { templatePreviewTitle } from "@/lib/wedding/events";

type Params = { params: Promise<{ id: string }> };

/** Event-aware tab title from the template itself; a template this visitor may not see gets no name. */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const template = await findViewableTemplate(id).catch(() => null);
  return template ? { title: templatePreviewTitle(template) } : { title: "Template not found", robots: { index: false, follow: false } };
}

export default async function WeddingTemplatePreviewPage({ params }: Params) {
  const { id } = await params;
  // Checked before anything streams, so the answer is a real 404: unknown templates, and hidden ones
  // for anyone but the admin or an account whose site already uses it.
  const template = await findViewableTemplate(id);
  if (!template) notFound();
  const { ownerCoupleId: _owner, ...shown } = template;
  void _owner;
  return (
    <Suspense fallback={<TemplatePreviewLoading />}>
      <WeddingProvider templateSlug={template.id} initialTemplate={shown}>
        <WeddingSections />
      </WeddingProvider>
    </Suspense>
  );
}

function TemplatePreviewLoading() {
  return <main className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 text-sm text-[#70695D]">Loading…</main>;
}
