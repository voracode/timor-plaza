"use client";

import { AlertTriangle, Inbox } from "lucide-react";
import { useState } from "react";
import { useCan } from "@/components/admin/providers";
import { DataTable, EmptyState, StatusBadge, type Column } from "@/components/admin/ui";
import { formatDiliDateTime, formatUsd } from "@/lib/format";
import { InquiryDrawer } from "./inquiry-drawer";
import {
  DEPARTMENT_LABELS,
  INQUIRY_STATUSES,
  LEAD_STAGES,
  STAGE_LABELS,
  STATUS_LABELS,
  TYPE_LABELS,
  isClosedStage,
  type Assignee,
  type InquiryDto,
  type InquiryStatus,
  type LeadStage,
} from "./types";
import { useInquiryUpdate } from "./use-inquiry-update";

type Mode = "general" | "leasing";

interface Override {
  status?: InquiryStatus;
  leadStage?: LeadStage;
}

function InlineSelect<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void; disabled?: boolean }) {
  return (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as T)}
      className="h-8 max-w-full rounded-full border border-line bg-background px-3 text-xs font-semibold disabled:opacity-60"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

const STATUS_OPTIONS = INQUIRY_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }));
const STAGE_OPTIONS = LEAD_STAGES.map((s) => ({ value: s, label: STAGE_LABELS[s] }));

/**
 * Table for the general inbox and for the leasing leads' table view. Click a name to open the detail
 * drawer; the status (and lead stage) can also be changed in place when the role may update.
 */
export function InquiryTable({ rows, mode, assignees, filtered }: { rows: InquiryDto[]; mode: Mode; assignees: Assignee[]; filtered: boolean }) {
  const can = useCan();
  const update = useInquiryUpdate();
  const canUpdate = can(mode === "leasing" ? "leasingInquiry:update" : "inquiry:update");

  const [seen, setSeen] = useState(rows);
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  if (seen !== rows) {
    setSeen(rows);
    setOverrides({});
  }

  const [selected, setSelected] = useState<InquiryDto | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function change(row: InquiryDto, patch: { status: InquiryStatus } | { leadStage: LeadStage }) {
    setBusy(row.id);
    // Closing a lead resolves it on the server unless a status is sent too.
    const optimistic: Override = "leadStage" in patch ? { leadStage: patch.leadStage, ...(isClosedStage(patch.leadStage) ? { status: "RESOLVED" as const } : {}) } : { status: patch.status };
    setOverrides((o) => ({ ...o, [row.id]: { ...o[row.id], ...optimistic } }));
    const result = await update(row.id, patch, "Updated.");
    setBusy(null);
    if (!result) {
      setOverrides((o) => {
        const { [row.id]: _undo, ...rest } = o;
        return rest;
      });
    }
  }

  const view: InquiryDto[] = rows.map((r) => {
    const o = overrides[r.id];
    return o ? { ...r, ...(o.status ? { status: o.status } : {}), ...(o.leadStage ? { leadStage: o.leadStage } : {}) } : r;
  });

  const columns: Column<InquiryDto>[] = [
    {
      key: "who",
      header: "From",
      cell: (r) => (
        <button type="button" onClick={() => setSelected(rows.find((x) => x.id === r.id) ?? r)} className="block max-w-[16rem] text-left">
          <span className="flex items-center gap-1.5">
            <span className="truncate font-semibold hover:text-ocean-ink hover:underline">{r.fullName}</span>
            {r.isUrgent ? (
              <>
                <AlertTriangle className="size-3.5 shrink-0 text-crimson" aria-hidden />
                <span className="sr-only">Urgent</span>
              </>
            ) : null}
          </span>
          <span className="block truncate text-xs font-normal text-muted">{r.companyName ? `${r.companyName} · ${r.email}` : r.email}</span>
        </button>
      ),
    },
    mode === "leasing"
      ? {
          key: "interest",
          header: "Space / budget",
          cell: (r) => (
            <span className="block text-sm">
              <span className="font-semibold">{r.space?.code ?? "–"}</span>
              {r.budgetUsd !== null ? <span className="block text-xs text-muted tabular-nums">{formatUsd(r.budgetUsd)} budget</span> : null}
            </span>
          ),
        }
      : {
          key: "topic",
          header: "Topic",
          cell: (r) => (
            <span className="block text-sm">
              <span className="font-semibold">{TYPE_LABELS[r.type]}</span>
              <span className="block text-xs text-muted">{DEPARTMENT_LABELS[r.department]}</span>
            </span>
          ),
        },
    {
      key: "message",
      header: "Message",
      className: "hidden max-w-[20rem] xl:table-cell",
      cell: (r) => <span className="line-clamp-2 text-xs text-muted">{r.message}</span>,
    },
    ...(mode === "leasing"
      ? [
          {
            key: "stage",
            header: "Stage",
            cell: (r: InquiryDto) =>
              canUpdate ? (
                <InlineSelect label={`Lead stage for ${r.fullName}`} value={r.leadStage ?? "NEW"} options={STAGE_OPTIONS} disabled={busy === r.id} onChange={(leadStage) => void change(r, { leadStage })} />
              ) : (
                <StatusBadge status={r.leadStage ?? "NEW"} label={STAGE_LABELS[r.leadStage ?? "NEW"]} />
              ),
          } satisfies Column<InquiryDto>,
        ]
      : []),
    {
      key: "status",
      header: "Status",
      cell: (r) =>
        canUpdate ? (
          <InlineSelect label={`Status for ${r.fullName}`} value={r.status} options={STATUS_OPTIONS} disabled={busy === r.id} onChange={(status) => void change(r, { status })} />
        ) : (
          <StatusBadge status={r.status} label={STATUS_LABELS[r.status]} />
        ),
    },
    { key: "assignee", header: "Assigned to", className: "hidden lg:table-cell", cell: (r) => (r.assignee ? <span className="text-sm font-medium">{r.assignee.name}</span> : <span className="text-xs text-muted">Unassigned</span>) },
    { key: "received", header: "Received (Dili)", className: "whitespace-nowrap", cell: (r) => <span className="text-xs text-muted">{formatDiliDateTime(r.createdAt)}</span> },
  ];

  return (
    <>
      <DataTable
        caption={mode === "leasing" ? "Leasing leads" : "General inquiries"}
        columns={columns}
        rows={view}
        rowKey={(r) => r.id}
        empty={
          <EmptyState
            title={filtered ? "No enquiries match these filters" : mode === "leasing" ? "No leasing leads yet" : "The inbox is empty"}
            description={filtered ? "Try a different search or clear the filters." : "New enquiries from the public website appear here."}
            icon={<Inbox className="size-6" aria-hidden />}
          />
        }
      />
      <InquiryDrawer key={selected?.id ?? "closed"} inquiry={selected} assignees={assignees} onClose={() => setSelected(null)} />
    </>
  );
}
