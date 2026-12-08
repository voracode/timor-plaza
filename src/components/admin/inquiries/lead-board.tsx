"use client";

import { AlertTriangle, Building2, GripVertical, Inbox } from "lucide-react";
import { useState, type DragEvent } from "react";
import { useCan } from "@/components/admin/providers";
import { StatusBadge } from "@/components/admin/ui";
import { formatDiliDate, formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { InquiryDrawer } from "./inquiry-drawer";
import {
  LEAD_STAGES,
  STAGE_LABELS,
  STATUS_LABELS,
  isClosedStage,
  type Assignee,
  type InquiryDto,
  type InquiryStatus,
  type LeadStage,
} from "./types";
import { useInquiryUpdate } from "./use-inquiry-update";

interface Override {
  leadStage: LeadStage;
  status: InquiryStatus;
}

const stageOf = (lead: InquiryDto): LeadStage => lead.leadStage ?? "NEW";

/**
 * Kanban board of leasing leads, one column per pipeline stage. Cards move by drag and drop (mouse / touch
 * pointers that support it) or with the "Move to…" menu on every card (keyboard, screen readers, phones).
 * Both call PATCH { leadStage } and the board shows the new column immediately, rolling back on failure.
 */
export function LeadBoard({
  leads,
  totals,
  pageSize,
  assignees,
}: {
  /** The leads loaded for every stage (up to `pageSize` per column). */
  leads: InquiryDto[];
  /** True number of leads in each stage, matching the current filters. */
  totals: Record<LeadStage, number>;
  pageSize: number;
  assignees: Assignee[];
}) {
  const can = useCan();
  const update = useInquiryUpdate();
  const canMove = can("leasingInquiry:update");

  // Optimistic moves; wiped whenever fresh server data arrives (adjusting state during render).
  const [seen, setSeen] = useState(leads);
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  if (seen !== leads) {
    setSeen(leads);
    setOverrides({});
  }

  const [selected, setSelected] = useState<InquiryDto | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<LeadStage | null>(null);

  const effective = leads.map((lead) => {
    const o = overrides[lead.id];
    return o ? { ...lead, leadStage: o.leadStage, status: o.status } : lead;
  });

  async function move(lead: InquiryDto, to: LeadStage) {
    if (!canMove || stageOf(lead) === to) return;
    // Closing a lead resolves it on the server unless a status is sent too.
    setOverrides((o) => ({ ...o, [lead.id]: { leadStage: to, status: isClosedStage(to) ? "RESOLVED" : lead.status } }));
    const result = await update(lead.id, { leadStage: to }, `Moved ${lead.fullName} to ${STAGE_LABELS[to]}.`);
    if (!result) {
      setOverrides((o) => {
        const { [lead.id]: _undo, ...rest } = o;
        return rest;
      });
    }
  }

  function onDrop(e: DragEvent, stage: LeadStage) {
    e.preventDefault();
    const id = dragId ?? e.dataTransfer.getData("text/plain");
    setDragId(null);
    setOverStage(null);
    const lead = effective.find((l) => l.id === id);
    if (lead) void move(lead, stage);
  }

  return (
    <>
      <p className="px-4 pt-3 text-xs text-muted">
        {canMove ? "Drag a card to another column, or use “Move to…” on a card. " : ""}Select a card to see the full enquiry.
      </p>
      <div className="overflow-x-auto p-4">
        <div className="grid min-w-max auto-cols-[16.5rem] grid-flow-col gap-3">
          {LEAD_STAGES.map((stage) => {
            const cards = effective.filter((l) => stageOf(l) === stage);
            const loaded = leads.filter((l) => stageOf(l) === stage).length;
            const count = Math.max(0, totals[stage] + cards.length - loaded);
            const highlighted = overStage === stage && dragId !== null;
            return (
              <section
                key={stage}
                aria-label={`${STAGE_LABELS[stage]}, ${count} ${count === 1 ? "lead" : "leads"}`}
                onDragOver={(e) => {
                  if (!canMove || dragId === null) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (overStage !== stage) setOverStage(stage);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverStage((s) => (s === stage ? null : s));
                }}
                onDrop={(e) => onDrop(e, stage)}
                className={cn("flex max-h-[calc(100dvh-20rem)] min-h-64 flex-col rounded-2xl border bg-background transition-colors", highlighted ? "border-ocean bg-ocean/5" : "border-line")}
              >
                <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
                  <StatusBadge status={stage} label={STAGE_LABELS[stage]} />
                  <span className="rounded-full bg-line/70 px-2 py-0.5 text-xs font-semibold text-muted tabular-nums">{count}</span>
                </header>

                <ul className="flex flex-1 flex-col gap-2 overflow-y-auto p-2">
                  {cards.length === 0 ? (
                    <li className="flex flex-1 flex-col items-center justify-center gap-1 px-2 py-8 text-center text-xs text-muted">
                      <Inbox className="size-5" aria-hidden />
                      {highlighted ? "Drop here" : "No leads"}
                    </li>
                  ) : (
                    cards.map((lead) => (
                      <LeadCard
                        key={lead.id}
                        lead={lead}
                        pending={lead.id in overrides}
                        dragging={dragId === lead.id}
                        canMove={canMove}
                        onOpen={() => setSelected(leads.find((l) => l.id === lead.id) ?? lead)}
                        onMove={(to) => void move(lead, to)}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", lead.id);
                          e.dataTransfer.effectAllowed = "move";
                          setDragId(lead.id);
                        }}
                        onDragEnd={() => {
                          setDragId(null);
                          setOverStage(null);
                        }}
                      />
                    ))
                  )}
                  {totals[stage] > loaded ? <li className="px-2 py-2 text-center text-xs text-muted">Showing the latest {pageSize} of {totals[stage]}. Narrow the search or use the table view.</li> : null}
                </ul>
              </section>
            );
          })}
        </div>
      </div>

      <InquiryDrawer key={selected?.id ?? "closed"} inquiry={selected} assignees={assignees} onClose={() => setSelected(null)} />
    </>
  );
}

function LeadCard({
  lead,
  pending,
  dragging,
  canMove,
  onOpen,
  onMove,
  onDragStart,
  onDragEnd,
}: {
  lead: InquiryDto;
  pending: boolean;
  dragging: boolean;
  canMove: boolean;
  onOpen: () => void;
  onMove: (to: LeadStage) => void;
  onDragStart: (e: DragEvent) => void;
  onDragEnd: () => void;
}) {
  const stage = stageOf(lead);
  const inactive = lead.status === "SPAM" || lead.status === "RESOLVED";

  return (
    <li
      draggable={canMove}
      onDragStart={canMove ? onDragStart : undefined}
      onDragEnd={canMove ? onDragEnd : undefined}
      className={cn(
        "group rounded-xl border border-line bg-surface p-3 shadow-sm transition-opacity",
        canMove && "cursor-grab active:cursor-grabbing",
        dragging && "opacity-40",
        pending && "opacity-70",
        lead.isUrgent && "border-l-4 border-l-crimson",
      )}
    >
      <button type="button" onClick={onOpen} className="block w-full min-w-0 text-left">
        <span className="flex items-start gap-1.5">
          {canMove ? <GripVertical className="mt-0.5 size-4 shrink-0 text-muted/60" aria-hidden /> : null}
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold">{lead.fullName}</span>
              {lead.isUrgent ? (
                <>
                  <AlertTriangle className="size-3.5 shrink-0 text-crimson" aria-hidden />
                  <span className="sr-only">Urgent</span>
                </>
              ) : null}
            </span>
            {lead.companyName ? <span className="block truncate text-xs text-muted">{lead.companyName}</span> : null}
          </span>
        </span>

        <span className="mt-2 line-clamp-2 text-xs text-muted">{lead.message}</span>

        <span className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          {lead.space ? (
            <span className="inline-flex items-center gap-1 font-semibold">
              <Building2 className="size-3.5 text-muted" aria-hidden />
              {lead.space.code}
            </span>
          ) : null}
          {lead.budgetUsd !== null ? <span className="font-semibold tabular-nums">{formatUsd(lead.budgetUsd)}</span> : null}
          <span className="text-muted">{formatDiliDate(lead.createdAt)}</span>
        </span>

        <span className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className={cn("truncate", lead.assignee ? "font-medium" : "text-muted")}>{lead.assignee ? lead.assignee.name : "Unassigned"}</span>
          {inactive ? <StatusBadge status={lead.status} label={STATUS_LABELS[lead.status]} /> : null}
        </span>
      </button>

      {canMove ? (
        <div className="mt-2.5 border-t border-line pt-2.5">
          <label className="sr-only" htmlFor={`move-${lead.id}`}>
            Move {lead.fullName} to another stage
          </label>
          <select
            id={`move-${lead.id}`}
            value=""
            onChange={(e) => {
              const to = e.target.value as LeadStage | "";
              if (to) onMove(to);
            }}
            className="h-8 w-full rounded-full border border-line bg-background px-3 text-xs font-semibold text-muted hover:text-foreground"
          >
            <option value="">Move to…</option>
            {LEAD_STAGES.filter((s) => s !== stage).map((s) => (
              <option key={s} value={s}>
                {STAGE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
      ) : null}
    </li>
  );
}
