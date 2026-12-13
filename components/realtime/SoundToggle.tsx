"use client";

import { useState, useSyncExternalStore } from "react";
import { Bell, BellOff } from "lucide-react";
import { playChime, setSoundEnabled, soundEnabled, subscribeSound, unlockSound } from "@/components/realtime/sound";
import type { LiveStatus } from "@/components/realtime/useLiveEvents";

/** "Enable notification sound" switch, a test button and the live-connection status. */
export default function SoundToggle({ status }: { status?: LiveStatus }) {
  const on = useSyncExternalStore(subscribeSound, soundEnabled, () => true);
  const [note, setNote] = useState("");
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#E6E0D4] bg-white px-3 py-1.5">
        <input checked={on} className="accent-[#302B22]" onChange={(event) => { unlockSound(); setSoundEnabled(event.target.checked); }} type="checkbox" />
        {on ? <Bell size={14} aria-hidden="true" /> : <BellOff size={14} aria-hidden="true" />}
        Enable notification sound
      </label>
      <button className="rounded-full border border-[#E6E0D4] bg-white px-3 py-1.5" onClick={() => { unlockSound(); setTimeout(() => setNote(playChime(true) ? "" : "Your browser blocked the sound. Click the page, then try again."), 50); }} type="button">Test sound</button>
      {status && <span className="text-xs text-[#81796C]" data-testid="live-status">{status === "live" ? "● Live updates on" : status === "polling" ? "Checking every 30 seconds" : "Connecting..."}</span>}
      {note && <span className="text-xs text-red-700">{note}</span>}
    </div>
  );
}
