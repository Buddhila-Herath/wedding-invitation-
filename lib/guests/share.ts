import { shareSentence } from "../wedding/events.ts";

/** Digits of a number written internationally (+94… or 0094…), otherwise "". */
export function internationalNumber(phone: string) {
  const trimmed = phone.trim();
  const international = trimmed.startsWith("+") ? trimmed.slice(1) : trimmed.startsWith("00") ? trimmed.slice(2) : "";
  return international.replace(/\D/g, "");
}

/**
 * A number is used only when written internationally (+94… or 0094…).
 * Otherwise WhatsApp asks which contact to send to, so no country code is assumed.
 */
export function whatsAppUrl(phone: string, site: Parameters<typeof shareSentence>[0], link: string) {
  const number = internationalNumber(phone);
  const message = shareSentence(site, link);
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
