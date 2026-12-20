/** A piece is announced this long before its planned time. */
export const SOCIAL_REMINDER_LEAD_MINUTES = 10;
/**
 * A reminder that could not go out on time (scheduler hiccup) is still sent
 * while it is this recent; older ones are dropped instead of arriving late.
 */
export const SOCIAL_REMINDER_GRACE_MINUTES = 20;
/** Devices one person may register; the oldest gives way to a new one. */
export const SOCIAL_REMINDER_MAX_DEVICES = 10;

export interface SocialReminderConfigDto {
  /** False when the server has no push keys: reminders cannot be turned on. */
  available: boolean;
  /** Public VAPID key the browser needs to subscribe; null when unavailable. */
  publicKey: string | null;
}

export interface SocialReminderRunDto {
  /** Pieces whose reminder went out in this run. */
  pieces: number;
  /** Devices that accepted at least one notification. */
  delivered: number;
  /** Expired devices removed. */
  removed: number;
}
