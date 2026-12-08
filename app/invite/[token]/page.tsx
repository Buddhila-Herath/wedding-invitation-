import { Suspense } from "react";
import InvitationPage from "@/components/invitation/InvitationPage";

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
