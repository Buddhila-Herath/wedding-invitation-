"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { Gift as GiftIcon, Heart } from "lucide-react";
import { request } from "@/lib/api-client";
import type { WeddingPageContent } from "@/lib/types";
import { useToast } from "@/components/ui/Toast";
import { messagesFor } from "@/lib/i18n/messages";

const heading = "text-center font-(family-name:--font-cormorant) text-4xl text-[color:var(--w-text,#222222)] md:text-5xl";
const body = "font-(family-name:--font-montserrat) text-[color:var(--w-text,#222222)]";

export function Schedule({ schedule }: { schedule: WeddingPageContent["schedule"] }) {
  const items = schedule.items.filter((item) => item.time || item.label);
  if (!items.length) return null;
  return (
    <section id="schedule" className="bg-[color:var(--w-bg,#FAF9F6)] px-5 py-20">
      <h2 className={heading}>{schedule.title}</h2>
      <ol className={`mx-auto mt-10 max-w-md ${body}`}>
        {items.map((item, index) => (
          <li className="grid grid-cols-[5.5rem_1.5rem_1fr] items-stretch text-sm" key={index}>
            <span className="py-3 text-right font-semibold text-[color:var(--w-accent,#8C7355)]">{item.time}</span>
            <span aria-hidden="true" className="relative">
              <span className={`absolute left-1/2 w-px bg-[color:var(--w-accent,#D4AF37)]/40 ${index ? "top-0" : "top-5"} ${index === items.length - 1 ? "h-5" : "bottom-0"}`} />
              <Heart className="absolute left-1/2 top-4 -translate-x-1/2 text-[color:var(--w-accent,#B89546)]" fill="currentColor" size={11} />
            </span>
            <span className="py-3 pl-2">{item.label}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Gift({ gift, language }: { gift: WeddingPageContent["gift"]; language?: string }) {
  const [open, setOpen] = useState(false);
  const t = messagesFor(language);
  if (!gift.qrImageUrl && !gift.details) return null;
  return (
    <section id="gift" className={`bg-[color:var(--w-bg-alt,#F6F2EB)] px-5 py-20 text-center ${body}`}>
      <h2 className={heading}>{gift.title}</h2>
      {gift.note && <p className="mx-auto mt-4 max-w-md text-sm text-[color:var(--w-muted,#666666)]">{gift.note}</p>}
      <button aria-expanded={open} className="mt-7 inline-flex items-center gap-2 rounded-full bg-[color:var(--w-accent,#b89546)] px-7 py-3 text-sm text-white" onClick={() => setOpen(!open)} type="button">
        <GiftIcon size={16} /> {open ? t.closeGift : t.openGift}
      </button>
      {open && (
        <div className="mx-auto mt-6 max-w-xs rounded-2xl bg-white p-5 text-[#222]">
          {gift.qrImageUrl && (
            <div className="relative aspect-square w-full">
              <Image alt={t.giftQr} className="object-contain" fill sizes="280px" src={gift.qrImageUrl} unoptimized />
            </div>
          )}
          {gift.details && <p className="mt-3 whitespace-pre-line text-sm">{gift.details}</p>}
        </div>
      )}
    </section>
  );
}

type Wish = { id: string; name: string; message: string };

export function Wishes({ wishes, weddingId, token, language }: { wishes: WeddingPageContent["wishes"]; weddingId?: string; token?: string; language?: string }) {
  const t = messagesFor(language);
  const [list, setList] = useState<Wish[]>([]);
  const [message, setMessage] = useState("");
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!wishes.enabled || !weddingId) return;
    const controller = new AbortController();
    request<{ wishes: Wish[] }>(`/api/wishes?wedding=${encodeURIComponent(weddingId)}`, { signal: controller.signal })
      .then((data) => setList(data.wishes))
      .catch((error: unknown) => {
        if (!(error instanceof Error && error.name === "AbortError")) console.error("Loading wishes failed:", error);
      });
    return () => controller.abort();
  }, [wishes.enabled, weddingId, version]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await request(`/api/invitations/${encodeURIComponent(token ?? "")}/wish`, { method: "POST", body: JSON.stringify({ message }) });
      setMessage("");
      toast.success(t.wishSent);
      setVersion((current) => current + 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t.wishFailed);
    } finally {
      setSaving(false);
    }
  }

  if (!wishes.enabled || (!token && !list.length)) return null;
  return (
    <section id="wishes" className={`bg-[color:var(--w-bg,#FAF9F6)] px-5 py-20 ${body}`}>
      <h2 className={heading}>{wishes.title}</h2>
      <div className="mx-auto mt-8 max-w-md">
        {token && (
          <form onSubmit={send}>
            <label className="text-sm font-medium" htmlFor="wish-message">{t.yourWish}</label>
            <textarea className="mt-1 min-h-24 w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-3 text-sm text-[#222222]" id="wish-message" maxLength={300} onChange={(event) => setMessage(event.target.value)} required value={message} />
            <button className="mt-2 w-full rounded-full bg-[color:var(--w-accent,#b89546)] px-6 py-3 text-sm text-white disabled:opacity-60" disabled={saving} type="submit">{saving ? t.sending : t.sendWish}</button>
          </form>
        )}
        <ul className="mt-6 max-h-96 space-y-3 overflow-y-auto">
          {list.map((wish) => (
            <li className="rounded-xl border border-[color:var(--w-accent,#D4AF37)]/25 bg-white/70 p-4 text-[#333]" key={wish.id}>
              <p className="text-sm font-semibold">{wish.name}</p>
              <p className="mt-1 text-sm">{wish.message}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
