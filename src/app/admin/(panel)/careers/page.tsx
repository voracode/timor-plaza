import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CareersTabs } from "@/components/admin/careers/careers-tabs";
import { deadlineInfo } from "@/components/admin/careers/pipeline";
import { FilterBar } from "@/components/admin/filter-bar";
import { Card, DataTable, EmptyState, PageHeader, Pagination, StatusBadge, humanize, listHref, type Column } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { requirePagePermission } from "@/lib/auth-guards";
import { formatDiliDateTime } from "@/lib/format";
import { can } from "@/lib/rbac";
import { vacancyListQuerySchema } from "@/lib/validation/admin";
import { listCategories } from "@/server/admin/buildings";
import { listVacancies } from "@/server/admin/careers";

export const metadata: Metadata = { title: "Careers" };

const PAGE_SIZE = 25;
/** The list API has no location filter, so load a generous window and filter/paginate it here. */
const WINDOW = 100;

type Vacancy = Awaited<ReturnType<typeof listVacancies>>["items"][number];
type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const LOCATION_LABEL = { DILI: "Dili", HERA: "Hera" } as const;

export default async function CareersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requirePagePermission("vacancy:read");
  const sp = await searchParams;

  const parsed = vacancyListQuerySchema.safeParse({ q: first(sp.q), status: first(sp.status), departmentId: first(sp.departmentId), page: 1, pageSize: WINDOW });
  const query = parsed.success ? parsed.data : vacancyListQuerySchema.parse({ page: 1, pageSize: WINDOW });
  const location = first(sp.location) === "DILI" || first(sp.location) === "HERA" ? (first(sp.location) as "DILI" | "HERA") : undefined;

  const [result, departments] = await Promise.all([listVacancies(query), listCategories("JOB_DEPARTMENT")]);
  const filtered = location ? result.items.filter((v) => v.location === location) : result.items;

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number.parseInt(first(sp.page) ?? "1", 10) || 1), totalPages);
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const now = new Date();

  const canApplicants = can(user.role, "application:read");

  const columns: Column<Vacancy>[] = [
    {
      key: "title",
      header: "Vacancy",
      cell: (v) => <span>{v.title}</span>,
    },
    { key: "department", header: "Department", cell: (v) => v.department.nameEn, className: "whitespace-nowrap" },
    { key: "location", header: "Location", cell: (v) => LOCATION_LABEL[v.location], className: "whitespace-nowrap" },
    { key: "type", header: "Type", cell: (v) => humanize(v.employmentType), className: "whitespace-nowrap" },
    { key: "status", header: "Status", cell: (v) => <StatusBadge status={v.status} /> },
    {
      key: "deadline",
      header: "Deadline (Dili)",
      className: "whitespace-nowrap",
      cell: (v) => {
        const info = deadlineInfo(v.deadlineAt, now);
        if (info.kind === "none") return <span className="text-muted">No deadline</span>;
        return (
          <div className="flex flex-col items-start gap-1">
            <span className="tabular-nums">{formatDiliDateTime(v.deadlineAt as Date)}</span>
            {info.kind === "expired" ? (
              <Badge tone="crimson">{v.status === "OPEN" ? "Expired, still open" : "Expired"}</Badge>
            ) : v.status === "OPEN" ? (
              <span className="text-xs text-muted">{info.daysLeft === 0 ? "Closes today" : `${info.daysLeft} day${info.daysLeft === 1 ? "" : "s"} left`}</span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "applicants",
      header: "Applicants",
      className: "text-right tabular-nums",
      cell: (v) =>
        canApplicants && v._count.applications > 0 ? (
          <Link href={`/admin/careers/applicants?vacancyId=${v.id}`} className="font-semibold text-ocean-ink hover:underline">
            {v._count.applications}
          </Link>
        ) : (
          v._count.applications
        ),
    },
    { key: "mandarin", header: "Mandarin", cell: (v) => (v.mandarinRequired ? <Badge tone="ocean">Mandarin</Badge> : <span className="text-muted">-</span>) },
  ];

  const filtering = Boolean(query.q || query.status || query.departmentId || location);

  return (
    <>
      <PageHeader
        title="Careers"
        description="Vacancies published on the careers page. Applications arrive in the Applicants pipeline."
        actions={
          can(user.role, "vacancy:create") ? (
            <Link href="/admin/careers/new" className={buttonVariants({ size: "sm" })}>
              <Plus className="size-4" aria-hidden />
              New vacancy
            </Link>
          ) : null
        }
      />
      <CareersTabs active="vacancies" showApplicants={canApplicants} />

      <Card>
        <FilterBar
          searchPlaceholder="Search vacancy title…"
          filters={[
            { name: "departmentId", label: "Department", allLabel: "All departments", options: departments.map((d) => ({ value: d.id, label: d.nameEn })) },
            { name: "status", label: "Status", allLabel: "All statuses", options: [{ value: "OPEN", label: "Open" }, { value: "CLOSED", label: "Closed" }, { value: "DRAFT", label: "Draft" }] },
            { name: "location", label: "Location", allLabel: "All locations", options: [{ value: "DILI", label: "Dili" }, { value: "HERA", label: "Hera" }] },
          ]}
        />
        <DataTable
          caption="Vacancies"
          columns={columns}
          rows={rows}
          rowKey={(v) => v.id}
          rowHref={(v) => `/admin/careers/${v.id}`}
          empty={
            <EmptyState
              title={filtering ? "No vacancies match these filters" : "No vacancies yet"}
              description={filtering ? "Try a different search or clear the filters." : "Create the first vacancy to start receiving applications."}
              action={
                !filtering && can(user.role, "vacancy:create") ? (
                  <Link href="/admin/careers/new" className={buttonVariants({ size: "sm" })}>
                    New vacancy
                  </Link>
                ) : null
              }
            />
          }
        />
        <Pagination page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} hrefFor={(p) => listHref("/admin/careers", sp, { page: p })} />
      </Card>
      {result.total > WINDOW ? <p className="mt-3 text-xs text-muted">Showing the first {WINDOW} of {result.total} matching vacancies. Narrow the search to see the rest.</p> : null}
    </>
  );
}
