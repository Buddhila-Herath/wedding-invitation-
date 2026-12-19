"use client";

import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";

type State = "checking" | "unsupported" | "needs-install" | "off" | "on" | "blocked" | "not-set-up" | "working";

function keyBytes(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isInstalled = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** "Enable notifications" for this device: asks permission, then saves the device on the server for the signed-in admin or couple. */
export default function EnableNotifications({ as }: { as: "admin" | "couple" }) {
  const [state, setState] = useState<State>("checking");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let next: State;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        // iPhone and iPad only allow web notifications for apps added to the Home Screen.
        next = isIos() && !isInstalled() ? "needs-install" : "unsupported";
      } else {
        const key = await fetch("/api/push/key", { cache: "no-store" }).then((response) => response.json()).catch(() => null);
        if (!key?.data?.enabled) next = "not-set-up";
        else if (Notification.permission === "denied") next = "blocked";
        else {
          const registration = await navigator.serviceWorker.getRegistration();
          next = (await registration?.pushManager.getSubscription()) && Notification.permission === "granted" ? "on" : "off";
        }
      }
      if (!cancelled) setState(next);
    })();
    return () => { cancelled = true; };
  }, []);

  async function enable() {
    setError("");
    setState("working");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setState(permission === "denied" ? "blocked" : "off");
      const { data } = await (await fetch("/api/push/key", { cache: "no-store" })).json();
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription()
        ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(data.publicKey) });
      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ as, subscription: subscription.toJSON(), deviceLabel: navigator.userAgent.slice(0, 120) }),
      });
      if (!response.ok) throw new Error((await response.json()).error ?? "Unable to turn on notifications.");
      setState("on");
    } catch (enableError) {
      setError(enableError instanceof Error ? enableError.message : "Unable to turn on notifications.");
      setState("off");
    }
  }

  async function disable() {
    setState("working");
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (subscription) {
      await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: subscription.endpoint }) }).catch(() => undefined);
      await subscription.unsubscribe().catch(() => undefined);
    }
    setState("off");
  }

  // Keep the row's height while the browser is asked, so the page below does not jump when the answer arrives.
  if (state === "checking") return <div aria-hidden="true" className="min-h-8" />;
  if (state === "unsupported" || state === "not-set-up") return null;
  const button = "inline-flex items-center gap-2 rounded-full border border-[#E6E0D4] bg-white px-3 py-1.5 text-sm disabled:opacity-60";
  return (
    <div className="flex min-h-8 flex-wrap items-center gap-2 text-sm">
      {state === "needs-install" && <p className="text-xs text-[#70695D]">To get notifications on iPhone, tap Share, then “Add to Home Screen”, and open the app from there.</p>}
      {state === "blocked" && <p className="text-xs text-red-700">Notifications are blocked for this site. Allow them in your browser settings.</p>}
      {(state === "off" || state === "working") && <button className={button} disabled={state === "working"} onClick={() => void enable()} type="button"><BellRing size={14} aria-hidden="true" />Enable notifications</button>}
      {state === "on" && <button className={button} onClick={() => void disable()} type="button"><BellRing size={14} aria-hidden="true" />Notifications on · Turn off</button>}
      {error && <span className="text-xs text-red-700" role="alert">{error}</span>}
    </div>
  );
}
