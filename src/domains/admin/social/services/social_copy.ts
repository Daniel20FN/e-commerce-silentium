import type { Dictionary } from "@/dictionary/services/get-dictionary";
import { addDays } from "./social_week";

export type SocialCopy = Dictionary["admin"]["social"];

const dayFormat = new Intl.DateTimeFormat("es-CO", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function formatDay(isoDate: string): string {
  return dayFormat.format(new Date(`${isoDate}T00:00:00.000Z`));
}

/** "Semana del 21 dic al 27 dic", from the Monday of that week. */
export function weekRangeLabel(copy: SocialCopy, weekStart: string): string {
  return copy.weekLabel
    .replace("{start}", formatDay(weekStart))
    .replace("{end}", formatDay(addDays(weekStart, 6)));
}

/** Adds "Esta semana" / "Próxima semana" when the week is one of those. */
export function weekTitle(
  copy: SocialCopy,
  weekStart: string,
  currentWeek: string | undefined,
): string {
  const range = weekRangeLabel(copy, weekStart);
  if (!currentWeek) return range;
  if (weekStart === currentWeek) return `${copy.thisWeek} · ${range}`;
  if (weekStart === addDays(currentWeek, 7))
    return `${copy.nextWeek} · ${range}`;
  return range;
}

export function socialErrorMessage(copy: SocialCopy, error: unknown): string {
  const messages: Record<string, string> = copy.errors;
  const code = error instanceof Error ? error.message : "";
  return messages[code] ?? copy.errors.generic;
}

export type SocialCalendarCopy = SocialCopy["calendar"];

const monthFormat = new Intl.DateTimeFormat("es-CO", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const longDayFormat = new Intl.DateTimeFormat("es-CO", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Diciembre de 2026", from a `YYYY-MM` month. */
export function monthTitle(month: string): string {
  return capitalize(monthFormat.format(new Date(`${month}-01T00:00:00.000Z`)));
}

/** "Lunes, 21 de diciembre", from a `YYYY-MM-DD` day. */
export function longDayLabel(isoDate: string): string {
  return capitalize(longDayFormat.format(new Date(`${isoDate}T00:00:00.000Z`)));
}

/** "12:00" becomes "12:00 p. m." for people used to the 12-hour clock. */
export function clockLabel(time: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  const suffix = hours < 12 ? "a. m." : "p. m.";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}
