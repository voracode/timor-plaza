import { diliToUtc, getDiliParts } from "@/lib/format";

export interface ShowtimeLike {
  id: string;
  startsAt: string;
  hallName: string;
  ticketPriceUsd: number;
}

export interface ShowtimeDay<T extends ShowtimeLike = ShowtimeLike> {
  /** YYYY-MM-DD in Dili. */
  key: string;
  /** 0 = today, 1 = tomorrow, … (Dili calendar days). */
  daysFromToday: number;
  /** Noon of that Dili day, safe to format with the Dili time zone. */
  date: Date;
  items: T[];
}

const dayKey = (d: Date) => {
  const p = getDiliParts(d);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
};

/**
 * Upcoming showtimes grouped by Dili calendar day, earliest first. Sessions
 * that already started (more than `graceMin` minutes ago) are dropped; the
 * grace keeps a film that began a few minutes ago visible for latecomers.
 */
export function groupShowtimes<T extends ShowtimeLike>(showtimes: T[], now: Date = new Date(), graceMin = 15): ShowtimeDay<T>[] {
  const cutoff = now.getTime() - graceMin * 60_000;
  const today = getDiliParts(now);
  const todayStart = diliToUtc(today.year, today.month, today.day).getTime();

  const days = new Map<string, ShowtimeDay<T>>();
  for (const s of [...showtimes].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
    const start = new Date(s.startsAt);
    if (start.getTime() < cutoff) continue;

    const key = dayKey(start);
    let day = days.get(key);
    if (!day) {
      const p = getDiliParts(start);
      const dayStart = diliToUtc(p.year, p.month, p.day).getTime();
      day = {
        key,
        daysFromToday: Math.round((dayStart - todayStart) / 86_400_000),
        date: diliToUtc(p.year, p.month, p.day, 12),
        items: [],
      };
      days.set(key, day);
    }
    day.items.push(s);
  }
  return [...days.values()];
}
