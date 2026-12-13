import type { Metadata } from "next";
import { Suspense } from "react";
import PaymentsManager from "@/components/admin/PaymentsManager";
import { requireAdminPage } from "@/lib/server/admin-page";

export const metadata: Metadata = { title: "Payments | Invitation Sites Admin", robots: { index: false, follow: false } };

export default function PaymentsPage() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 text-sm">Checking admin session...</main>}>
      <AuthenticatedPaymentsPage />
    </Suspense>
  );
}

async function AuthenticatedPaymentsPage() {
  await requireAdminPage("/admin/payments");
  return <PaymentsManager />;
}
