import type { Metadata } from "next";
import { Suspense } from "react";
import RequestsManager from "@/components/admin/RequestsManager";
import { requireAdminPage } from "@/lib/server/admin-page";

export const metadata: Metadata = { title: "Custom requests | Invitation Sites Admin", robots: { index: false, follow: false } };

export default function RequestsPage() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 text-sm">Checking admin session...</main>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireAdminPage("/admin/requests");
  return <RequestsManager />;
}
