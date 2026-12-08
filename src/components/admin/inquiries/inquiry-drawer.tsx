"use client";

import { AlertTriangle, ExternalLink, Loader2, Lock, Mail, Phone } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { Drawer } from "@/components/admin/drawer";
import { SelectBox } from "@/components/admin/leasing/select-box";
import { useCan } from "@/components/admin/providers";
import { StatusBadge } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { formatDiliDateTime, formatUsd } from "@/lib/format";
import {
  DEPARTMENT_LABELS,
  INQUIRY_STATUSES,
  LEAD_STAGES,
  STAGE_LABELS,
  STATUS_LABELS,
  TYPE_LABELS,
  applyPatchResult,
  isClosedStage,
  type Assignee,
  type InquiryDto,
  type InquiryPatch,
  type InquiryStatus,
  type LeadStage,
} from "./types";
import { useInquiryUpdate } from "./use-inquiry-update";

interface Draft {
  status?: InquiryStatus;
  leadStage?: LeadStage;
  /** "" = unassigned. */
  assignedToId?: string;
  internalNotes?: string;
  isUrgent?: boolean;
}

const NOTES_MAX = 5000;

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-1 text-sm font-medium break-words">{children}</dd>
    </div>
  );
}

/**
 * Detail side-sheet for one inquiry / lead. Mount it with `key={inquiry.id}` so its draft resets for each
 * enquiry. Edits are collected as a draft and sent as ONE PATCH containing only the changed fields.
 */
export function InquiryDrawer({ inquiry, assignees, onClose }: { inquiry: InquiryDto | null; assignees: Assignee[]; onClose: () => void }) {
  if (!inquiry) return null;
  return <DrawerBody initial={inquiry} assignees={assignees} onClose={onClose} />;
}

function DrawerBody({ initial, assignees, onClose }: { initial: InquiryDto; assignees: Assignee[]; onClose: () => void }) {
  const uid = useId();
  const can = useCan();
  const update = useInquiryUpdate();

  const [base, setBase] = useState<InquiryDto>(initial);
  const [draft, setDraft] = useState<Draft>({});
  const [saving, setSaving] = useState(false);

  const isLeasing = base.type === "LEASING";
  const canUpdate = can(isLeasing ? "leasingInquiry:update" : "inquiry:update");

  const status = draft.status ?? base.status;
  const stage = draft.leadStage ?? base.leadStage ?? "NEW";
  const assigned = draft.assignedToId ?? base.assignedToId ?? "";
  const notes = draft.internalNotes ?? base.internalNotes ?? "";
  const urgent = draft.isUrgent ?? base.isUrgent;

  const changes: InquiryPatch = {};
  if (status !== base.status) changes.status = status;
  if (isLeasing && stage !== (base.leadStage ?? "NEW")) changes.leadStage = stage;
  if (assigned !== (base.assignedToId ?? "")) changes.assignedToId = assigned || null;
  if (notes.trim() !== (base.internalNotes ?? "").trim()) changes.internalNotes = notes;
  if (urgent !== base.isUrgent) changes.isUrgent = urgent;
  const dirty = Object.keys(changes).length > 0;

  const eligible = assignees.filter((a) => (isLeasing ? a.leasing : a.general));
  const options = [...eligible];
  if (base.assignee && !options.some((a) => a.id === base.assignee?.id)) options.push({ id: base.assignee.id, name: `${base.assignee.name} (no longer eligible)`, general: false, leasing: false });

  async function save() {
    if (!dirty || saving || !canUpdate) return;
    setSaving(true);
    const result = await update(base.id, changes, "Changes saved.");
    setSaving(false);
    if (result) {
      setBase((current) => applyPatchResult(current, result));
      setDraft({});
    }
  }

  const phoneHref = base.phone ? `tel:${base.phone.replace(/[^\d+]/g, "")}` : null;
  const canOpenSpace = can("leasingSpace:read");

  return (
    <Drawer
      open
      onClose={onClose}
      title={base.fullName}
      description={`${TYPE_LABELS[base.type]} enquiry · received ${formatDiliDateTime(base.createdAt)} (Dili time)`}
      width="max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {canUpdate ? "Close" : "Done"}
          </Button>
          {canUpdate ? (
            <Button onClick={save} disabled={!dirty || saving}>
              {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              Save changes
            </Button>
          ) : null}
        </>
      }
    >
      <div className="flex flex-col gap-7">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={base.status} label={STATUS_LABELS[base.status]} />
          {isLeasing && base.leadStage ? <StatusBadge status={base.leadStage} label={`Stage: ${STAGE_LABELS[base.leadStage]}`} /> : null}
          {base.isUrgent ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-crimson/10 px-2.5 py-1 text-xs font-semibold text-crimson-ink">
              <AlertTriangle className="size-3.5" aria-hidden />
              Urgent
            </span>
          ) : null}
          {!isLeasing ? <span className="rounded-full bg-line/70 px-2.5 py-1 text-xs font-semibold text-muted">{DEPARTMENT_LABELS[base.department]}</span> : null}
        </div>

        {!canUpdate ? (
          <p className="flex items-center gap-2 rounded-xl border border-line bg-background px-4 py-3 text-sm text-muted">
            <Lock className="size-4 shrink-0" aria-hidden />
            Your role can read this enquiry but not change it.
          </p>
        ) : null}

        <section aria-labelledby={`${uid}-sender`}>
          <h3 id={`${uid}-sender`} className="mb-3 text-sm font-bold tracking-tight">
            Sender
          </h3>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Detail label="Name">{base.fullName}</Detail>
            <Detail label="Company">{base.companyName ?? <span className="font-normal text-muted">Not given</span>}</Detail>
            <Detail label="Email">
              <a href={`mailto:${base.email}`} className="inline-flex items-center gap-1.5 text-ocean-ink hover:underline">
                <Mail className="size-4 shrink-0" aria-hidden />
                {base.email}
              </a>
            </Detail>
            <Detail label="Phone">
              {phoneHref && base.phone ? (
                <a href={phoneHref} className="inline-flex items-center gap-1.5 text-ocean-ink hover:underline">
                  <Phone className="size-4 shrink-0" aria-hidden />
                  {base.phone}
                </a>
              ) : (
                <span className="font-normal text-muted">Not given</span>
              )}
            </Detail>
            <Detail label="Language">{base.locale.toUpperCase()}</Detail>
          </dl>
        </section>

        {isLeasing ? (
          <section aria-labelledby={`${uid}-space`}>
            <h3 id={`${uid}-space`} className="mb-3 text-sm font-bold tracking-tight">
              Leasing interest
            </h3>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Detail label="Linked space">
                {base.space ? (
                  canOpenSpace ? (
                    <Link href={`/admin/leasing/${base.space.id}`} className="inline-flex items-center gap-1.5 text-ocean-ink hover:underline">
                      {base.space.code}
                      <ExternalLink className="size-3.5" aria-hidden />
                    </Link>
                  ) : (
                    base.space.code
                  )
                ) : (
                  <span className="font-normal text-muted">No specific space</span>
                )}
              </Detail>
              <Detail label="Listed rent">{base.space ? `${formatUsd(base.space.monthlyRateUsd)} / month` : <span className="font-normal text-muted">–</span>}</Detail>
              <Detail label="Stated budget">{base.budgetUsd !== null ? formatUsd(base.budgetUsd) : <span className="font-normal text-muted">Not given</span>}</Detail>
            </dl>
          </section>
        ) : null}

        <section aria-labelledby={`${uid}-message`}>
          <h3 id={`${uid}-message`} className="mb-3 text-sm font-bold tracking-tight">
            Message
          </h3>
          <p className="rounded-xl border border-line bg-background p-4 text-sm leading-relaxed break-words whitespace-pre-wrap">{base.message}</p>
        </section>

        <section aria-labelledby={`${uid}-handling`} className="grid gap-5 sm:grid-cols-2">
          <h3 id={`${uid}-handling`} className="text-sm font-bold tracking-tight sm:col-span-2">
            Handling
          </h3>

          <Field id={`${uid}-status`} label="Status">
            <SelectBox id={`${uid}-status`} value={status} onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value as InquiryStatus }))} disabled={!canUpdate || saving}>
              {INQUIRY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </SelectBox>
          </Field>

          {isLeasing ? (
            <Field id={`${uid}-stage`} label="Lead stage" hint={isClosedStage(stage) && status === base.status && !isClosedStage(base.leadStage) ? "Closing a lead also marks it resolved, unless you pick another status." : undefined}>
              <SelectBox id={`${uid}-stage`} value={stage} onChange={(e) => setDraft((d) => ({ ...d, leadStage: e.target.value as LeadStage }))} disabled={!canUpdate || saving}>
                {LEAD_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {STAGE_LABELS[s]}
                  </option>
                ))}
              </SelectBox>
            </Field>
          ) : null}

          <Field id={`${uid}-assignee`} label="Assigned to" className={isLeasing ? "sm:col-span-2" : undefined}>
            <SelectBox id={`${uid}-assignee`} value={assigned} onChange={(e) => setDraft((d) => ({ ...d, assignedToId: e.target.value }))} disabled={!canUpdate || saving}>
              <option value="">Unassigned</option>
              {options.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </SelectBox>
          </Field>

          <div className="sm:col-span-2">
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" checked={urgent} onChange={(e) => setDraft((d) => ({ ...d, isUrgent: e.target.checked }))} disabled={!canUpdate || saving} className="mt-0.5 size-5 shrink-0 accent-crimson" />
              <span>
                <span className="font-medium">Mark as urgent</span>
                <span className="block text-xs text-muted">Pins it to the top of the list and alerts the team.</span>
              </span>
            </label>
          </div>

          <Field id={`${uid}-notes`} label="Internal notes" hint={`Only staff see these. ${notes.length}/${NOTES_MAX}`} className="sm:col-span-2">
            <Textarea
              id={`${uid}-notes`}
              value={notes}
              onChange={(e) => setDraft((d) => ({ ...d, internalNotes: e.target.value }))}
              disabled={!canUpdate || saving}
              maxLength={NOTES_MAX}
              rows={5}
              placeholder={canUpdate ? "Call outcome, next steps, who to follow up with…" : "No notes yet."}
            />
          </Field>
        </section>

        <p className="border-t border-line pt-4 text-xs text-muted">
          Received {formatDiliDateTime(base.createdAt)} · last updated {formatDiliDateTime(base.updatedAt)} · all times Dili (UTC+9)
        </p>
      </div>
    </Drawer>
  );
}
