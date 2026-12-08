import { describeRecurrence, formatDiliDate, formatDiliDateTime, parseHm, type WeeklyRecurrence } from "@/lib/format";

/**
 * Pure helpers for the Happenings scheduler: the weekly-recurrence builder state, its conversion to
 * the API shape (`recurrenceJson`) and the one-line "when is this on?" summary used by the list and
 * the editor preview. No React, no clock: everything here is deterministic.
 */

/** Monday-first order for the day chips (the API uses 0 = Sunday … 6 = Saturday). */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
export const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const DAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** Editor state of the weekly builder. `end` is "" for an open-ended item. */
export interface RecurrenceDraft {
  days: number[];
  start: string;
  end: string;
}

export const EMPTY_DRAFT: RecurrenceDraft = { days: [], start: "17:00", end: "" };

function validHm(value: string): boolean {
  try {
    parseHm(value);
    return true;
  } catch {
    return false;
  }
}

/** What is wrong with the draft, or null when it can be saved. */
export function recurrenceDraftError(draft: RecurrenceDraft): string | null {
  if (draft.days.length === 0) return "Pick at least one weekday";
  if (!validHm(draft.start)) return "Set a start time";
  if (draft.end && !validHm(draft.end)) return "The end time is not valid";
  return null;
}

/** Draft → the `{ days, start, end? }` object the API stores, or null while it is incomplete. */
export function draftToRecurrence(draft: RecurrenceDraft): WeeklyRecurrence | null {
  if (recurrenceDraftError(draft)) return null;
  const days = [...new Set(draft.days)].sort((a, b) => a - b);
  return draft.end ? { days, start: draft.start, end: draft.end } : { days, start: draft.start };
}

/** Stored JSON (untrusted shape) → draft; an unreadable value gives the empty draft. */
export function recurrenceFromJson(json: unknown): RecurrenceDraft {
  if (typeof json !== "object" || json === null) return { ...EMPTY_DRAFT };
  const raw = json as { days?: unknown; start?: unknown; end?: unknown };
  const days = Array.isArray(raw.days) ? raw.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6) : [];
  return {
    days: [...new Set(days)].sort((a, b) => a - b),
    start: typeof raw.start === "string" && validHm(raw.start) ? raw.start : EMPTY_DRAFT.start,
    end: typeof raw.end === "string" && validHm(raw.end) ? raw.end : "",
  };
}

/** True when the weekly range runs past midnight (end at or before start). */
export function runsPastMidnight(draft: RecurrenceDraft): boolean {
  if (!draft.end || !validHm(draft.start) || !validHm(draft.end)) return false;
  return parseHm(draft.end) <= parseHm(draft.start);
}

export interface ScheduleInput {
  isRecurring: boolean;
  /** Stored recurrence JSON (any shape: it is validated here). */
  recurrenceJson?: unknown;
  /** The stored human text, e.g. "Every Saturday 17:00-22:00". */
  recurrenceRule?: string | null;
  /** ISO instants */
  startsAt?: string | null;
  expiresAt?: string | null;
}

/** "Every Saturday 17:00-22:00 · until Dec 31, 2026" or "Dec 12, 2026, 5:00 PM → Dec 31, 2026, 11:59 PM" (Dili time). */
export function scheduleSummary(item: ScheduleInput): string {
  const startsAt = item.startsAt ? new Date(item.startsAt) : null;
  const expiresAt = item.expiresAt ? new Date(item.expiresAt) : null;

  if (item.isRecurring) {
    const rule = recurrenceFromJson(item.recurrenceJson);
    const recurrence = draftToRecurrence(rule);
    const text = item.recurrenceRule?.trim() || (recurrence ? describeRecurrence(recurrence) : "Weekly (no days set)");
    return expiresAt ? `${text} · until ${formatDiliDate(expiresAt)}` : text;
  }

  if (startsAt && expiresAt) return `${formatDiliDateTime(startsAt)} → ${formatDiliDateTime(expiresAt)}`;
  if (startsAt) return `From ${formatDiliDateTime(startsAt)}`;
  if (expiresAt) return `Until ${formatDiliDateTime(expiresAt)}`;
  return "No dates set";
}
