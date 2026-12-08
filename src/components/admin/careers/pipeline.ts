import { diliDaysUntil } from "@/lib/format";

/** Pure helpers for the careers module (no React, no server imports) so they can be unit-tested. */

export const APPLICATION_STATUSES = ["NEW", "SCREENING", "INTERVIEW", "OFFERED", "HIRED", "REJECTED"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** The statuses the backend e-mails the applicant about when `notifyApplicant` is true. */
export const NOTIFIABLE_STATUSES: readonly ApplicationStatus[] = ["INTERVIEW", "OFFERED", "REJECTED"];

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  NEW: "New",
  SCREENING: "Screening",
  INTERVIEW: "Interview",
  OFFERED: "Offered",
  HIRED: "Hired",
  REJECTED: "Rejected",
};

export const STATUS_HINTS: Record<ApplicationStatus, string> = {
  NEW: "Not yet reviewed",
  SCREENING: "CV under review",
  INTERVIEW: "Invited to interview",
  OFFERED: "Offer made",
  HIRED: "Accepted and hired",
  REJECTED: "Not moving forward",
};

/** Applicant languages stored on the application (used for the status e-mail). */
export const LOCALE_NAMES: Record<string, string> = { en: "English", tet: "Tetun", pt: "Portuguese", id: "Indonesian" };

export function localeName(locale: string): string {
  return LOCALE_NAMES[locale] ?? "English";
}

export function isApplicationStatus(value: string): value is ApplicationStatus {
  return (APPLICATION_STATUSES as readonly string[]).includes(value);
}

export function isNotifiable(status: string): boolean {
  return (NOTIFIABLE_STATUSES as readonly string[]).includes(status);
}

/** Plain, serialisable applicant row shared by the board, the table and the detail page. */
export interface ApplicantItem {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: ApplicationStatus;
  locale: string;
  /** ISO instant. */
  createdAt: string;
  vacancyId: string | null;
  vacancyTitle: string | null;
  /** The vacancy's department, or the Talent Pool applicant's preferred department. */
  departmentName: string | null;
  mandarinRequired: boolean;
}

export interface ApplicantRowInput {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: string;
  locale: string;
  createdAt: Date;
  vacancyId: string | null;
  vacancy: { title: string; mandarinRequired: boolean; department: { nameEn: string } } | null;
  departmentInterest: { nameEn: string } | null;
}

export function toApplicantItem(row: ApplicantRowInput): ApplicantItem {
  return {
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone,
    status: isApplicationStatus(row.status) ? row.status : "NEW",
    locale: row.locale,
    createdAt: row.createdAt.toISOString(),
    vacancyId: row.vacancyId,
    vacancyTitle: row.vacancy?.title ?? null,
    departmentName: row.vacancy?.department.nameEn ?? row.departmentInterest?.nameEn ?? null,
    mandarinRequired: row.vacancy?.mandarinRequired ?? false,
  };
}

/** A move that is shown immediately while the request is in flight. `from` guards against stale overrides. */
export type StatusOverrides = Readonly<Record<string, { from: ApplicationStatus; to: ApplicationStatus }>>;

/** The override only applies while the server still reports the status it was made from. */
export function effectiveStatus(item: Pick<ApplicantItem, "id" | "status">, overrides: StatusOverrides): ApplicationStatus {
  const o = overrides[item.id];
  return o && o.from === item.status ? o.to : item.status;
}

export function groupByStatus<T>(items: readonly T[], statusOf: (item: T) => ApplicationStatus): Record<ApplicationStatus, T[]> {
  const groups = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, [] as T[]])) as Record<ApplicationStatus, T[]>;
  for (const item of items) groups[statusOf(item)].push(item);
  return groups;
}

/** Department filter (the API has none): match on the department name of the vacancy / preferred department. */
export function matchesDepartment(item: Pick<ApplicantItem, "departmentName">, departmentName: string | null): boolean {
  return !departmentName || item.departmentName === departmentName;
}

export type DeadlineInfo = { kind: "none" } | { kind: "expired" } | { kind: "open"; daysLeft: number };

/** Deadline state in Dili calendar days; a deadline passed by even a minute is "expired". */
export function deadlineInfo(deadlineAt: Date | null | undefined, now: Date): DeadlineInfo {
  if (!deadlineAt) return { kind: "none" };
  if (deadlineAt.getTime() <= now.getTime()) return { kind: "expired" };
  return { kind: "open", daysLeft: diliDaysUntil(deadlineAt, now) };
}

/** Rich-text editors emit `<br>` / `<p></p>` when empty; treat those as "no content". */
export function isRichTextEmpty(html: string): boolean {
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim() === "";
}

/** "" → null, "12.5" → 12.5, garbage → NaN (caller reports it). */
export function parseMoneyInput(value: string): number | null {
  const v = value.trim();
  if (v === "") return null;
  return /^\d+(\.\d{1,2})?$/.test(v) ? Number(v) : Number.NaN;
}

/** Filename from a Content-Disposition header (RFC 5987 `filename*` first), else null. */
export function filenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const star = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(header);
  if (star?.[1]) {
    try {
      return decodeURIComponent(star[1].trim());
    } catch {
      /* fall through to the plain filename */
    }
  }
  const plain = /filename\s*=\s*"([^"]+)"/.exec(header) ?? /filename\s*=\s*([^;]+)/.exec(header);
  return plain?.[1]?.trim() || null;
}
