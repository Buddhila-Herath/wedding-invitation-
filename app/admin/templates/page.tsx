import { Suspense } from "react";
import { redirect } from "next/navigation";
import WeddingTemplateManager from "@/components/admin/WeddingTemplateManager";
import { getAuthenticatedAdmin } from "@/lib/server/auth";

export default function WeddingTemplatesPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AuthenticatedWeddingTemplatesPage />
    </Suspense>
  );
}

async function AuthenticatedWeddingTemplatesPage() {
  if (!await getAuthenticatedAdmin()) redirect("/admin/login");
  return <WeddingTemplateManager />;
}

function AdminLoading() {
  return <main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 text-sm">Checking admin session...</main>;
}
