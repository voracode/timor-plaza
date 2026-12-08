import type { DayKey, OpeningHours, TimeRange } from "@/lib/format";

/**
 * Editor state for a tenant's weekly opening hours (Asia/Dili), and the conversion to and from
 * the `openingHoursJson` column. Pure functions, so they are unit-tested without a browser.
 */

/** Monday first: the order people read a week in (the stored `DAY_KEYS` start on Sunday). */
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

export type DayMode = "closed" | "open" | "allDay";

export interface DayState {
  mode: DayMode;
  /** Used when `mode === "open"`. */
  ranges: TimeRange[];
}

export type WeekState = Record<DayKey, DayState>;

export interface HoursState {
  /** false = hours unknown: stored as `null`, so the website shows no Open/Closed badge. */
  enabled: boolean;
  week: WeekState;
}

export const DEFAULT_RANGE: TimeRange = { open: "09:00", close: "18:00" };
const ALL_DAY: TimeRange = { open: "00:00", close: "24:00" };

function closedDay(): DayState {
  return { mode: "closed", ranges: [] };
}

function emptyWeek(): WeekState {
  return { mon: closedDay(), tue: closedDay(), wed: closedDay(), thu: closedDay(), fri: closedDay(), sat: closedDay(), sun: closedDay() };
}

export function emptyHours(): HoursState {
  return { enabled: false, week: emptyWeek() };
}

function isTimeRange(value: unknown): value is TimeRange {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.open === "string" && typeof v.close === "string";
}

/** Read the stored JSON defensively: anything unexpected becomes "closed" rather than throwing. */
export function fromOpeningHours(json: unknown): HoursState {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return emptyHours();
  const source = json as Record<string, unknown>;
  const week = emptyWeek();

  for (const day of WEEK_ORDER) {
    const raw = source[day];
    const ranges = Array.isArray(raw) ? raw.filter(isTimeRange).map((r) => ({ open: r.open, close: r.close })) : [];
    if (ranges.length === 0) continue;
    const [only] = ranges;
    if (ranges.length === 1 && only && only.open === ALL_DAY.open && only.close === ALL_DAY.close) {
      week[day] = { mode: "allDay", ranges: [] };
    } else {
      week[day] = { mode: "open", ranges: ranges.slice(0, MAX_RANGES_PER_DAY) };
    }
  }
  return { enabled: true, week };
}

/** `null` when hours are unknown; otherwise all seven days, closed days as `[]`. */
export function toOpeningHours(state: HoursState): OpeningHours | null {
  if (!state.enabled) return null;
  const out: OpeningHours = {};
  for (const day of WEEK_ORDER) {
    const d = state.week[day];
    if (d.mode === "closed") out[day] = [];
    else if (d.mode === "allDay") out[day] = [{ ...ALL_DAY }];
    else out[day] = d.ranges.map((r) => ({ open: r.open, close: r.close }));
  }
  return out;
}

const HM = /^(?:([01]\d|2[0-3]):[0-5]\d|24:00)$/;

/** Per-day problems that would make the API reject the hours or that are almost certainly a slip. */
export function validateHours(state: HoursState): Partial<Record<DayKey, string>> {
  const errors: Partial<Record<DayKey, string>> = {};
  if (!state.enabled) return errors;
  for (const day of WEEK_ORDER) {
    const d = state.week[day];
    if (d.mode !== "open") continue;
    if (d.ranges.length === 0) {
      errors[day] = "Add an opening range or mark the day closed.";
      continue;
    }
    for (const r of d.ranges) {
      if (!HM.test(r.open) || !HM.test(r.close)) {
        errors[day] = "Enter both an opening and a closing time.";
        break;
      }
      if (r.open === r.close) {
        errors[day] = "Opening and closing time are the same. Use “Open 24 hours” for a full day.";
        break;
      }
    }
  }
  return errors;
}

/** Replace every other day with a copy of `from`. */
export function copyDayToAll(week: WeekState, from: DayKey): WeekState {
  const source = week[from];
  const next = {} as WeekState;
  for (const day of WEEK_ORDER) next[day] = { mode: source.mode, ranges: source.ranges.map((r) => ({ ...r })) };
  return next;
}

/** Compact one-line summary, e.g. "Mon–Fri 09:00–18:00 · Sat 09:00–13:00 · Sun closed". */
export function summariseHours(state: HoursState): string {
  if (!state.enabled) return "Not set";
  const label = (d: DayState) =>
    d.mode === "closed" ? "closed" : d.mode === "allDay" ? "24 h" : d.ranges.map((r) => `${r.open}–${r.close}`).join(", ") || "closed";

  const groups: { days: DayKey[]; text: string }[] = [];
  for (const day of WEEK_ORDER) {
    const text = label(state.week[day]);
    const last = groups[groups.length - 1];
    if (last && last.text === text) last.days.push(day);
    else groups.push({ days: [day], text });
  }
  return groups
    .map(({ days, text }) => {
      const first = days[0]!;
      const end = days[days.length - 1]!;
      const name = days.length === 1 ? DAY_LABELS[first].slice(0, 3) : `${DAY_LABELS[first].slice(0, 3)}–${DAY_LABELS[end].slice(0, 3)}`;
      return `${name} ${text}`;
    })
    .join(" · ");
}
