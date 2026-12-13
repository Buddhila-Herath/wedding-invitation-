import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/server/admin-page";

export const metadata: Metadata = {
  title: "Admin dashboard | Invitation Sites Admin",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AuthenticatedAdminDashboard />
    </Suspense>
  );
}

async function AuthenticatedAdminDashboard() {
  await requireAdminPage("/admin");
  return redirect("/admin/weddings");
}

function AdminLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 text-sm text-[#70695D]">
      Checking admin session...
    </main>
  );
}
