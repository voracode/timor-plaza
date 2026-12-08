"use client";

import { GripVertical, LayoutGrid, Mail, Phone, Table2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type DragEvent } from "react";
import { adminFetch, errorMessage } from "@/components/admin/api";
import { useCan, useToast } from "@/components/admin/providers";
import { Card, DataTable, EmptyState, type Column } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { formatDiliDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApplicantStatusBadge } from "./applicant-status-badge";
import {
  APPLICATION_STATUSES,
  STATUS_HINTS,
  STATUS_LABELS,
  effectiveStatus,
  groupByStatus,
  isApplicationStatus,
  isNotifiable,
  localeName,
  type ApplicantItem,
  type ApplicationStatus,
  type StatusOverrides,
} from "./pipeline";

type View = "board" | "table";

const COLUMN_ACCENT: Record<ApplicationStatus, string> = {
  NEW: "border-t-ocean",
  SCREENING: "border-t-amber",
  INTERVIEW: "border-t-teal",
  OFFERED: "border-t-emerald",
  HIRED: "border-t-emerald",
  REJECTED: "border-t-crimson",
};

function without(overrides: StatusOverrides, id: string): StatusOverrides {
  return Object.fromEntries(Object.entries(overrides).filter(([key]) => key !== id));
}

/** Keyboard- and screen-reader-friendly alternative to dragging: a "Move to…" select. */
function MoveSelect({ item, status, disabled, onMove, className }: { item: ApplicantItem; status: ApplicationStatus; disabled: boolean; onMove: (to: ApplicationStatus) => void; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="sr-only">Move {item.fullName} to another status</span>
      <select
        value=""
        disabled={disabled}
        onChange={(e) => {
          if (isApplicationStatus(e.target.value)) onMove(e.target.value);
        }}
        className="h-9 w-full rounded-full border border-line bg-background px-3 text-xs font-semibold text-muted hover:text-foreground disabled:opacity-50"
      >
        <option value="">Move to…</option>
        {APPLICATION_STATUSES.filter((s) => s !== status).map((s) => (
          <option key={s} value={s}>
            {STATUS_LABELS[s]}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ApplicantBoard({ items, total }: { items: ApplicantItem[]; total: number }) {
  const router = useRouter();
  const toast = useToast();
  const canUpdate = useCan()("application:update");

  const [view, setView] = useState<View>("board");
  const [overrides, setOverrides] = useState<StatusOverrides>({});
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [dragId, setDragId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<ApplicationStatus | null>(null);
  const [pending, setPending] = useState<{ item: ApplicantItem; to: ApplicationStatus } | null>(null);
  const [notify, setNotify] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const statusOf = (item: ApplicantItem) => effectiveStatus(item, overrides);
  const groups = groupByStatus(items, statusOf);

  async function move(item: ApplicantItem, to: ApplicationStatus, notifyApplicant: boolean) {
    setOverrides((o) => ({ ...o, [item.id]: { from: item.status, to } }));
    setBusy((b) => new Set(b).add(item.id));
    try {
      await adminFetch(`/api/admin/applications/${item.id}`, { method: "PATCH", body: { status: to, ...(notifyApplicant ? { notifyApplicant: true } : {}) } });
      const message = `${item.fullName} moved to ${STATUS_LABELS[to]}${notifyApplicant ? ". The applicant is being emailed." : ""}`;
      toast.success(message);
      setAnnouncement(message);
      router.refresh();
    } catch (error) {
      setOverrides((o) => without(o, item.id));
      toast.error(`Could not move ${item.fullName}: ${errorMessage(error)}`);
    } finally {
      setBusy((b) => new Set([...b].filter((id) => id !== item.id)));
    }
  }

  function requestMove(item: ApplicantItem, to: ApplicationStatus) {
    if (!canUpdate || busy.has(item.id) || statusOf(item) === to) return;
    if (isNotifiable(to)) {
      setNotify(false);
      setPending({ item, to });
      return;
    }
    void move(item, to, false);
  }

  function onDrop(event: DragEvent, to: ApplicationStatus) {
    event.preventDefault();
    const id = dragId ?? event.dataTransfer.getData("text/plain");
    const item = items.find((i) => i.id === id);
    setDragId(null);
    setOverColumn(null);
    if (item) requestMove(item, to);
  }

  const columns: Column<ApplicantItem>[] = [
    { key: "name", header: "Applicant", cell: (i) => i.fullName },
    {
      key: "role",
      header: "Applied for",
      cell: (i) => (
        <div>
          <p>{i.vacancyTitle ?? "Talent Pool"}</p>
          {i.mandarinRequired ? <Badge tone="ocean" className="mt-1">Mandarin</Badge> : null}
        </div>
      ),
    },
    { key: "department", header: "Department", cell: (i) => i.departmentName ?? <span className="text-muted">-</span>, className: "whitespace-nowrap" },
    { key: "status", header: "Status", cell: (i) => <ApplicantStatusBadge status={statusOf(i)} /> },
    { key: "applied", header: "Applied (Dili)", cell: (i) => <span className="tabular-nums">{formatDiliDate(i.createdAt)}</span>, className: "whitespace-nowrap" },
    {
      key: "contact",
      header: "Contact",
      cell: (i) => (
        <div className="flex flex-col gap-0.5 text-xs">
          <a href={`mailto:${i.email}`} className="text-ocean-ink hover:underline">
            {i.email}
          </a>
          {i.phone ? (
            <a href={`tel:${i.phone.replace(/[^\d+]/g, "")}`} className="text-muted hover:underline">
              {i.phone}
            </a>
          ) : null}
        </div>
      ),
    },
    ...(canUpdate ? [{ key: "move", header: "Move", className: "w-40", cell: (i: ApplicantItem) => <MoveSelect item={i} status={statusOf(i)} disabled={busy.has(i.id)} onMove={(to) => requestMove(i, to)} /> }] : []),
  ];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {items.length === total ? `${total} applicant${total === 1 ? "" : "s"}` : `Showing the newest ${items.length} of ${total} applicants. Use the filters to narrow down.`}
          {canUpdate && view === "board" ? " Drag a card to another column, or use Move to…" : ""}
        </p>
        <div role="group" aria-label="View" className="inline-flex gap-1 rounded-full border border-line bg-surface p-1">
          {(
            [
              { key: "board", label: "Board", icon: LayoutGrid },
              { key: "table", label: "Table", icon: Table2 },
            ] as const
          ).map((v) => (
            <button
              key={v.key}
              type="button"
              aria-pressed={view === v.key}
              onClick={() => setView(v.key)}
              className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors", view === v.key ? "bg-foreground text-background" : "text-muted hover:text-foreground")}
            >
              <v.icon className="size-4" aria-hidden />
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <p role="status" className="sr-only">
        {announcement}
      </p>

      {items.length === 0 ? (
        <Card>
          <EmptyState title="No applicants found" description="Applications submitted on the careers page appear here. Try clearing the filters." />
        </Card>
      ) : view === "board" ? (
        <div className="-mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-4">
          {APPLICATION_STATUSES.map((status) => {
            const list = groups[status];
            const isOver = overColumn === status && dragId !== null;
            return (
              <section
                key={status}
                aria-label={`${STATUS_LABELS[status]}, ${list.length} applicant${list.length === 1 ? "" : "s"}`}
                onDragOver={(e) => {
                  if (!canUpdate || !dragId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (overColumn !== status) setOverColumn(status);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverColumn((c) => (c === status ? null : c));
                }}
                onDrop={(e) => onDrop(e, status)}
                className={cn("flex w-72 shrink-0 snap-start flex-col rounded-2xl border border-t-4 border-line bg-line/25 transition-shadow", COLUMN_ACCENT[status], isOver && "ring-2 ring-ocean")}
              >
                <header className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
                  <div className="min-w-0">
                    <ApplicantStatusBadge status={status} />
                    <p className="mt-1 truncate text-xs text-muted">{STATUS_HINTS[status]}</p>
                  </div>
                  <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-bold tabular-nums">{list.length}</span>
                </header>
                <ul className="flex max-h-[68vh] min-h-24 flex-1 flex-col gap-2 overflow-y-auto p-3 pt-1">
                  {list.length === 0 ? <li className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-xs text-muted">{isOver ? "Drop here" : "No applicants"}</li> : null}
                  {list.map((item) => {
                    const isBusy = busy.has(item.id);
                    return (
                      <li
                        key={item.id}
                        draggable={canUpdate && !isBusy}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", item.id);
                          e.dataTransfer.effectAllowed = "move";
                          setDragId(item.id);
                        }}
                        onDragEnd={() => {
                          setDragId(null);
                          setOverColumn(null);
                        }}
                        className={cn("rounded-xl border border-line bg-surface p-3 shadow-sm", canUpdate && !isBusy && "cursor-grab active:cursor-grabbing", dragId === item.id && "opacity-40", isBusy && "opacity-60")}
                      >
                        <div className="flex items-start gap-2">
                          {canUpdate ? <GripVertical className="mt-0.5 size-4 shrink-0 text-muted/60" aria-hidden /> : null}
                          <div className="min-w-0 flex-1">
                            <Link href={`/admin/careers/applicants/${item.id}`} draggable={false} className="block truncate text-sm font-semibold hover:text-ocean-ink hover:underline">
                              {item.fullName}
                            </Link>
                            <p className="mt-0.5 truncate text-xs text-muted">{item.vacancyTitle ?? "Talent Pool"}</p>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              {item.departmentName ? <Badge>{item.departmentName}</Badge> : null}
                              {item.mandarinRequired ? <Badge tone="ocean">Mandarin</Badge> : null}
                            </div>
                            <div className="mt-2 flex items-center gap-3 text-xs text-muted">
                              <time dateTime={item.createdAt} className="tabular-nums">
                                {formatDiliDate(item.createdAt)}
                              </time>
                              <a href={`mailto:${item.email}`} draggable={false} aria-label={`Email ${item.fullName}`} className="hover:text-foreground">
                                <Mail className="size-3.5" aria-hidden />
                              </a>
                              {item.phone ? (
                                <a href={`tel:${item.phone.replace(/[^\d+]/g, "")}`} draggable={false} aria-label={`Call ${item.fullName}`} className="hover:text-foreground">
                                  <Phone className="size-3.5" aria-hidden />
                                </a>
                              ) : null}
                            </div>
                          </div>
                        </div>
                        {canUpdate ? <MoveSelect item={item} status={status} disabled={isBusy} onMove={(to) => requestMove(item, to)} className="mt-3" /> : null}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      ) : (
        <Card>
          <DataTable caption="Applicants" columns={columns} rows={items} rowKey={(i) => i.id} rowHref={(i) => `/admin/careers/applicants/${i.id}`} />
        </Card>
      )}

      <Modal open={pending !== null} onClose={() => setPending(null)} label="Move applicant" closeLabel="Cancel" className="w-[min(92vw,28rem)]">
        {pending ? (
          <div className="p-6">
            <h2 className="pr-8 text-lg font-bold tracking-tight">
              Move {pending.item.fullName} to {STATUS_LABELS[pending.to]}?
            </h2>
            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-background p-3">
              <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="mt-1 size-4 accent-[var(--color-ocean)]" />
              <span className="text-sm">
                <span className="block font-medium">Also email the applicant</span>
                <span className="block text-muted">
                  Sends a {STATUS_LABELS[pending.to].toLowerCase()} update to {pending.item.email} in {localeName(pending.item.locale)}. Leave unticked to move the card silently.
                </span>
              </span>
            </label>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setPending(null)} className="h-10 rounded-full border border-line px-5 text-sm font-semibold hover:bg-line/60">
                Cancel
              </button>
              <button
                type="button"
                data-autofocus
                onClick={() => {
                  const { item, to } = pending;
                  setPending(null);
                  void move(item, to, notify);
                }}
                className="h-10 rounded-full bg-ocean px-5 text-sm font-semibold text-white hover:brightness-110"
              >
                {notify ? "Move and send email" : "Move"}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
