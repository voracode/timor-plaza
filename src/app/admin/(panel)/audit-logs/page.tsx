import { Lock } from "lucide-react";
import type { Metadata } from "next";
import { ExportCsvButton } from "@/components/admin/audit/export-button";
import { AuditTable } from "@/components/admin/audit/audit-table";
import { DateRangeFilter } from "@/components/admin/audit/date-range-filter";
import type { Json } from "@/components/admin/audit/json-diff";
import { AUDIT_ACTIONS, ACTION_LABELS, KNOWN_ENTITY_TYPES, type AuditRow } from "@/components/admin/audit/types";
import { FilterBar } from "@/components/admin/filter-bar";
import { Card, PageHeader, Pagination, listHref } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { can, ROLE_LABELS } from "@/lib/rbac";
import { auditListQuerySchema, userListQuerySchema } from "@/lib/validation/admin";
import { listAuditLogs } from "@/server/admin/audit-logs";
import { listUsers } from "@/server/admin/users";

export const metadata: Metadata = { title: "Audit log" };

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default async function AuditLogsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requirePagePermission("auditLog:read");
  const sp = await searchParams;

  // The URL carries plain Dili calendar days; the API wants instants, so widen them to the whole day (+09:00).
  const fromDay = DAY.test(first(sp.from) ?? "") ? first(sp.from) : undefined;
  const toDay = DAY.test(first(sp.to) ?? "") ? first(sp.to) : undefined;
  const apiFilters: Record<string, string> = {};
  const put = (key: string, value: string | undefined) => {
    if (value) apiFilters[key] = value;
  };
  put("q", first(sp.q));
  put("actorId", first(sp.actorId));
  put("action", first(sp.action));
  put("entityType", first(sp.entityType));
  put("from", fromDay ? `${fromDay}T00:00:00+09:00` : undefined);
  put("to", toDay ? `${toDay}T23:59:59.999+09:00` : undefined);

  const parsed = auditListQuerySchema.safeParse({ ...apiFilters, page: first(sp.page), pageSize: "50" });
  const query = parsed.success ? parsed.data : auditListQuerySchema.parse({ pageSize: "50" });
  const filters = parsed.success ? apiFilters : {};

  const [result, staff] = await Promise.all([listAuditLogs(query), listUsers(userListQuerySchema.parse({ pageSize: "100" }))]);

  const rows: AuditRow[] = result.items.map((r) => ({
    id: r.id,
    action: r.action,
    entityType: r.entityType,
    entityId: r.entityId,
    actor: r.actor ? { id: r.actor.id, name: r.actor.name, email: r.actor.email, role: r.actor.role } : null,
    ipAddress: r.ipAddress,
    userAgent: r.userAgent,
    timeDili: r.createdAtDili,
    timeUtc: r.createdAt.toISOString(),
    before: r.beforeJson as Json | null,
    after: r.afterJson as Json | null,
  }));

  const currentType = first(sp.entityType);
  const entityTypes = [...new Set<string>([...KNOWN_ENTITY_TYPES, ...(currentType ? [currentType] : [])])].sort();
  const canExport = can(user.role, "auditLog:export");

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Who did what, when and from where. Times are Dili time (Asia/Dili, UTC+9)."
        actions={canExport ? <ExportCsvButton query={filters} /> : undefined}
      />

      <p className="mb-4 flex items-start gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">
        <Lock className="mt-0.5 size-4 shrink-0 text-ocean-ink" aria-hidden />
        <span>
          <b className="text-foreground">Entries cannot be edited or deleted.</b> The log is append-only and the database rejects any change to existing entries, for every role including Super Admin.
          {canExport ? " Exporting is itself recorded." : ""}
        </span>
      </p>

      <Card>
        <FilterBar
          searchPlaceholder="Search entity id or IP"
          filters={[
            { name: "actorId", label: "Actor", allLabel: "All actors", options: staff.items.map((u) => ({ value: u.id, label: `${u.name} (${ROLE_LABELS[u.role]})` })) },
            { name: "action", label: "Action", allLabel: "All actions", options: AUDIT_ACTIONS.map((a) => ({ value: a, label: ACTION_LABELS[a] })) },
            { name: "entityType", label: "Entity type", allLabel: "All entities", options: entityTypes.map((t) => ({ value: t, label: t })) },
          ]}
        >
          <DateRangeFilter />
        </FilterBar>
        <AuditTable rows={rows} filtered={Object.keys(filters).length > 0} />
        <Pagination page={result.page} totalPages={result.totalPages} total={result.total} pageSize={result.pageSize} hrefFor={(page) => listHref("/admin/audit-logs", sp, { page })} />
      </Card>
    </>
  );
}
