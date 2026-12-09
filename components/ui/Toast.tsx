"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type Tone = "success" | "error" | "info";
type Toast = { id: number; tone: Tone; message: string };
type Notify = { success: (message: string) => void; error: (message: string) => void; info: (message: string) => void };

const ToastContext = createContext<Notify | null>(null);
const LIFETIME: Record<Tone, number> = { success: 5000, info: 5000, error: 8000 };
const MAX_VISIBLE = 4;

export function useToast(): Notify {
  const notify = useContext(ToastContext);
  if (!notify) throw new Error("useToast must be used inside ToastProvider.");
  return notify;
}

/** Shows a toast whenever one of these messages changes to something non-empty. Pass the page's own error / notice state. */
export function useStatusToasts(error?: string | null, notice?: string | null) {
  const toast = useToast();
  useEffect(() => { if (error) toast.error(error); }, [error, toast]);
  useEffect(() => { if (notice) toast.success(notice); }, [notice, toast]);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)), []);
  const push = useCallback((tone: Tone, message: string) => {
    const text = message.trim();
    if (!text) return;
    setToasts((current) => {
      // The same message shown twice in a row is shown once.
      if (current.some((toast) => toast.tone === tone && toast.message === text)) return current;
      return [...current, { id: next.current++, tone, message: text }].slice(-MAX_VISIBLE);
    });
  }, []);

  const notify = useMemo<Notify>(() => ({
    success: (message) => push("success", message),
    error: (message) => push("error", message),
    info: (message) => push("info", message),
  }), [push]);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[1100] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-4 sm:items-end">
        {toasts.map((toast) => <ToastItem key={toast.id} onDismiss={dismiss} toast={toast} />)}
      </div>
    </ToastContext.Provider>
  );
}

const STYLE: Record<Tone, { box: string; icon: ReactNode }> = {
  success: { box: "border-emerald-200 bg-emerald-50 text-emerald-900", icon: <CheckCircle2 aria-hidden="true" className="mt-0.5 shrink-0 text-emerald-600" size={18} /> },
  error: { box: "border-red-200 bg-red-50 text-red-900", icon: <AlertCircle aria-hidden="true" className="mt-0.5 shrink-0 text-red-600" size={18} /> },
  info: { box: "border-[#E6E0D4] bg-[#FFFDF9] text-[#29251F]", icon: <Info aria-hidden="true" className="mt-0.5 shrink-0 text-[#9A7934]" size={18} /> },
};

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => onDismiss(toast.id), LIFETIME[toast.tone]);
    return () => clearTimeout(timer);
  }, [paused, toast, onDismiss]);

  const style = STYLE[toast.tone];
  return (
    <div
      className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${style.box}`}
      onBlur={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      role={toast.tone === "error" ? "alert" : "status"}
    >
      {style.icon}
      <p className="min-w-0 flex-1 break-words leading-5">{toast.message}</p>
      <button aria-label="Dismiss message" className="shrink-0 rounded-full p-0.5 opacity-60 hover:opacity-100" onClick={() => onDismiss(toast.id)} type="button"><X aria-hidden="true" size={15} /></button>
    </div>
  );
}
