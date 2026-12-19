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
