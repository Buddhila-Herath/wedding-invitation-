"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Heart } from "lucide-react";

const input = "mt-2 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 outline-none transition focus:border-[#A88739] focus:ring-2 focus:ring-[#A88739]/15";

/** Where to go after signing in: a dashboard path only, never another site. */
function nextPath(template?: string) {
  if (typeof window === "undefined") return "/couple/dashboard";
  const asked = new URLSearchParams(window.location.search).get("next") ?? "";
  const base = /^\/couple\/dashboard(\/[A-Za-z0-9._~-]*)*$/.test(asked) ? asked : "/couple/dashboard";
  return template ? `${base}?template=${encodeURIComponent(template)}` : base;
}

/** The template the visitor picked before signing up, if any (an id only, never private data). */
function rememberedTemplate() {
  if (typeof window === "undefined") return "";
  const fromUrl = new URLSearchParams(window.location.search).get("template") ?? "";
  let stored = "";
  try { stored = sessionStorage.getItem("chosenTemplate") ?? ""; } catch { stored = ""; }
  const id = fromUrl || stored;
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) ? id : "";
}

type Role = "couple" | "organizer";

export default function CoupleAuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [form, setForm] = useState({ groomName: "", brideName: "", organizerName: "", email: "", password: "", confirmPassword: "", phone: "" });
  const [role, setRole] = useState<Role>("couple");
  const [roleTouched, setRoleTouched] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Default the account kind from the chosen template: a Birthday template means an Event Organizer.
  useEffect(() => {
    if (mode !== "register" || roleTouched) return;
    const id = rememberedTemplate();
    if (!id) return;
    let cancelled = false;
    fetch(`/api/templates/${encodeURIComponent(id)}`)
      .then((response) => response.ok ? response.json() : null)
      .then((result) => {
        const eventType = result?.data?.template?.eventType;
        if (!cancelled && eventType && !roleTouched) setRole(eventType === "wedding" ? "couple" : "organizer");
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [mode, roleTouched]);

  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((value) => ({ ...value, [key]: event.target.value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (mode === "register" && form.password !== form.confirmPassword) return setError("The passwords do not match.");
    setBusy(true);
    try {
      const account = { email: form.email, password: form.password, confirmPassword: form.confirmPassword, phone: form.phone };
      const body = mode !== "register" ? { email: form.email, password: form.password }
        : role === "couple" ? { ...account, groomName: form.groomName, brideName: form.brideName }
        : { ...account, organizerName: form.organizerName };
      const response = await fetch(`/api/couple-auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) return setError(result.error || "Something went wrong. Please try again.");
      let template: string | undefined;
      try { template = sessionStorage.getItem("chosenTemplate") ?? undefined; } catch { template = undefined; }
      router.replace(nextPath(template));
      router.refresh();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const register = mode === "register";
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-4 py-12 text-[#29251F]">
      <section className="w-full max-w-md rounded-3xl border border-[#D4AF37]/25 bg-white p-7 shadow-[0_24px_80px_-32px_rgba(47,39,24,0.3)] sm:p-10">
        <Link className="mb-8 inline-flex items-center gap-2 text-sm text-[#70695D] hover:text-[#8A6B25]" href="/templates"><ArrowLeft size={16} aria-hidden="true" />Back to templates</Link>
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-[#F7F1E2] text-[#A88739]"><Heart size={22} aria-hidden="true" /></div>
        <h1 className="font-serif text-3xl">{register ? "Create your account" : "Sign in"}</h1>
        <p className="mt-3 text-sm leading-6 text-[#70695D]">{register ? "Make your invitation website, add your guests and send personal invitations." : "Sign in to manage your invitation website and guests."}</p>
        <form className="mt-8 space-y-4" method="post" onSubmit={submit}>
          {register && (
            <fieldset>
              <legend className="text-sm font-medium">I am a</legend>
              <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup">
                {([["couple", "Wedding Couple"], ["organizer", "Event Organizer"]] as const).map(([value, label]) => (
                  <label className={`cursor-pointer rounded-xl border px-3 py-2.5 text-center text-sm transition ${role === value ? "border-[#A88739] bg-[#F7F1E2] font-medium text-[#6F5520]" : "border-[#E6E0D4] text-[#70695D]"}`} key={value}>
                    <input checked={role === value} className="sr-only" name="role" onChange={() => { setRole(value); setRoleTouched(true); }} type="radio" value={value} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {register && role === "couple" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium">Groom name<input autoComplete="off" className={input} maxLength={100} name="groomName" onChange={set("groomName")} required value={form.groomName} /></label>
              <label className="block text-sm font-medium">Bride name<input autoComplete="off" className={input} maxLength={100} name="brideName" onChange={set("brideName")} required value={form.brideName} /></label>
            </div>
          )}
          {register && role === "organizer" && (
            <label className="block text-sm font-medium">Your name or organization<input autoComplete="name" className={input} maxLength={100} name="organizerName" onChange={set("organizerName")} required value={form.organizerName} /></label>
          )}
          <label className="block text-sm font-medium">Email address<input autoComplete={register ? "email" : "username"} className={input} name="email" onChange={set("email")} required type="email" value={form.email} /></label>
          <div className="text-sm font-medium">
            <label htmlFor="couple-password">Password</label>
            <div className="relative mt-2">
              <input autoComplete={register ? "new-password" : "current-password"} className={`${input} mt-0 pr-12`} id="couple-password" minLength={register ? 12 : undefined} name="password" onChange={set("password")} required type={show ? "text" : "password"} value={form.password} />
              <button aria-label={show ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-[#81796C]" onClick={() => setShow((value) => !value)} type="button">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
            {register && <p className="mt-1 text-xs font-normal text-[#81796C]">At least 12 characters, with letters and a number.</p>}
          </div>
          {register && (
            <>
              <label className="block text-sm font-medium">Confirm password<input autoComplete="new-password" className={input} name="confirmPassword" onChange={set("confirmPassword")} required type={show ? "text" : "password"} value={form.confirmPassword} /></label>
              <label className="block text-sm font-medium">Phone number <span className="font-normal text-[#81796C]">(optional)</span><input autoComplete="tel" className={input} maxLength={40} name="phone" onChange={set("phone")} type="tel" value={form.phone} /></label>
            </>
          )}
          {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
          <button className="w-full rounded-xl bg-[#302B22] px-4 py-3 font-medium text-white transition hover:bg-[#514631] disabled:opacity-60" disabled={busy} type="submit">
            {busy ? "Please wait..." : register ? "Create account" : "Sign in"}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-[#70695D]">
          {register ? <>Already have an account? <Link className="font-medium text-[#8A6B25] underline" href="/couple/login">Sign in</Link></> : <>New here? <Link className="font-medium text-[#8A6B25] underline" href="/couple/register">Create an account</Link></>}
        </p>
      </section>
    </main>
  );
}
