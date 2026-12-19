"use client";

import { useState, type MouseEvent } from "react";
import { Download } from "lucide-react";
import { messagesFor } from "@/lib/i18n/messages";
import { cardElementPdf, invitationPdf, type CardText } from "@/lib/wedding/invitation-pdf";

/** Saves the invitation card as a PDF. Shown to invited guests only, never on template previews. */
export default function DownloadCard({ card, className = "", language }: { card: CardText; className?: string; language?: string }) {
  const t = messagesFor(language);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");

  async function download(event: MouseEvent<HTMLButtonElement>) {
    // The colours and fonts in force where the button sits.
    const style = getComputedStyle(event.currentTarget);
    const value = (names: string[], fallback: string) => names.map((name) => style.getPropertyValue(name).trim()).find(Boolean) ?? fallback;
    // The classic design has a real card on the page; the other designs get one drawn.
    const element = event.currentTarget.closest<HTMLElement>(".invitation-card");
    setState("busy");
    try {
      const file = element ? await cardElementPdf(element, value(["--w-bg"], "#faf9f6")) : await invitationPdf(card, {
        background: value(["--w-bg"], "#faf9f6"),
        text: value(["--w-text"], "#222222"),
        accent: value(["--w-accent"], "#8c7355"),
        heading: value(["--font-cormorant"], "Georgia, serif"),
        body: value(["--font-montserrat"], "Arial, sans-serif"),
      });
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = "invitation.pdf";
      link.click();
      // Some phones read the file after the click returns.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setState("idle");
    } catch {
      setState("failed");
    }
  }

  return (
    <button data-no-export="true" aria-label={t.downloadPdf} className={`inline-flex items-center gap-2 rounded-full border border-current px-4 py-2 text-xs disabled:opacity-60 ${className}`} disabled={state === "busy"} onClick={download} type="button">
      <Download size={14} aria-hidden="true" />{state === "busy" ? t.preparing : state === "failed" ? t.tryAgain : "PDF"}
    </button>
  );
}
