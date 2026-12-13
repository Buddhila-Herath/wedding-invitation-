import type { Metadata } from "next";
import { Suspense } from "react";
import SecurityPanel from "@/components/admin/SecurityPanel";
import { requireAdminPage } from "@/lib/server/admin-page";

export const metadata: Metadata = { title: "Security | Invitation Sites Admin", robots: { index: false, follow: false } };

export default function SecurityPage() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 text-sm">Checking admin session...</main>}>
      <AuthenticatedSecurityPage />
    </Suspense>
  );
}

async function AuthenticatedSecurityPage() {
  await requireAdminPage("/admin/security");
  return <SecurityPanel />;
}
