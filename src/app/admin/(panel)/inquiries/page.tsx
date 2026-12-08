import { Building2, KanbanSquare, MessageSquare, Table2 } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { InquiryFilters } from "@/components/admin/inquiries/inquiry-filters";
import { InquiryTable } from "@/components/admin/inquiries/inquiry-table";
import { LeadBoard } from "@/components/admin/inquiries/lead-board";
import {
  DEPARTMENTS,
  DEPARTMENT_LABELS,
  GENERAL_TYPES,
  INQUIRY_STATUSES,
  LEAD_STAGES,
  STAGE_LABELS,
  STATUS_LABELS,
  TYPE_LABELS,
} from "@/components/admin/inquiries/types";
import type { FilterSpec } from "@/components/admin/filter-bar";
import { Card, PageHeader, Pagination, listHref } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { can } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import { adminCtx } from "@/server/admin/context";
import { BOARD_COLUMN_SIZE, loadAssignees, loadGeneral, loadLeadBoard, loadLeadTable, newCounts, parseFilters, type RawSearchParams } from "./data";

export const metadata: Metadata = { title: "Inquiries & leads" };

type Tab = "leasing" | "general";

const first = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

function TabLink({ href, current, icon, label, count }: { href: string; current: boolean; icon: React.ReactNode; label: string; count: number | null }) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn(
        "inline-flex h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold transition-colors",
        current ? "border-ocean text-foreground" : "border-transparent text-muted hover:text-foreground",
      )}
    >
      {icon}
      {label}
      {count !== null && count > 0 ? <span className="rounded-full bg-crimson px-2 py-0.5 text-xs leading-none font-bold text-white tabular-nums">{count}</span> : null}
    </Link>
  );
}

export default async function InquiriesPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const user = await requirePagePermission(["inquiry:read", "leasingInquiry:read"]);
  const sp = await searchParams;
  const f = parseFilters(sp);

  const canLeasing = can(user.role, "leasingInquiry:read");
  const canGeneral = can(user.role, "inquiry:read");
  const requested = first(sp.tab);
  const tab: Tab = requested === "general" && canGeneral ? "general" : requested === "leasing" && canLeasing ? "leasing" : canLeasing ? "leasing" : "general";
  const view = tab === "leasing" && first(sp.view) === "table" ? "table" : "board";

  const ctx = adminCtx(user, await headers());
  const [assignees, counts] = await Promise.all([loadAssignees(), newCounts(user.role)]);
  const staff = assignees.filter((a) => (tab === "leasing" ? a.leasing : a.general));

  const statusFilter: FilterSpec = { name: "status", label: "Status", allLabel: "All statuses", options: INQUIRY_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] })) };
  const assigneeFilter: FilterSpec = { name: "assignedToId", label: "Assignee", allLabel: "Anyone", options: staff.map((a) => ({ value: a.id, label: a.name })) };

  const keep = (patch: Record<string, string | number | null>) => listHref("/admin/inquiries", {}, patch);

  let body: React.ReactNode;
  let title = "";
  let description = "";

  if (tab === "leasing") {
    title = "Leasing leads";
    description = "Prospective tenants moving through the leasing pipeline.";
    const filters: FilterSpec[] =
      view === "table"
        ? [{ name: "leadStage", label: "Stage", allLabel: "All stages", options: LEAD_STAGES.map((s) => ({ value: s, label: STAGE_LABELS[s] })) }, statusFilter, assigneeFilter]
        : [statusFilter, assigneeFilter];
    const filtered = Boolean(f.q || f.status || f.stage || f.assignedToId);

    if (view === "board") {
      const { leads, totals } = await loadLeadBoard(ctx, f);
      body = (
        <Card>
          <InquiryFilters searchPlaceholder="Search name, email, company, message…" filters={filters} />
          <LeadBoard leads={leads} totals={totals} pageSize={BOARD_COLUMN_SIZE} assignees={assignees} />
        </Card>
      );
    } else {
      const page = await loadLeadTable(ctx, f);
      body = (
        <Card>
          <InquiryFilters searchPlaceholder="Search name, email, company, message…" filters={filters} />
          <InquiryTable rows={page.items} mode="leasing" assignees={assignees} filtered={filtered} />
          <Pagination page={page.page} totalPages={page.totalPages} total={page.total} pageSize={page.pageSize} hrefFor={(p) => listHref("/admin/inquiries", sp, { page: p })} />
        </Card>
      );
    }
  } else {
    title = "General inbox";
    description = "Contact, event booking and hotel group enquiries from the public website.";
    const page = await loadGeneral(f);
    const filtered = Boolean(f.q || f.status || f.department || f.type || f.assignedToId || f.from || f.to);
    body = (
      <Card>
        <InquiryFilters
          searchPlaceholder="Search name, email, company, message…"
          dateRange
          filters={[
            { name: "type", label: "Type", allLabel: "All types", options: GENERAL_TYPES.map((t) => ({ value: t, label: TYPE_LABELS[t] })) },
            { name: "department", label: "Department", allLabel: "All departments", options: DEPARTMENTS.map((d) => ({ value: d, label: DEPARTMENT_LABELS[d] })) },
            statusFilter,
            assigneeFilter,
          ]}
        />
        <InquiryTable rows={page.items} mode="general" assignees={assignees} filtered={filtered} />
        <Pagination page={page.page} totalPages={page.totalPages} total={page.total} pageSize={page.pageSize} hrefFor={(p) => listHref("/admin/inquiries", sp, { page: p })} />
      </Card>
    );
  }

  return (
    <>
      <PageHeader title={title} description={description} />

      {canLeasing && canGeneral ? (
        <nav aria-label="Inbox views" className="mb-5 flex flex-wrap gap-1 border-b border-line">
          <TabLink href={keep({ tab: "leasing" })} current={tab === "leasing"} icon={<Building2 className="size-4" aria-hidden />} label="Leasing leads" count={counts.leasing} />
          <TabLink href={keep({ tab: "general" })} current={tab === "general"} icon={<MessageSquare className="size-4" aria-hidden />} label="General inbox" count={counts.general} />
        </nav>
      ) : null}

      {tab === "leasing" ? (
        <div className="mb-4 flex justify-end">
          <div role="group" aria-label="Leads layout" className="inline-flex rounded-full border border-line bg-surface p-1">
            {(
              [
                { key: "board", label: "Board", icon: <KanbanSquare className="size-4" aria-hidden /> },
                { key: "table", label: "Table", icon: <Table2 className="size-4" aria-hidden /> },
              ] as const
            ).map((v) => (
              <Link
                key={v.key}
                href={keep({ tab: canGeneral ? "leasing" : null, view: v.key === "board" ? null : "table" })}
                aria-current={view === v.key ? "true" : undefined}
                className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-4 text-sm font-semibold", view === v.key ? "bg-foreground text-background" : "text-muted hover:text-foreground")}
              >
                {v.icon}
                {v.label}
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {body}
    </>
  );
}
