import { Suspense } from "react";
import AdminAlerts from "@/components/admin/AdminAlerts";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      {children}
      <Suspense>
        <AdminAlerts />
      </Suspense>
    </>
  );
}
