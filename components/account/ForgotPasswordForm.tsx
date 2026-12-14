"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useStatusToasts } from "@/components/ui/Toast";

const input = "mt-1 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 outline-none focus:border-[#A88739]";

export default function ForgotPasswordForm() {
  const router = useRouter();
  const [form, setForm] = useState({ email: "", code: "", password: "", confirmPassword: "" });
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useStatusToasts(error);
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((value) => ({ ...value, [key]: event.target.value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (sent && form.password !== form.confirmPassword) return setError("The passwords do not match.");
    setBusy(true);
    try {
      const response = await fetch("/api/couple-auth/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sent ? form : { email: form.email }) });
      const result = await response.json();
      if (!response.ok) return setError(result.error || "Something went wrong. Please try again.");
      if (!sent) return setSent(true);
      router.replace("/couple/dashboard");
      router.refresh();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 py-12 text-[#29251F]">
      <section className="w-full max-w-md rounded-3xl border border-[#D4AF37]/25 bg-white p-7 shadow-[0_24px_80px_-32px_rgba(47,39,24,0.3)] sm:p-10">
        <Link className="mb-8 inline-flex items-center gap-2 text-sm text-[#70695D] hover:text-[#8A6B25]" href="/couple/login"><ArrowLeft aria-hidden="true" size={16} />Back to sign in</Link>
        <h1 className="font-serif text-3xl">Forgot password</h1>
        <p className="mt-3 text-sm leading-6 text-[#70695D]" role="status">{sent ? `If ${form.email} has an account, we emailed it a 6-digit code. Type it below with your new password.` : "Enter your email and we will send you a code to set a new password."}</p>
        <form className="mt-8 space-y-4" method="post" onSubmit={submit}>
          {!sent && <label className="block text-sm font-medium">Email address<input autoComplete="email" className={input} maxLength={254} name="email" onChange={set("email")} required type="email" value={form.email} /></label>}
          {sent && (
            <>
              <label className="block text-sm font-medium">Verification code<input autoComplete="one-time-code" className={`${input} tracking-[0.4em]`} inputMode="numeric" maxLength={6} onChange={set("code")} required value={form.code} /></label>
              <label className="block text-sm font-medium">New password (12 or more characters, with a number)<input autoComplete="new-password" className={input} maxLength={200} minLength={12} name="password" onChange={set("password")} required type="password" value={form.password} /></label>
              <label className="block text-sm font-medium">Repeat the new password<input autoComplete="new-password" className={input} maxLength={200} name="confirmPassword" onChange={set("confirmPassword")} required type="password" value={form.confirmPassword} /></label>
            </>
          )}
          <button className="w-full rounded-xl bg-[#302B22] px-5 py-3 font-medium text-white disabled:opacity-60" disabled={busy} type="submit">{busy ? "Please wait..." : sent ? "Set new password" : "Send code"}</button>
          {sent && <button className="w-full text-xs underline" onClick={() => { setSent(false); setError(""); }} type="button">Send a new code or change the email</button>}
        </form>
      </section>
    </main>
  );
}
