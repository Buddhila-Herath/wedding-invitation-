"use client";

import { useEffect } from "react";

/** Registers the service worker (offline page, cached public pages, push). Production only, so development reloads stay fresh. */
export default function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error: unknown) => console.warn("Service worker not registered:", error));
  }, []);
  return null;
}
