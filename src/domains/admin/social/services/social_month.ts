import {
  addDays,
  businessDate,
  isIsoDate,
  weekEndOf,
  weekStartOf,
} from "./social_week";

/**
 * Calendar months for the publishing calendar, as plain `YYYY-MM` values in
 * the Colombia calendar. The grid always shows whole weeks (Monday to
 * Sunday), so it starts and ends a few days outside the month.
 */
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isMonth(value: string): boolean {
  return MONTH_PATTERN.test(value);
}

export function isClockTime(value: string): boolean {
  return TIME_PATTERN.test(value);
}

export function monthOf(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function currentMonth(now: Date): string {
  return monthOf(businessDate(now));
}

export function addMonths(month: string, count: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + count, 1));
  return date.toISOString().slice(0, 7);
}

function lastDayOf(month: string): string {
  return addDays(`${addMonths(month, 1)}-01`, -1);
}

export interface MonthGridRange {
  /** Monday of the first visible week. */
  from: string;
  /** Sunday of the last visible week. */
  to: string;
}

export function monthGridRange(month: string): MonthGridRange {
  return {
    from: weekStartOf(`${month}-01`),
    to: weekEndOf(weekStartOf(lastDayOf(month))),
  };
}

/** Every visible day of the month grid, grouped by week. */
export function monthGridWeeks(month: string): string[][] {
  const { from, to } = monthGridRange(month);
  const weeks: string[][] = [];
  for (let day = from; day <= to; day = addDays(day, 7))
    weeks.push(Array.from({ length: 7 }, (_, index) => addDays(day, index)));
  return weeks;
}

export { isIsoDate };
