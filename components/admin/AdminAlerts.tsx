"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { request } from "@/lib/api-client";
import { useToast } from "@/components/ui/Toast";
import { playChime } from "@/components/realtime/sound";
import { useLiveEvents, type LiveEvent } from "@/components/realtime/useLiveEvents";
import { paymentAlert, requestAlert, securityAlert } from "@/lib/realtime/messages";

type Pending = { id: string; templateName: string; eventTypeName: string; couple: { name: string } | null };

/** Sound and pop-up for new receipts and security alerts, on every signed-in admin page. */
export default function AdminAlerts() {
  return usePathname() === "/admin/login" ? null : <Listener />;
}

function Listener() {
  const toast = useToast();
  // Receipts already announced (or already waiting when the page opened).
  const seen = useRef(new Set<string>());
  const ready = useRef(false);

  const announce = useCallback((message: LiveEvent) => {
    const custom = requestAlert(message);
    if (custom) {
      if (typeof message.data.requestId === "string") seen.current.add(message.data.requestId);
      toast.info(custom, { label: "View Request", href: "/admin/requests" });
      playChime();
      return;
    }
    const text = paymentAlert(message);
    if (!text) return;
    const id = typeof message.data.paymentId === "string" ? message.data.paymentId : "";
    if (id) seen.current.add(id);
    toast.info(text, { label: "View Payment", href: `/admin/payments${id ? `?open=${encodeURIComponent(id)}` : ""}` });
    playChime();
  }, [toast]);

  // Without a live connection this is how a new receipt or request is noticed.
  const check = useCallback(() => {
    Promise.all([
      request<{ payments: Pending[] }>("/api/admin/payments?status=pending"),
      request<{ requests: { id: string; eventName: string; account?: { name: string } }[] }>("/api/admin/requests?status=pending"),
    ]).then(([{ payments }, { requests }]) => {
      const found = [
        ...payments.map((payment) => ({ id: payment.id, message: { event: "payment.submitted", data: { paymentId: payment.id, couple: payment.couple?.name, template: payment.templateName, eventType: payment.eventTypeName } } })),
        ...requests.map((item) => ({ id: item.id, message: { event: "request.submitted", data: { requestId: item.id, name: item.account?.name, title: item.eventName } } })),
      ];
      for (const { id, message } of found) {
        if (seen.current.has(id)) continue;
        seen.current.add(id);
        if (ready.current) announce(message);
      }
      ready.current = true;
    }).catch(() => undefined);
  }, [announce]);
  useEffect(check, [check]);

  useLiveEvents({
    as: "admin",
    onEvent: (message) => {
      const alarm = securityAlert(message);
      if (!alarm) return announce(message);
      toast.error(alarm, { label: "Open Security", href: "/admin/security" });
      playChime();
    },
    poll: check,
  });

  return null;
}
