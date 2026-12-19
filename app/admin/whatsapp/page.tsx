import type { Metadata } from "next";
import { Suspense } from "react";
import WhatsAppConnection from "@/components/admin/WhatsAppConnection";
import { requireAdminPage } from "@/lib/server/admin-page";

export const metadata: Metadata = { title: "WhatsApp | Invitation Sites Admin", robots: { index: false, follow: false } };

export default function WhatsAppPage() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 text-sm">Checking admin session...</main>}>
      <AuthenticatedWhatsAppPage />
    </Suspense>
  );
}

async function AuthenticatedWhatsAppPage() {
  await requireAdminPage("/admin/whatsapp");
  return <WhatsAppConnection />;
}
