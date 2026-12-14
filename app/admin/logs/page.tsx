import type { Metadata } from "next";
import { Suspense } from "react";
import LogsViewer from "@/components/admin/LogsViewer";
import { requireAdminPage } from "@/lib/server/admin-page";

export const metadata: Metadata = { title: "Activity logs | Invitation Sites Admin", robots: { index: false, follow: false } };

export default function LogsPage() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 text-sm">Checking admin session...</main>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireAdminPage("/admin/logs");
  return <LogsViewer />;
}
