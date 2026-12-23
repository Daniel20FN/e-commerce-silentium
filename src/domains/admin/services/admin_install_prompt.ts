/**
 * Keeps the browser's deferred install prompt for the admin panel.
 *
 * Chromium fires `beforeinstallprompt` once, often before React hydrates, so
 * the listener is attached when this module loads and the event is kept until
 * someone asks for it. Browsers without the event (Safari, Firefox) simply
 * never have a prompt and the UI falls back to written steps.
 */

/** Chromium-only event; it is not part of the standard DOM typings. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

function isInstallPromptEvent(event: Event): event is InstallPromptEvent {
  return "prompt" in event && typeof event.prompt === "function";
}

const STANDALONE_QUERY = "(display-mode: standalone)";

let deferredPrompt: InstallPromptEvent | null = null;
let installed = false;
let listening = false;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

function listen(): void {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("beforeinstallprompt", (event) => {
    if (!isInstallPromptEvent(event)) return;
    // Keep the browser from showing its own banner; the button triggers it.
    event.preventDefault();
    deferredPrompt = event;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installed = true;
    notify();
  });
}

listen();

export function subscribeInstallPrompt(listener: () => void): () => void {
  listen();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True when the panel already runs as an installed app, or was just installed. */
export function isPanelInstalled(): boolean {
  if (typeof window === "undefined") return false;
  if (installed) return true;
  if (typeof window.matchMedia === "function") {
    if (window.matchMedia(STANDALONE_QUERY).matches) return true;
  }
  // iOS Safari exposes its own flag instead of the display-mode media query.
  return (
    "standalone" in window.navigator && window.navigator.standalone === true
  );
}

/**
 * Shows the browser's install dialog when it offered one.
 * Returns false when there is no prompt to show, so the caller can explain
 * the manual steps instead.
 */
export async function showInstallPrompt(): Promise<boolean> {
  const prompt = deferredPrompt;
  if (!prompt) return false;
  // A prompt can only be used once.
  deferredPrompt = null;
  await prompt.prompt();
  notify();
  return true;
}
