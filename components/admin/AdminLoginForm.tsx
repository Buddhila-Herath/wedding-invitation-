"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, Heart, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";

export default function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, ...(needsCode && code ? { code } : {}) }),
      });
      const result = await response.json();
      if (result.needsCode) setNeedsCode(true);
      if (!response.ok) {
        setError(result.needsCode && !code ? "" : result.error || "Unable to sign in. Please try again.");
        return;
      }
      // Someone who picked a template before signing in goes straight on to use it.
      router.replace(sessionStorage.getItem("chosenTemplate") ? "/admin/weddings" : "/admin");
      router.refresh();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 py-12 text-[#29251F]">
      <section className="w-full max-w-md rounded-3xl border border-[#D4AF37]/25 bg-white p-7 shadow-[0_24px_80px_-32px_rgba(47,39,24,0.3)] sm:p-10">
        <Link
          href="/"
          className="mb-10 inline-flex items-center gap-2 text-sm text-[#70695D] transition hover:text-[#8A6B25]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to the home page
        </Link>

        <div className="mb-8 flex h-12 w-12 items-center justify-center rounded-full bg-[#F7F1E2] text-[#A88739]">
          <Heart size={22} aria-hidden="true" />
        </div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#A88739]">
          Private access
        </p>
        <h1 className="font-serif text-3xl">Admin sign in</h1>
        <p className="mt-3 text-sm leading-6 text-[#70695D]">
          Sign in to manage templates, payments, invitation sites and guests. There is no public sign-up.
        </p>

        {/* method="post" keeps the password out of the URL if scripts have not loaded yet. */}
        <form className="mt-8 space-y-5" method="post" onSubmit={handleSubmit}>
          <label className="block text-sm font-medium" htmlFor="admin-email">
            Email address
            <input
              autoComplete="username"
              className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 outline-none transition focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15"
              id="admin-email"
              name="email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>
          <div className="text-sm font-medium">
            <label htmlFor="admin-password">Password</label>
            <div className="relative mt-2">
              <input
                autoComplete="current-password"
                className="w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] py-3 pl-4 pr-12 outline-none transition focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15"
                id="admin-password"
                name="password"
                onChange={(event) => setPassword(event.target.value)}
                required
                type={showPassword ? "text" : "password"}
                value={password}
              />
              <button
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-[#81796C] hover:text-[#8A6B25]"
                onClick={() => setShowPassword((visible) => !visible)}
                type="button"
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>
          {needsCode && (
            <label className="block text-sm font-medium" htmlFor="admin-code">
              Authenticator code
              <input
                autoComplete="one-time-code"
                autoFocus
                className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 outline-none transition focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15"
                id="admin-code"
                inputMode="numeric"
                maxLength={32}
                name="code"
                onChange={(event) => setCode(event.target.value)}
                placeholder="6-digit code, or a recovery code"
                required
                value={code}
              />
            </label>
          )}
          {error && (
            <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          <button
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#302B22] px-4 py-3 font-medium text-white transition hover:bg-[#514631] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={submitting}
            type="submit"
          >
            <LockKeyhole size={17} aria-hidden="true" />
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}
