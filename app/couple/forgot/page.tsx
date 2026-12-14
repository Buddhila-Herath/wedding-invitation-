import type { Metadata } from "next";
import { Suspense } from "react";
import ForgotPasswordForm from "@/components/account/ForgotPasswordForm";
import { pageTitle } from "@/lib/page-titles";

export const metadata: Metadata = { title: pageTitle("Forgot password"), robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] text-sm">Loading...</main>}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
