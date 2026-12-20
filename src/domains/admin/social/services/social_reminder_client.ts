/**
 * Browser side of the publishing reminders: the push-only service worker and
 * this device's subscription. Every function is safe to call where push is
 * not supported; it then reports that instead of throwing.
 */
const WORKER_PATH = "/panel-sw.js";
const WORKER_SCOPE = "/";

export const REMINDER_DEVICE_STATE = {
  unsupported: "unsupported",
  denied: "denied",
  off: "off",
  on: "on",
} as const;

export type ReminderDeviceState =
  (typeof REMINDER_DEVICE_STATE)[keyof typeof REMINDER_DEVICE_STATE];

export interface ReminderSubscriptionKeys {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export function remindersSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function toKeys(
  subscription: PushSubscription,
): ReminderSubscriptionKeys | null {
  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!json.endpoint || !p256dh || !auth) return null;
  return { endpoint: json.endpoint, p256dh, auth };
}

/** VAPID keys travel as URL-safe base64; the Push API wants the raw bytes. */
function decodeKey(value: string): Uint8Array<ArrayBuffer> {
  const padded = value
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  const raw = window.atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1)
    bytes[index] = raw.charCodeAt(index);
  return bytes;
}

async function existingSubscription(): Promise<PushSubscription | null> {
  const registration =
    await navigator.serviceWorker.getRegistration(WORKER_SCOPE);
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** This device's subscription, if reminders are already on here. */
export async function currentReminderSubscription(): Promise<ReminderSubscriptionKeys | null> {
  if (!remindersSupported() || Notification.permission !== "granted")
    return null;
  const subscription = await existingSubscription();
  return subscription ? toKeys(subscription) : null;
}

export async function reminderDeviceState(): Promise<ReminderDeviceState> {
  if (!remindersSupported()) return REMINDER_DEVICE_STATE.unsupported;
  if (Notification.permission === "denied") return REMINDER_DEVICE_STATE.denied;
  return (await currentReminderSubscription())
    ? REMINDER_DEVICE_STATE.on
    : REMINDER_DEVICE_STATE.off;
}

/**
 * Asks for permission (must run from a tap or click) and subscribes this
 * device. Returns null when the person declines.
 */
export async function subscribeToReminders(
  publicKey: string,
): Promise<ReminderSubscriptionKeys | null> {
  if (!remindersSupported()) return null;
  if ((await Notification.requestPermission()) !== "granted") return null;
  await navigator.serviceWorker.register(WORKER_PATH, { scope: WORKER_SCOPE });
  const registration = await navigator.serviceWorker.ready;
  const options: PushSubscriptionOptionsInit = {
    userVisibleOnly: true,
    applicationServerKey: decodeKey(publicKey),
  };
  let subscription: PushSubscription;
  try {
    subscription = await registration.pushManager.subscribe(options);
  } catch {
    // A subscription made with older server keys blocks a new one.
    await (await registration.pushManager.getSubscription())?.unsubscribe();
    subscription = await registration.pushManager.subscribe(options);
  }
  return toKeys(subscription);
}

/** Turns reminders off here; returns the endpoint the server must forget. */
export async function unsubscribeFromReminders(): Promise<string | null> {
  if (!remindersSupported()) return null;
  const subscription = await existingSubscription();
  if (!subscription) return null;
  const { endpoint } = subscription;
  await subscription.unsubscribe();
  return endpoint;
}
