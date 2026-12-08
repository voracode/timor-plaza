/**
 * Currency (USD) and time (Asia/Dili) utilities.
 *
 * Rules for the whole codebase:
 *  - Money is USD only. Store as Decimal(12,2) / integer cents, format with
 *    `formatUsd` (always en-US so "$10.00" reads the same in every locale).
 *  - Timestamps are stored as UTC instants. Anything a human reads — opening
 *    hours, event schedules, promo expiry, job deadlines, audit logs — is
 *    evaluated and displayed in Asia/Dili (UTC+09:00, no daylight saving).
 *
 * Arithmetic uses the fixed +09:00 offset (Timor-Leste has no DST) so it is
 * deterministic on every runtime; display goes through Intl with the IANA
 * zone name so it stays correct if tz rules ever change.
 */

// ─── Constants ───────────────────────────────────────────────────────────────

export const DILI_TIME_ZONE = "Asia/Dili" as const;
export const DILI_UTC_OFFSET_MINUTES = 9 * 60;

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;
const DILI_OFFSET_MS = DILI_UTC_OFFSET_MINUTES * MS_PER_MINUTE;

/**
 * Maps our site locales to a BCP-47 tag Intl understands. Tetun has no CLDR data, so it uses
 * Portuguese conventions. Thai is pinned to the Gregorian calendar (not Buddhist-era years) and
 * Khmer / Lao / Burmese to Latin digits, so dates and times match the opening-hours text, which
 * is always written with digits 0–9.
 */
const INTL_LOCALES: Record<string, string> = {
  en: "en-US",
  tet: "pt-PT",
  pt: "pt-PT",
  id: "id-ID",
  ms: "ms-MY",
  fil: "fil-PH",
  km: "km-KH-u-nu-latn",
  my: "my-MM-u-nu-latn",
  th: "th-TH-u-ca-gregory-nu-latn",
  lo: "lo-LA-u-nu-latn",
  vi: "vi-VN",
  ko: "ko-KR",
  ja: "ja-JP",
};

export function toIntlLocale(locale: string): string {
  return INTL_LOCALES[locale] ?? INTL_LOCALES.en!;
}

// ─── Money (USD) ─────────────────────────────────────────────────────────────

/** number, numeric string, or a Prisma `Decimal` (anything with a numeric `toString`). */
export type MoneyInput = number | string | { toString(): string };

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function toNumber(amount: MoneyInput): number {
  const n = typeof amount === "number" ? amount : Number(amount.toString());
  if (!Number.isFinite(n)) {
    throw new RangeError(`Invalid money amount: ${String(amount)}`);
  }
  return n;
}

/** `10` → `$10.00`, `"1234.5"` → `$1,234.50`. */
export function formatUsd(amount: MoneyInput): string {
  return usdFormatter.format(toNumber(amount));
}

/** Commercial leasing rate: `25` → `$25.00 / sqm / month`. */
export function formatUsdPerSqm(amount: MoneyInput): string {
  return `${formatUsd(amount)} / sqm / month`;
}

/** Whole-unit monthly rate: `1800` → `$1,800.00 / month`. */
export function formatUsdPerMonth(amount: MoneyInput): string {
  return `${formatUsd(amount)} / month`;
}

export function usdToCents(amount: MoneyInput): number {
  return Math.round(toNumber(amount) * 100);
}

export function centsToUsd(cents: number): number {
  if (!Number.isInteger(cents)) {
    throw new RangeError(`Cents must be an integer, got ${cents}`);
  }
  return cents / 100;
}

// ─── Dili clock ──────────────────────────────────────────────────────────────

export interface DiliParts {
  year: number;
  /** 1–12 */
  month: number;
  day: number;
  /** 0–23 */
  hour: number;
  minute: number;
  second: number;
  /** 0 = Sunday … 6 = Saturday */
  weekday: number;
}

export function getDiliParts(date: Date): DiliParts {
  const shifted = new Date(date.getTime() + DILI_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    weekday: shifted.getUTCDay(),
  };
}

/**
 * Builds the UTC instant for a wall-clock time in Dili.
 * Out-of-range days/hours roll over (day 32 → next month, hour 24 → next day).
 */
export function diliToUtc(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): Date {
  return new Date(
    Date.UTC(year, month - 1, day, hour, minute, second) - DILI_OFFSET_MS,
  );
}

export function startOfDiliDay(date: Date): Date {
  const p = getDiliParts(date);
  return diliToUtc(p.year, p.month, p.day);
}

/** Last millisecond of the Dili calendar day containing `date`. */
export function endOfDiliDay(date: Date): Date {
  const p = getDiliParts(date);
  return new Date(diliToUtc(p.year, p.month, p.day + 1).getTime() - 1);
}

const LOCAL_INPUT_RE = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * Parses an `<input type="datetime-local">` value ("2026-12-31T17:00") as Dili
 * wall-clock time and returns the UTC instant to store. Returns null if invalid.
 */
export function parseDiliLocalInput(value: string): Date | null {
  const m = LOCAL_INPUT_RE.exec(value.trim());
  if (!m) return null;
  const [year, month, day, hour, minute, second] = m
    .slice(1)
    .map((part) => (part === undefined ? 0 : Number(part))) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    return null;
  }
  const result = diliToUtc(year, month, day, hour, minute, second);
  // Reject rolled-over dates such as 2026-02-31.
  const back = getDiliParts(result);
  return back.month === month && back.day === day ? result : null;
}

/** Inverse of `parseDiliLocalInput`: UTC instant → "YYYY-MM-DDTHH:mm" in Dili. */
export function toDiliLocalInput(date: Date): string {
  const p = getDiliParts(date);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

// ─── Display formatting (always Asia/Dili) ───────────────────────────────────

export type DateInput = Date | string | number;

function toDate(input: DateInput): Date {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    throw new RangeError(`Invalid date: ${String(input)}`);
  }
  return d;
}

function dili(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(toIntlLocale(locale), {
    ...options,
    timeZone: DILI_TIME_ZONE,
  });
}

/** "Dec 8, 2026" */
export function formatDiliDate(
  date: DateInput,
  locale = "en",
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
): string {
  return dili(locale, options).format(toDate(date));
}

/** "5:00 PM" (en) / "17:00" (pt, id) */
export function formatDiliTime(
  date: DateInput,
  locale = "en",
  options: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" },
): string {
  return dili(locale, options).format(toDate(date));
}

/** "Dec 8, 2026, 5:00 PM" */
export function formatDiliDateTime(
  date: DateInput,
  locale = "en",
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" },
): string {
  return dili(locale, options).format(toDate(date));
}

/** Weekday name, e.g. "Saturday". */
export function formatDiliWeekday(
  date: DateInput,
  locale = "en",
  style: "long" | "short" = "long",
): string {
  return dili(locale, { weekday: style }).format(toDate(date));
}

/** Live clock for the admin dashboard: "Tue 17:05:09". */
export function formatDiliClock(date: DateInput, locale = "en"): string {
  return dili(locale, {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(toDate(date));
}

/** Audit-log timestamp, unambiguous and sortable: "2026-12-08 17:05:09 Asia/Dili". */
export function formatAuditTimestamp(date: DateInput): string {
  const p = getDiliParts(toDate(date));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)} ${DILI_TIME_ZONE}`;
}

// ─── Opening hours ("Open now" / "Closed") ───────────────────────────────────

export const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type DayKey = (typeof DAY_KEYS)[number];

/** "HH:mm" in Dili time. `close` may be "24:00". If `close <= open` the range runs past midnight. */
export interface TimeRange {
  open: string;
  close: string;
}

/** A day that is missing or `[]` is closed. A whole `null` means hours are unknown. */
export type OpeningHours = Partial<Record<DayKey, TimeRange[]>>;

export type OpenStatus =
  | { state: "unknown" }
  | { state: "open"; closesAt: Date }
  | { state: "closed"; opensAt: Date | null };

const HM_RE = /^(?:([01]\d|2[0-3]):([0-5]\d)|24:00)$/;

export function parseHm(value: string): number {
  const m = HM_RE.exec(value);
  if (!m) throw new RangeError(`Invalid time "${value}", expected HH:mm`);
  if (value === "24:00") return 24 * 60;
  return Number(m[1]) * 60 + Number(m[2]);
}

interface Interval {
  start: number;
  end: number;
}

function intervalsAround(hours: OpeningHours, now: Date): Interval[] {
  const today = getDiliParts(now);
  const out: Interval[] = [];

  // Yesterday's late-night ranges can still be running; look a week ahead for the next opening.
  for (let offset = -1; offset <= 8; offset++) {
    const dayStart = diliToUtc(today.year, today.month, today.day + offset);
    const weekday = DAY_KEYS[getDiliParts(dayStart).weekday]!;
    for (const range of hours[weekday] ?? []) {
      const open = parseHm(range.open);
      const close = parseHm(range.close);
      // open === close is treated as a full 24 hours.
      const durationMin = close > open ? close - open : close - open + 24 * 60;
      const start = dayStart.getTime() + open * MS_PER_MINUTE;
      out.push({ start, end: start + durationMin * MS_PER_MINUTE });
    }
  }

  out.sort((a, b) => a.start - b.start);

  // Merge touching/overlapping ranges so "closes at" is the real closing time.
  const merged: Interval[] = [];
  for (const iv of out) {
    const last = merged[merged.length - 1];
    if (last && iv.start <= last.end) last.end = Math.max(last.end, iv.end);
    else merged.push({ ...iv });
  }
  return merged;
}

export function getOpenStatus(
  hours: OpeningHours | null | undefined,
  now: Date = new Date(),
): OpenStatus {
  if (!hours || Object.keys(hours).length === 0) return { state: "unknown" };

  const t = now.getTime();
  const intervals = intervalsAround(hours, now);

  const current = intervals.find((iv) => iv.start <= t && t < iv.end);
  if (current) return { state: "open", closesAt: new Date(current.end) };

  const next = intervals.find((iv) => iv.start > t);
  return { state: "closed", opensAt: next ? new Date(next.start) : null };
}

// ─── Recurring weekly events ─────────────────────────────────────────────────

/** e.g. Saturday Night Market → { days: [6], start: "17:00", end: "22:00" } */
export interface WeeklyRecurrence {
  /** 0 = Sunday … 6 = Saturday */
  days: number[];
  start: string;
  /** Omit for open-ended items such as the Friday livestream. */
  end?: string | null;
}

export interface Occurrence {
  startsAt: Date;
  endsAt: Date | null;
  /** True while `now` is inside [startsAt, endsAt). Always false when `endsAt` is null. */
  isLive: boolean;
}

/** The occurrence happening now, or the next upcoming one. */
export function getNextOccurrence(
  rule: WeeklyRecurrence,
  now: Date = new Date(),
): Occurrence | null {
  const days = new Set(rule.days);
  if (days.size === 0) return null;

  const startMin = parseHm(rule.start);
  const endMin = rule.end ? parseHm(rule.end) : null;
  const today = getDiliParts(now);
  const t = now.getTime();

  for (let offset = -1; offset <= 7; offset++) {
    const dayStart = diliToUtc(today.year, today.month, today.day + offset);
    if (!days.has(getDiliParts(dayStart).weekday)) continue;

    const startsAt = new Date(dayStart.getTime() + startMin * MS_PER_MINUTE);
    let endsAt: Date | null = null;
    if (endMin !== null) {
      const durationMin = endMin > startMin ? endMin - startMin : endMin - startMin + 24 * 60;
      endsAt = new Date(startsAt.getTime() + durationMin * MS_PER_MINUTE);
    }

    const finishesAfterNow = (endsAt ?? startsAt).getTime() > t;
    if (finishesAfterNow) {
      return {
        startsAt,
        endsAt,
        isLive: endsAt !== null && startsAt.getTime() <= t && t < endsAt.getTime(),
      };
    }
  }
  return null;
}

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/**
 * Human text for a weekly rule, used when an editor does not type one:
 * `{ days:[6], start:"17:00", end:"22:00" }` → "Every Saturday 17:00-22:00".
 */
export function describeRecurrence(rule: WeeklyRecurrence): string {
  const days = [...new Set(rule.days)].sort((a, b) => a - b).map((d) => WEEKDAY_NAMES[d] ?? "?");
  const when =
    days.length === 7
      ? "day"
      : days.length === 1
        ? days[0]!
        : `${days.slice(0, -1).join(", ")} and ${days[days.length - 1]}`;
  return `Every ${when} ${rule.start}${rule.end ? `-${rule.end}` : ""}`;
}

// ─── Promo / event windows ───────────────────────────────────────────────────

export interface Window {
  startsAt?: Date | null;
  expiresAt?: Date | null;
}

/** Past its expiry instant → must be archived and hidden from the public site. */
export function isExpired(
  expiresAt: Date | null | undefined,
  now: Date = new Date(),
): boolean {
  return expiresAt != null && expiresAt.getTime() <= now.getTime();
}

/** True when `now` is after `startsAt` (if any) and before `expiresAt` (if any). */
export function isWithinWindow(window: Window, now: Date = new Date()): boolean {
  const t = now.getTime();
  if (window.startsAt && window.startsAt.getTime() > t) return false;
  return !isExpired(window.expiresAt, now);
}

/** Whole Dili calendar days left until `expiresAt` (0 = expires today). */
export function diliDaysUntil(expiresAt: Date, now: Date = new Date()): number {
  const a = startOfDiliDay(now).getTime();
  const b = startOfDiliDay(expiresAt).getTime();
  return Math.round((b - a) / MS_PER_DAY);
}
