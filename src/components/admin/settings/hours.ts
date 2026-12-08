import { DAY_KEYS, type DayKey, type OpeningHours, type TimeRange } from "@/lib/format";

/** Monday-first, which is how the mall thinks about its week (the stored keys are sun…sat). */
export const WEEK_ORDER: readonly DayKey[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export const DAY_LABELS: Record<DayKey, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

export const MAX_RANGES_PER_DAY = 4;

export interface HoursState {
  /** True = hours are "not set": the website then shows no Open / Closed status. */
  unset: boolean;
  /** A day with no ranges is closed. */
  days: Record<DayKey, TimeRange[]>;
}

const HM = /^(?:([01]\d|2[0-3]):([0-5]\d)|24:00)$/;

export function emptyDays(): Record<DayKey, TimeRange[]> {
  return Object.fromEntries(DAY_KEYS.map((d) => [d, []])) as unknown as Record<DayKey, TimeRange[]>;
}

/** Stored value (`null` = not set) → editor state. */
export function hoursState(mall: OpeningHours | null): HoursState {
  const days = emptyDays();
  if (mall) for (const d of DAY_KEYS) days[d] = (mall[d] ?? []).map((r) => ({ open: r.open, close: r.close }));
  return { unset: mall === null, days };
}

/** Editor state → the `openingHours` setting body, plus errors keyed like the API (`mall`). */
export function hoursPayload(state: HoursState): { payload: { mall: OpeningHours | null }; errors: Record<string, string> } {
  if (state.unset) return { payload: { mall: null }, errors: {} };

  const mall: OpeningHours = {};
  let anyOpen = false;
  let error: string | undefined;
  for (const d of WEEK_ORDER) {
    const ranges = state.days[d];
    if (ranges.length > MAX_RANGES_PER_DAY) error ??= `${DAY_LABELS[d]}: at most ${MAX_RANGES_PER_DAY} time ranges`;
    for (const r of ranges) {
      if (!HM.test(r.open) || !HM.test(r.close)) error ??= `${DAY_LABELS[d]}: enter both an opening and a closing time`;
    }
    if (ranges.length > 0) anyOpen = true;
    mall[d] = ranges.map((r) => ({ open: r.open, close: r.close }));
  }
  if (!error && !anyOpen) error = 'Add opening hours for at least one day, or tick "Not set".';
  return { payload: { mall }, errors: error ? { mall: error } : {} };
}

/** "08:00–22:00, 23:00–02:00" for a day summary; "Closed" when empty. */
export function describeDay(ranges: TimeRange[]): string {
  return ranges.length ? ranges.map((r) => `${r.open}–${r.close}`).join(", ") : "Closed";
}
