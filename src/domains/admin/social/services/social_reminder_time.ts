import {
  SOCIAL_REMINDER_GRACE_MINUTES,
  SOCIAL_REMINDER_LEAD_MINUTES,
} from "../types/social_reminder";
import { addDays, businessDate } from "./social_week";

const MINUTE_MS = 60_000;
/** Colombia keeps UTC-5 all year: there is no daylight saving to follow. */
const BUSINESS_UTC_OFFSET = "-05:00";

/** Instant at which a piece planned for that Colombia day and time is due. */
export function pieceInstant(
  scheduledDate: string,
  scheduledTime: string,
): Date {
  return new Date(`${scheduledDate}T${scheduledTime}:00${BUSINESS_UTC_OFFSET}`);
}

/**
 * True from ten minutes before the planned time until a short while after
 * it, so a late scheduler run still announces the piece but an old one never
 * shows up hours later.
 */
export function isReminderDue(
  scheduledDate: string,
  scheduledTime: string,
  now: Date,
): boolean {
  const remaining =
    pieceInstant(scheduledDate, scheduledTime).getTime() - now.getTime();
  return (
    remaining <= SOCIAL_REMINDER_LEAD_MINUTES * MINUTE_MS &&
    remaining > -SOCIAL_REMINDER_GRACE_MINUTES * MINUTE_MS
  );
}

/** Colombia days that can hold a due piece around `now`. */
export function reminderDateWindow(now: Date): { from: string; to: string } {
  const today = businessDate(now);
  return { from: addDays(today, -1), to: addDays(today, 1) };
}
