import { formatDiliDate } from "@/lib/format";

/** "Sat, 12 Dec, 5:00 PM" in Dili time, in the visitor's language. */
export function formatWhen(date: Date | string, locale: string): string {
  return formatDiliDate(date, locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "12 Dec 2026" in Dili time. */
export function formatDay(date: Date | string, locale: string): string {
  return formatDiliDate(date, locale, { day: "numeric", month: "short", year: "numeric" });
}
