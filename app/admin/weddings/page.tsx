import type { Metadata } from "next";
import { Suspense } from "react";
import WeddingSitesManager from "@/components/admin/WeddingSitesManager";
import { requireAdminPage } from "@/lib/server/admin-page";

export const metadata: Metadata = { title: "Invitation Sites | Invitation Sites Admin", robots: { index: false, follow: false } };

export default function WeddingSitesPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AuthenticatedWeddingSitesPage />
    </Suspense>
  );
}

async function AuthenticatedWeddingSitesPage() {
  await requireAdminPage("/admin/weddings");
  return <WeddingSitesManager />;
}

function AdminLoading() {
  return <main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 text-sm">Checking admin session...</main>;
}
