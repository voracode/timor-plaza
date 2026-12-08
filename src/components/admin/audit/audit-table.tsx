"use client";

import { useState } from "react";
import { DataTable, EmptyState, type Column } from "@/components/admin/ui";
import { ROLE_LABELS } from "@/lib/rbac";
import { ActionBadge } from "./action-badge";
import { AuditDrawer } from "./audit-drawer";
import type { AuditRow } from "./types";

/** The log table. Click a time to open the full entry with its before/after diff. */
export function AuditTable({ rows, filtered }: { rows: AuditRow[]; filtered: boolean }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = selectedId ? (rows.find((r) => r.id === selectedId) ?? null) : null;

  const columns: Column<AuditRow>[] = [
    {
      key: "time",
      header: "Time (Dili)",
      className: "whitespace-nowrap",
      cell: (r) => (
        <button type="button" onClick={() => setSelectedId(r.id)} className="text-left font-semibold tabular-nums hover:text-ocean-ink hover:underline" aria-label={`Open entry from ${r.timeDili}`}>
          {r.timeDili.replace(" Asia/Dili", "")}
        </button>
      ),
    },
    {
      key: "actor",
      header: "Actor",
      cell: (r) =>
        r.actor ? (
          <span className="block min-w-0">
            <span className="font-medium">{r.actor.name}</span>
            <span className="block truncate text-xs text-muted">{ROLE_LABELS[r.actor.role]}</span>
          </span>
        ) : (
          <span className="text-muted">System</span>
        ),
    },
    { key: "action", header: "Action", cell: (r) => <ActionBadge action={r.action} /> },
    {
      key: "entity",
      header: "Entity",
      cell: (r) => (
        <span className="block min-w-0">
          <span className="font-medium">{r.entityType}</span>
          {r.entityId ? <span className="block max-w-[14rem] truncate font-mono text-xs text-muted">{r.entityId}</span> : null}
        </span>
      ),
    },
    { key: "ip", header: "IP", className: "hidden md:table-cell font-mono text-xs", cell: (r) => r.ipAddress ?? <span className="text-muted">—</span> },
  ];

  return (
    <>
      <DataTable
        caption="Audit log entries, newest first"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        empty={<EmptyState title={filtered ? "No entries match these filters" : "Nothing recorded yet"} description={filtered ? "Widen the date range or clear the filters." : "Actions in the panel will appear here."} />}
      />
      {selected ? <AuditDrawer key={selected.id} entry={selected} onClose={() => setSelectedId(null)} /> : null}
    </>
  );
}
