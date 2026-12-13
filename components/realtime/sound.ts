"use client";

/**
 * A short two-note chime made with Web Audio, so no sound file is needed.
 * Browsers only allow sound after the person has clicked or tapped the page once,
 * so the context is created (unlocked) on the first interaction.
 */
const KEY = "wedding-notify-sound";
let context: AudioContext | null = null;

export function soundEnabled() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

const listeners = new Set<() => void>();

export function subscribeSound(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function setSoundEnabled(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // Storage blocked (private window): the setting cannot be kept.
  }
  listeners.forEach((listener) => listener());
}

function audio() {
  if (typeof window === "undefined" || !("AudioContext" in window)) return null;
  context ??= new AudioContext();
  return context;
}

/** Call from a click handler; also done automatically on the first tap anywhere. */
export function unlockSound() {
  void audio()?.resume().catch(() => undefined);
}

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", unlockSound, { once: true, passive: true });
  window.addEventListener("keydown", unlockSound, { once: true, passive: true });
}

export function playChime(force = false) {
  if (!force && !soundEnabled()) return false;
  const ctx = audio();
  if (!ctx || ctx.state !== "running") return false;
  const start = ctx.currentTime;
  [880, 1318.5].forEach((frequency, index) => {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    const at = start + index * 0.16;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.45);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.5);
  });
  return true;
}
