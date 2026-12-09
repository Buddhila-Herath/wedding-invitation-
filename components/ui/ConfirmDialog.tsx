"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";

export type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Use for actions that delete something or break an existing link. */
  tone?: "danger" | "normal";
};

type Pending = ConfirmOptions & { resolve: (answer: boolean) => void };
type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm | null>(null);

/** Asks a yes/no question in a dialog that matches the site. Returns true only if the person confirms. */
export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm must be used inside ConfirmProvider.");
  return confirm;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const pendingRef = useRef<Pending | null>(null);
  const confirm = useCallback<Confirm>((options) => new Promise<boolean>((resolve) => {
    // A second question while one is open cancels the first.
    pendingRef.current?.resolve(false);
    const next = { ...options, resolve };
    pendingRef.current = next;
    setPending(next);
  }), []);

  const close = useCallback((answer: boolean) => {
    pendingRef.current?.resolve(answer);
    pendingRef.current = null;
    setPending(null);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && <Dialog options={pending} onAnswer={close} />}
    </ConfirmContext.Provider>
  );
}

function Dialog({ options, onAnswer }: { options: ConfirmOptions; onAnswer: (answer: boolean) => void }) {
  const titleId = useId();
  const messageId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const danger = options.tone === "danger";

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // The safe choice has focus first, so a stray Enter key never deletes anything.
    cancelRef.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      event.stopPropagation();
      onAnswer(false);
    } else if (event.key === "Tab") {
      // Keep keyboard focus inside the dialog.
      const first = cancelRef.current;
      const last = confirmRef.current;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#29251F]/45 px-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onAnswer(false); }} onKeyDown={onKeyDown}>
      <div aria-describedby={messageId} aria-labelledby={titleId} aria-modal="true" className="w-full max-w-md rounded-2xl border border-[#E6E0D4] bg-[#FFFDF9] p-6 text-[#29251F] shadow-2xl" role="alertdialog">
        <h2 className="font-serif text-2xl" id={titleId}>{options.title}</h2>
        <p className="mt-2 text-sm leading-6 text-[#70695D]" id={messageId}>{options.message}</p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button className="rounded-full border border-[#E6E0D4] bg-white px-5 py-2.5 text-sm font-semibold" onClick={() => onAnswer(false)} ref={cancelRef} type="button">{options.cancelLabel ?? "Cancel"}</button>
          <button className={`rounded-full px-5 py-2.5 text-sm font-semibold text-white ${danger ? "bg-[#9B2C2C]" : "bg-[#29251F]"}`} onClick={() => onAnswer(true)} ref={confirmRef} type="button">{options.confirmLabel ?? "Confirm"}</button>
        </div>
      </div>
    </div>
  );
}
