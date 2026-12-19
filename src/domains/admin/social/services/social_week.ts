/**
 * Campaign weeks follow the approved business calendar (`America/Bogota`):
 * Monday to Sunday, handled as plain `YYYY-MM-DD` dates so no browser or
 * server timezone can shift a campaign into a neighbouring week.
 */
const BUSINESS_TIME_ZONE = "America/Bogota";
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

const businessDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUSINESS_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Database dates are midnight UTC of the calendar day. */
export function toDbDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

export function fromDbDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const date = toDbDate(value);
  return !Number.isNaN(date.getTime()) && fromDbDate(date) === value;
}

export function addDays(isoDate: string, days: number): string {
  return fromDbDate(new Date(toDbDate(isoDate).getTime() + days * DAY_MS));
}

/** Calendar day in Colombia for the given instant. */
export function businessDate(now: Date): string {
  return businessDateFormat.format(now);
}

/** Monday of the week that contains the given calendar day. */
export function weekStartOf(isoDate: string): string {
  const weekday = toDbDate(isoDate).getUTCDay();
  return addDays(isoDate, -((weekday + 6) % 7));
}

export function weekEndOf(weekStart: string): string {
  return addDays(weekStart, 6);
}

export function isWeekStart(value: string): boolean {
  return isIsoDate(value) && weekStartOf(value) === value;
}

export function currentWeekStart(now: Date): string {
  return weekStartOf(businessDate(now));
}

/** The current week followed by the next ones, as Mondays. */
export function upcomingWeekStarts(now: Date, count: number): string[] {
  const first = currentWeekStart(now);
  return Array.from({ length: count }, (_, index) => addDays(first, index * 7));
}
