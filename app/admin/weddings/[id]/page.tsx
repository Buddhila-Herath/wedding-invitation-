import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { getAuthenticatedAdmin } from "@/lib/server/auth";

export default async function WeddingWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <WeddingWorkspaceRoute params={params} />
    </Suspense>
  );
}

async function WeddingWorkspaceRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AuthenticatedWeddingWorkspace id={id} />;
}

async function AuthenticatedWeddingWorkspace({ id }: { id: string }) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) redirect("/admin/login");
  if (id !== "primary" && !/^[A-Za-z0-9-]{8,80}$/.test(id)) notFound();
  return <AdminDashboard admin={{ name: admin.name, email: admin.email }} weddingId={id} />;
}

function AdminLoading() {
  return <main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 text-sm">Checking admin session...</main>;
}
