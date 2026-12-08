import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { z } from "zod";
import {
  DEPARTMENTS,
  GENERAL_TYPES,
  INQUIRY_STATUSES,
  LEAD_STAGES,
  toInquiryDto,
  type Assignee,
  type Department,
  type InquiryDto,
  type InquiryStatus,
  type InquiryType,
  type LeadStage,
} from "@/components/admin/inquiries/types";
import { getDb } from "@/lib/db";
import { endOfDiliDay, parseDiliLocalInput } from "@/lib/format";
import { can } from "@/lib/rbac";
import type { inquiryListQuerySchema } from "@/lib/validation/admin";
import { containsAny, paging, toPage, type AdminCtx } from "@/server/admin/context";
import { listInquiries } from "@/server/admin/inbox";

export type RawSearchParams = Record<string, string | string[] | undefined>;

export const PAGE_SIZE = 25;
/** Leads loaded per board column. */
export const BOARD_COLUMN_SIZE = 50;

const first = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v) || undefined;
const oneOf = <T extends string>(value: string | undefined, allowed: readonly T[]): T | undefined => allowed.find((a) => a === value);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface InboxFilters {
  q?: string;
  status?: InquiryStatus;
  stage?: LeadStage;
  assignedToId?: string;
  department?: Department;
  type?: Exclude<InquiryType, "LEASING">;
  /** Calendar days (Dili) as typed in the date inputs. */
  from?: string;
  to?: string;
  page: number;
}

export function parseFilters(sp: RawSearchParams): InboxFilters {
  const q = first(sp.q)?.trim().slice(0, 100) || undefined;
  const assigned = first(sp.assignedToId);
  const from = first(sp.from);
  const to = first(sp.to);
  const page = Number.parseInt(first(sp.page) ?? "1", 10);
  return {
    q,
    status: oneOf(first(sp.status), INQUIRY_STATUSES),
    stage: oneOf(first(sp.leadStage), LEAD_STAGES),
    assignedToId: assigned && /^[A-Za-z0-9_-]{1,40}$/.test(assigned) ? assigned : undefined,
    department: oneOf(first(sp.department), DEPARTMENTS),
    type: oneOf(first(sp.type), GENERAL_TYPES),
    from: from && DATE_RE.test(from) ? from : undefined,
    to: to && DATE_RE.test(to) ? to : undefined,
    page: Number.isFinite(page) && page >= 1 && page <= 10_000 ? page : 1,
  };
}

// ─── Staff who can be assigned ───────────────────────────────────────────────

/** Active staff who may handle general enquiries and/or leasing leads (by their role's update permission). */
export async function loadAssignees(): Promise<Assignee[]> {
  const users = await getDb().user.findMany({
    where: { isActive: true },
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
  });
  return users
    .map((u) => ({ id: u.id, name: u.name, general: can(u.role, "inquiry:update"), leasing: can(u.role, "leasingInquiry:update") }))
    .filter((u) => u.general || u.leasing);
}

// ─── General inbox ──────────────────────────────────────────────────────────

const INCLUDE = {
  leasingSpace: { select: { id: true, code: true, monthlyRateUsd: true, status: true } },
  assignedTo: { select: { id: true, name: true, email: true } },
} satisfies Prisma.InquiryInclude;

/**
 * The general inbox (contact / event booking / hotel group). The inbox service cannot filter by department
 * or received date, so this reads the same rows with the same safe columns (no IP address) and adds those.
 * Only reachable from a page that already required `inquiry:read`.
 */
export async function loadGeneral(f: InboxFilters) {
  const range: Prisma.DateTimeFilter = {};
  const from = f.from ? parseDiliLocalInput(`${f.from}T00:00`) : null;
  const to = f.to ? parseDiliLocalInput(`${f.to}T00:00`) : null;
  if (from) range.gte = from;
  if (to) range.lte = endOfDiliDay(to);

  const where: Prisma.InquiryWhereInput = {
    type: { in: f.type ? [f.type] : [...GENERAL_TYPES] },
    ...(f.status ? { status: f.status } : {}),
    ...(f.department ? { department: f.department } : {}),
    ...(f.assignedToId ? { assignedToId: f.assignedToId } : {}),
    ...(from || to ? { createdAt: range } : {}),
    ...containsAny(f.q, ["fullName", "email", "companyName", "message"] as const),
  };
  const paged = { page: f.page, pageSize: PAGE_SIZE };
  const db = getDb();
  const [rows, total] = await Promise.all([
    db.inquiry.findMany({
      where,
      include: INCLUDE,
      orderBy: [{ isUrgent: "desc" }, { createdAt: "desc" }],
      ...paging(paged),
      omit: { ipAddress: true },
    }),
    db.inquiry.count({ where }),
  ]);
  const page = toPage(rows, total, paged);
  return { ...page, items: page.items.map(toInquiryDto) };
}

// ─── Leasing leads ──────────────────────────────────────────────────────────

type LeadQuery = z.infer<typeof inquiryListQuerySchema>;

function leadQuery(f: InboxFilters, extra: Partial<LeadQuery>): LeadQuery {
  return {
    page: 1,
    pageSize: PAGE_SIZE,
    type: "LEASING",
    ...(f.q ? { q: f.q } : {}),
    ...(f.status ? { status: f.status } : {}),
    ...(f.assignedToId ? { assignedToId: f.assignedToId } : {}),
    ...extra,
  };
}

/** Paged table of leads (optionally one stage). */
export async function loadLeadTable(ctx: AdminCtx, f: InboxFilters) {
  const page = await listInquiries(ctx, leadQuery(f, { page: f.page, ...(f.stage ? { leadStage: f.stage } : {}) }));
  return { ...page, items: page.items.map(toInquiryDto) };
}

/** Everything the kanban needs: up to BOARD_COLUMN_SIZE leads per stage, plus the real count per stage. */
export async function loadLeadBoard(ctx: AdminCtx, f: InboxFilters): Promise<{ leads: InquiryDto[]; totals: Record<LeadStage, number> }> {
  const pages = await Promise.all(LEAD_STAGES.map((stage) => listInquiries(ctx, leadQuery(f, { pageSize: BOARD_COLUMN_SIZE, leadStage: stage }))));
  const totals = {} as Record<LeadStage, number>;
  const leads: InquiryDto[] = [];
  LEAD_STAGES.forEach((stage, i) => {
    const p = pages[i];
    totals[stage] = p?.total ?? 0;
    for (const row of p?.items ?? []) leads.push(toInquiryDto(row));
  });
  return { leads, totals };
}

/** Unhandled (status NEW) counts for the tab badges. */
export async function newCounts(role: string): Promise<{ leasing: number | null; general: number | null }> {
  const db = getDb();
  const [leasing, general] = await Promise.all([
    can(role, "leasingInquiry:read") ? db.inquiry.count({ where: { type: "LEASING", status: "NEW" } }) : null,
    can(role, "inquiry:read") ? db.inquiry.count({ where: { type: { in: [...GENERAL_TYPES] }, status: "NEW" } }) : null,
  ]);
  return { leasing, general };
}
