"use client";

import { useEffect, useRef, useState } from "react";

export type { LiveEvent } from "@/lib/realtime/messages";
import type { LiveEvent } from "@/lib/realtime/messages";
type Ticket = { provider: "none" } | { provider: "ws" | "ably"; url: string; channel: string };
export type LiveStatus = "connecting" | "live" | "polling";

const POLL_MS = 30_000;

/**
 * Listens for live events on the signed-in person's own channel, over our WebSocket server or Ably,
 * whichever the server is set up for. When neither is available (or the connection drops) it calls
 * `poll` every 30 seconds instead, so nothing is missed, only later.
 */
export function useLiveEvents({ as, onEvent, poll }: { as: "admin" | "couple"; onEvent: (event: LiveEvent) => void; poll?: () => void }) {
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const handlers = useRef({ onEvent, poll });
  useEffect(() => { handlers.current = { onEvent, poll }; });

  useEffect(() => {
    let stopped = false;
    let socket: WebSocket | null = null;
    let source: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let pollTimer: ReturnType<typeof setInterval> | undefined;
    let attempts = 0;

    const startPolling = () => {
      setStatus("polling");
      pollTimer ??= setInterval(() => handlers.current.poll?.(), POLL_MS);
    };
    const stopPolling = () => {
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = undefined;
    };
    const deliver = (raw: string) => {
      try {
        const message = JSON.parse(raw) as LiveEvent;
        if (message.event && message.event !== "ready") handlers.current.onEvent(message);
      } catch {
        // Not ours; ignore.
      }
    };
    const reconnect = () => {
      if (stopped) return;
      startPolling();
      // 2s, 4s, 8s ... up to a minute.
      retry = setTimeout(connect, Math.min(60_000, 2000 * 2 ** attempts++));
    };

    async function connect() {
      if (stopped) return;
      let ticket: Ticket;
      try {
        const response = await fetch(`/api/realtime/token${as === "couple" ? "?as=couple" : ""}`, { cache: "no-store" });
        if (!response.ok) return reconnect();
        ticket = (await response.json()).data as Ticket;
      } catch {
        return reconnect();
      }
      if (stopped) return;
      if (ticket.provider === "none") return startPolling();

      if (ticket.provider === "ws") {
        socket = new WebSocket(ticket.url);
        socket.onopen = () => { attempts = 0; stopPolling(); setStatus("live"); };
        socket.onmessage = (message) => deliver(String(message.data));
        socket.onclose = () => { socket = null; reconnect(); };
        return;
      }
      // Ably's server-sent events endpoint: a plain EventSource, no SDK needed.
      source = new EventSource(ticket.url);
      source.onopen = () => { attempts = 0; stopPolling(); setStatus("live"); };
      source.onmessage = (message) => {
        try {
          const outer = JSON.parse(message.data) as { name?: string; data?: string };
          if (outer.name) handlers.current.onEvent({ event: outer.name, data: outer.data ? JSON.parse(outer.data) : {} });
        } catch {
          deliver(message.data);
        }
      };
      source.onerror = () => { source?.close(); source = null; reconnect(); };
    }

    void connect();
    return () => {
      stopped = true;
      if (retry) clearTimeout(retry);
      stopPolling();
      socket?.close();
      source?.close();
    };
  }, [as]);

  return status;
}
