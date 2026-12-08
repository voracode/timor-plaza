import { diliDaysUntil, getNextOccurrence, type WeeklyRecurrence } from "@/lib/format";

/**
 * "When is this on?" for events and promos, evaluated in Asia/Dili at request
 * time (never baked into cached data, so a "Live now" badge is always true).
 */
export interface TimedItem {
  isRecurring: boolean;
  recurrence: WeeklyRecurrence | null;
  /** ISO instants */
  startsAt: string | null;
  expiresAt: string | null;
}

export interface Timing {
  /** Happening right now. */
  live: boolean;
  /** The next (or current) occurrence: weekly rule, or the one-off start. */
  start: Date | null;
  end: Date | null;
  /** Whole Dili calendar days until the promo expires (0 = today); null when open-ended. */
  daysLeft: number | null;
  /** Has not started yet. */
  upcoming: boolean;
}

export function timingOf(item: TimedItem, now: Date = new Date()): Timing {
  const expires = item.expiresAt ? new Date(item.expiresAt) : null;
  const daysLeft = expires ? diliDaysUntil(expires, now) : null;

  if (item.isRecurring && item.recurrence) {
    const occurrence = getNextOccurrence(item.recurrence, now);
    return {
      live: occurrence?.isLive ?? false,
      start: occurrence?.startsAt ?? null,
      end: occurrence?.endsAt ?? null,
      daysLeft,
      upcoming: occurrence ? !occurrence.isLive : false,
    };
  }

  const start = item.startsAt ? new Date(item.startsAt) : null;
  const t = now.getTime();
  const started = !start || start.getTime() <= t;
  const notEnded = !expires || expires.getTime() > t;
  return {
    // An undated promo is "on" but not an "event happening right now".
    live: Boolean(start) && started && notEnded,
    start,
    end: expires,
    daysLeft,
    upcoming: Boolean(start) && !started,
  };
}

/** Which "ends …" label applies, so the UI can pick the right translation. */
export function endsLabel(daysLeft: number | null): { kind: "none" } | { kind: "today" } | { kind: "tomorrow" } | { kind: "days"; days: number } | null {
  if (daysLeft === null) return null;
  if (daysLeft <= 0) return { kind: "today" };
  if (daysLeft === 1) return { kind: "tomorrow" };
  // Far-off expiry dates are not worth a countdown.
  return daysLeft <= 14 ? { kind: "days", days: daysLeft } : { kind: "none" };
}
