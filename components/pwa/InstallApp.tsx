"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** "Install app" on Android/desktop Chrome and Edge; a short how-to on iPhone, which has no install button. */
export default function InstallApp() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return;
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS/.test(navigator.userAgent);
    const onPrompt = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
    const onInstalled = () => setPrompt(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    const timer = ios ? setTimeout(() => setIosHint(true), 0) : undefined;
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (prompt) {
    return (
      <button className="inline-flex items-center gap-2 rounded-full border border-[#E6E0D4] bg-white px-3 py-1.5 text-sm" onClick={async () => { await prompt.prompt(); await prompt.userChoice; setPrompt(null); }} type="button">
        <Download size={14} aria-hidden="true" />Install app
      </button>
    );
  }
  if (iosHint) return <p className="text-xs text-[#70695D]">Install: tap Share, then “Add to Home Screen”.</p>;
  return null;
}
