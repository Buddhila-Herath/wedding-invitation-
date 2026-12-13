import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import InvitationPage from "@/components/invitation/InvitationPage";
import { toShareImageUrl } from "@/lib/server/app-url";
import { getInvitationPreview } from "@/lib/wedding/invitation-metadata";
import { eventHeadline, isWedding } from "@/lib/wedding/events";

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  await connection();
  const wedding = await getInvitationPreview(token).catch((error: unknown) => {
    console.error("Building the invitation preview failed:", error);
    return null;
  });
  const title = !wedding ? "Invitation" : isWedding(wedding) ? `${eventHeadline(wedding)} — Wedding Invitation` : `${eventHeadline(wedding)} — Invitation`;
  const description = wedding ? "You are invited! Open your invitation and let us know if you can come." : "";
  const image = toShareImageUrl(wedding?.content?.site?.shareImageUrl || wedding?.content?.hero?.imageUrl || "");
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, images: image ? [image] : [] },
  };
}

export default function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense fallback={<InviteLoading />}>
      <InvitationRoute params={params} />
    </Suspense>
  );
}

async function InvitationRoute({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <InvitationPage token={token} />;
}

function InviteLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FDFBF7] px-6">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#D4AF37]/30 border-t-[#8C7355]" aria-hidden="true" />
    </main>
  );
}
