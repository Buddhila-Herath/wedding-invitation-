import type { Metadata } from "next";
import { Suspense } from "react";
import WeddingTemplateManager from "@/components/admin/WeddingTemplateManager";
import { requireAdminPage } from "@/lib/server/admin-page";

export const metadata: Metadata = { title: "Templates | Invitation Sites Admin", robots: { index: false, follow: false } };

export default function WeddingTemplatesPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AuthenticatedWeddingTemplatesPage />
    </Suspense>
  );
}

async function AuthenticatedWeddingTemplatesPage() {
  await requireAdminPage("/admin/templates");
  return <WeddingTemplateManager />;
}

function AdminLoading() {
  return <main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 text-sm">Checking admin session...</main>;
}
