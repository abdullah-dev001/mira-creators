import { useSyncExternalStore } from "react";

/** Chrome/Edge "beforeinstallprompt" (not in the DOM types). */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

// This module is only loaded by the app area (AppRoot), so the website never listens.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    emit();
  });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Android / desktop Chrome / Edge: null until the browser offers an install. */
export function useInstallPrompt() {
  const event = useSyncExternalStore(
    subscribe,
    () => deferred,
    () => null,
  );
  if (!event) return null;
  return async () => {
    await event.prompt();
    await event.userChoice;
    deferred = null;
    emit();
  };
}

export const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true);

/** iPhone / iPad Safari (iPadOS reports itself as a Mac with touch). */
export const isIos = () =>
  typeof navigator !== "undefined" &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

const GUIDE_KEY = "mira-ios-guide-dismissed-at";
export const GUIDE_SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

export function iosGuideDue(now = Date.now(), storage: Pick<Storage, "getItem"> = localStorage) {
  const at = Number(storage.getItem(GUIDE_KEY) ?? 0);
  return !at || now - at > GUIDE_SNOOZE_MS;
}

export const snoozeIosGuide = () => localStorage.setItem(GUIDE_KEY, String(Date.now()));
