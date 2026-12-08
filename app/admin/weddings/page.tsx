import { Suspense } from "react";
import { redirect } from "next/navigation";
import WeddingSitesManager from "@/components/admin/WeddingSitesManager";
import { getAuthenticatedAdmin } from "@/lib/server/auth";

export default function WeddingSitesPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AuthenticatedWeddingSitesPage />
    </Suspense>
  );
}

async function AuthenticatedWeddingSitesPage() {
  if (!await getAuthenticatedAdmin()) redirect("/admin/login");
  return <WeddingSitesManager />;
}

function AdminLoading() {
  return <main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 text-sm">Checking admin session...</main>;
}
