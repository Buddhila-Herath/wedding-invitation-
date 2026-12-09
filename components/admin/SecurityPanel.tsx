"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { request } from "@/lib/api-client";

type Event = { id: string; at: string; actor: string; action: string; outcome: string; ip?: string; detail?: string };
type Status = { email: string; totpEnabled: boolean; recoveryCodesLeft: number; sessions: number };
const box = "rounded-2xl border border-[#E8E1D4] bg-white p-5";
const input = "mt-1 w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-3 font-normal";
const primary = "rounded-full bg-[#302B22] px-5 py-3 text-sm text-white disabled:opacity-60";

export default function SecurityPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [recovery, setRecovery] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [passwords, setPasswords] = useState({ current: "", next: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [events, setEvents] = useState<Event[]>([]);

  const load = useCallback(async () => setStatus(await request<Status>("/api/admin/security")), []);
  useEffect(() => {
    request<{ events: Event[] }>("/api/admin/security/activity").then((data) => setEvents(data.events)).catch(() => undefined);
    request<Status>("/api/admin/security").then(setStatus).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : "Unable to load."));
  }, []);

  async function run(action: () => Promise<string | void>) {
    setBusy(true); setError(""); setMessage("");
    try {
      const done = await action();
      if (done) setMessage(done);
      await load();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const startSetup = () => run(async () => { setSetup(await request("/api/admin/security/2fa/setup", { method: "POST" })); setCode(""); });
  const confirm = (event: FormEvent) => { event.preventDefault(); void run(async () => {
    const data = await request<{ recoveryCodes: string[] }>("/api/admin/security/2fa/enable", { method: "POST", body: JSON.stringify({ code }) });
    setRecovery(data.recoveryCodes); setSetup(null); setCode("");
    return "Two-step sign-in is on.";
  }); };
  const turnOff = (event: FormEvent) => { event.preventDefault(); void run(async () => {
    await request("/api/admin/security/2fa/disable", { method: "POST", body: JSON.stringify({ password, code }) });
    setPassword(""); setCode(""); setRecovery([]);
    return "Two-step sign-in is off.";
  }); };
  const changePassword = (event: FormEvent) => { event.preventDefault(); void run(async () => {
    await request("/api/admin/security/password", { method: "POST", body: JSON.stringify({ currentPassword: passwords.current, newPassword: passwords.next }) });
    setPasswords({ current: "", next: "" });
    return "Password changed. Every other browser was signed out.";
  }); };
  const signOutOthers = () => run(async () => { await request("/api/admin/security/sessions", { method: "DELETE" }); return "Every other browser was signed out."; });

  return (
    <main className="min-h-screen bg-[#F7F4EE] px-4 py-8 text-[#29251F]">
      <div className="mx-auto max-w-xl space-y-5">
        <Link className="text-sm underline" href="/admin/weddings">← Wedding sites</Link>
        <h1 className="font-serif text-3xl">Security</h1>
        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{error}</p>}
        {message && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{message}</p>}

        <section className={box}>
          <h2 className="font-serif text-xl">Two-step sign-in</h2>
          <p className="mt-1 text-sm text-[#70695D]">{status?.totpEnabled ? `On. ${status.recoveryCodesLeft} recovery codes left.` : "Off. Adds a code from an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password) after your password."}</p>
          {recovery.length > 0 && (
            <div className="mt-3 rounded-xl border border-[#D9C99E] bg-[#FBF8EF] p-4 text-sm">
              <p className="font-semibold">Save these recovery codes now. They are shown once. Each works one time if you lose your phone.</p>
              <ul className="mt-2 grid grid-cols-2 gap-1 font-mono text-xs" data-testid="recovery-codes">{recovery.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
          )}
          {!status?.totpEnabled && !setup && <button className={`mt-3 ${primary}`} disabled={busy || !status} onClick={() => void startSetup()} type="button">Set up</button>}
          {setup && (
            <form className="mt-3 space-y-3 text-sm font-medium" onSubmit={confirm}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a one-off data image of the QR code */}
              <img alt="QR code to scan in your authenticator app" className="h-44 w-44" src={setup.qr} />
              <p className="font-normal">Scan this, or type the key: <code className="break-all">{setup.secret}</code></p>
              <label className="block">Code from the app<input autoComplete="one-time-code" className={input} inputMode="numeric" maxLength={6} onChange={(event) => setCode(event.target.value)} required value={code} /></label>
              <button className={primary} disabled={busy} type="submit">Turn on</button>
            </form>
          )}
          {status?.totpEnabled && (
            <form className="mt-3 space-y-3 text-sm font-medium" onSubmit={turnOff}>
              <label className="block">Password<input autoComplete="current-password" className={input} onChange={(event) => setPassword(event.target.value)} required type="password" value={password} /></label>
              <label className="block">Current code<input autoComplete="one-time-code" className={input} inputMode="numeric" maxLength={6} onChange={(event) => setCode(event.target.value)} required value={code} /></label>
              <button className="rounded-full border border-red-200 px-5 py-3 text-sm text-red-700 disabled:opacity-60" disabled={busy} type="submit">Turn off</button>
            </form>
          )}
        </section>

        <section className={box}>
          <h2 className="font-serif text-xl">Password</h2>
          <form className="mt-2 space-y-3 text-sm font-medium" onSubmit={changePassword}>
            <label className="block">Current password<input autoComplete="current-password" className={input} onChange={(event) => setPasswords({ ...passwords, current: event.target.value })} required type="password" value={passwords.current} /></label>
            <label className="block">New password (12 or more characters, with a number)<input autoComplete="new-password" className={input} maxLength={200} minLength={12} onChange={(event) => setPasswords({ ...passwords, next: event.target.value })} required type="password" value={passwords.next} /></label>
            <button className={primary} disabled={busy} type="submit">Change password</button>
          </form>
        </section>

        <section className={box}>
          <h2 className="font-serif text-xl">Signed-in browsers</h2>
          <p className="mt-1 text-sm text-[#70695D]">{status ? `${status.sessions} signed in now.` : "Loading..."} Signing out ends a browser at once; it does not wait for a timer.</p>
          <button className={`mt-3 ${primary}`} disabled={busy || !status || status.sessions < 2} onClick={() => void signOutOthers()} type="button">Sign out all other browsers</button>
        </section>

        <section className={box}>
          <h2 className="font-serif text-xl">Recent security activity</h2>
          <p className="mt-1 text-sm text-[#70695D]">Sign-ins, password and two-step changes, exports and sends. Serious events also email you.</p>
          <ul className="mt-3 divide-y divide-[#F0ECE4] text-xs">
            {events.map((event) => (
              <li className="py-2" key={event.id}>
                <span className={event.outcome === "success" ? "text-emerald-700" : "text-red-700"}>{event.outcome}</span> · {event.action.replaceAll("_", " ")} · {new Date(event.at).toLocaleString()}
                <span className="block text-[#81796C]">{[event.actor, event.ip, event.detail].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
          </ul>
          {!events.length && <p className="mt-2 text-sm text-[#81796C]">Nothing recorded yet.</p>}
        </section>
      </div>
    </main>
  );
}
