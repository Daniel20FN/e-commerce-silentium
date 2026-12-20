import "server-only";
import webpush, { WebPushError } from "web-push";

/** Stored so a notification that arrives late is dropped by the push service. */
const PUSH_TTL_SECONDS = 20 * 60;
const PUSH_TIMEOUT_MS = 8_000;

export interface SocialPushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface SocialPushMessage {
  title: string;
  body: string;
  /** Same-origin path the notification opens. */
  url: string;
  /** Notifications with the same tag replace each other on the device. */
  tag: string;
}

export const SOCIAL_PUSH_RESULT = {
  delivered: "delivered",
  /** The device unsubscribed or the subscription expired: forget it. */
  gone: "gone",
  failed: "failed",
} as const;

export type SocialPushResult =
  (typeof SOCIAL_PUSH_RESULT)[keyof typeof SOCIAL_PUSH_RESULT];

export type SocialPushSender = (
  target: SocialPushTarget,
  message: SocialPushMessage,
) => Promise<SocialPushResult>;

interface PushKeys {
  subject: string;
  publicKey: string;
  privateKey: string;
}

function pushKeys(): PushKeys | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = (
    process.env.VAPID_SUBJECT ?? process.env.APP_PUBLIC_URL
  )?.trim();
  if (!publicKey || !privateKey || !subject) return null;
  return { subject, publicKey, privateKey };
}

/** Public key browsers subscribe with; null when push is not configured. */
export function socialPushPublicKey(): string | null {
  return pushKeys()?.publicKey ?? null;
}

/** Sends one Web Push message. Never throws: the outcome is the result. */
export const sendSocialPush: SocialPushSender = async (target, message) => {
  const keys = pushKeys();
  if (!keys) return SOCIAL_PUSH_RESULT.failed;
  try {
    await webpush.sendNotification(
      {
        endpoint: target.endpoint,
        keys: { p256dh: target.p256dh, auth: target.auth },
      },
      JSON.stringify(message),
      {
        vapidDetails: keys,
        TTL: PUSH_TTL_SECONDS,
        urgency: "high",
        timeout: PUSH_TIMEOUT_MS,
      },
    );
    return SOCIAL_PUSH_RESULT.delivered;
  } catch (error) {
    if (
      error instanceof WebPushError &&
      (error.statusCode === 404 || error.statusCode === 410)
    )
      return SOCIAL_PUSH_RESULT.gone;
    // Endpoints identify a device: log only the outcome.
    console.error("social_push_failed", {
      status: error instanceof WebPushError ? error.statusCode : null,
    });
    return SOCIAL_PUSH_RESULT.failed;
  }
};
