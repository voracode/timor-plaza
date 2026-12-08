"use client";

import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AdminApiError, adminFetch, errorMessage } from "@/components/admin/api";
import { DiliDateTimeInput, diliInputToIso, isoToDiliInput } from "@/components/admin/dili-datetime";
import { Drawer } from "@/components/admin/drawer";
import { useCan, useConfirm, useToast } from "@/components/admin/providers";
import { Card, CardHeader, DataTable, EmptyState, type Column } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { formatDiliDateTime, formatUsd } from "@/lib/format";
import type { ShowtimeRow } from "./types";

interface Draft {
  /** null = a new showtime */
  id: string | null;
  startsAt: string;
  hallName: string;
  price: string;
  isActive: boolean;
}

const blank: Draft = { id: null, startsAt: "", hallName: "", price: "", isActive: true };

/**
 * Showtimes of one movie: list, add, edit (in a side drawer) and delete. Times are entered and
 * shown in Dili time; prices are USD. `nowIso` comes from the server so past shows can be dimmed
 * without reading the clock during render.
 */
export function ShowtimesManager({ movieId, showtimes, nowIso }: { movieId: string; showtimes: ShowtimeRow[]; nowIso: string }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const canManage = useCan()("cinema:manage");

  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [apiError, setApiError] = useState<AdminApiError | null>(null);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const now = new Date(nowIso).getTime();
  const err = (name: string): string | null => localErrors[name] ?? apiError?.fieldError(name) ?? null;
  const patch = (changes: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...changes } : d));

  function open(next: Draft) {
    setApiError(null);
    setLocalErrors({});
    setFormError(null);
    setDraft(next);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft || saving) return;
    setApiError(null);
    setFormError(null);

    const errors: Record<string, string> = {};
    const iso = draft.startsAt ? diliInputToIso(draft.startsAt) : null;
    if (!iso) errors.startsAt = "Pick a date and time";
    if (!draft.hallName.trim()) errors.hallName = "A hall name is required";
    const price = Number(draft.price);
    if (!draft.price.trim() || !Number.isFinite(price) || price < 0) errors.ticketPriceUsd = "Enter the ticket price in USD, e.g. 6.50";
    if (Object.keys(errors).length || !iso) {
      setLocalErrors(errors);
      return;
    }
    setLocalErrors({});

    const body = { startsAt: iso, hallName: draft.hallName, ticketPriceUsd: price, isActive: draft.isActive };
    setSaving(true);
    try {
      if (draft.id) await adminFetch(`/api/admin/showtimes/${draft.id}`, { method: "PATCH", body });
      else await adminFetch(`/api/admin/movies/${movieId}/showtimes`, { method: "POST", body });
      toast.success(draft.id ? "Showtime updated" : "Showtime added");
      setDraft(null);
      router.refresh();
    } catch (error) {
      if (error instanceof AdminApiError) {
        setApiError(error);
        if (!Object.keys(error.fields).length) setFormError(error.message);
      } else {
        setFormError(errorMessage(error));
      }
    } finally {
      setSaving(false);
    }
  }

  async function remove(row: ShowtimeRow) {
    if (removingId) return;
    const ok = await confirm({
      title: "Delete this showtime?",
      description: `${formatDiliDateTime(row.startsAt)} in ${row.hallName} (Dili time) is removed from the site.`,
      danger: true,
    });
    if (!ok) return;
    setRemovingId(row.id);
    try {
      await adminFetch(`/api/admin/showtimes/${row.id}`, { method: "DELETE" });
      toast.success("Showtime deleted");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setRemovingId(null);
    }
  }

  const columns: Column<ShowtimeRow>[] = [
    {
      key: "when",
      header: "Date & time (Dili)",
      cell: (r) => (
        <span className="font-semibold tabular-nums">
          {formatDiliDateTime(r.startsAt)}
          {new Date(r.startsAt).getTime() < now ? <span className="ml-2 align-middle font-normal"><Badge>Past</Badge></span> : null}
        </span>
      ),
    },
    { key: "hall", header: "Hall", cell: (r) => r.hallName },
    { key: "price", header: "Ticket", className: "tabular-nums", cell: (r) => formatUsd(r.ticketPriceUsd) },
    { key: "active", header: "Listed", cell: (r) => (r.isActive ? <Badge tone="emerald">Active</Badge> : <Badge>Hidden</Badge>) },
  ];
  if (canManage) {
    columns.push({
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-px whitespace-nowrap text-right",
      cell: (r) => (
        <span className="inline-flex gap-1">
          <button
            type="button"
            onClick={() => open({ id: r.id, startsAt: isoToDiliInput(r.startsAt), hallName: r.hallName, price: r.ticketPriceUsd, isActive: r.isActive })}
            aria-label={`Edit showtime ${formatDiliDateTime(r.startsAt)}`}
            className="flex size-9 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-foreground"
          >
            <Pencil className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => void remove(r)}
            disabled={removingId === r.id}
            aria-label={`Delete showtime ${formatDiliDateTime(r.startsAt)}`}
            className="flex size-9 items-center justify-center rounded-full text-crimson-ink hover:bg-crimson/10 disabled:opacity-50"
          >
            {removingId === r.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
          </button>
        </span>
      ),
    });
  }

  return (
    <Card className="mt-10">
      <CardHeader
        title="Showtimes"
        description="Times are Dili time (UTC+9); tickets are priced in USD."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => open(blank)}>
              <Plus className="size-4" aria-hidden />
              Add showtime
            </Button>
          ) : undefined
        }
      />
      <DataTable
        caption="Showtimes"
        columns={columns}
        rows={showtimes}
        rowKey={(r) => r.id}
        empty={
          <EmptyState
            title="No showtimes yet"
            description="Add the first screening so visitors can see when this movie plays."
            action={
              canManage ? (
                <Button onClick={() => open(blank)}>
                  <Plus className="size-4" aria-hidden />
                  Add showtime
                </Button>
              ) : undefined
            }
          />
        }
      />

      <Drawer
        open={draft !== null}
        onClose={() => setDraft(null)}
        title={draft?.id ? "Edit showtime" : "Add showtime"}
        description="Dili time (UTC+9)"
        width="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setDraft(null)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="showtime-form" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {saving ? "Saving…" : draft?.id ? "Save showtime" : "Add showtime"}
            </Button>
          </>
        }
      >
        {draft ? (
          <form id="showtime-form" onSubmit={save} noValidate className="grid gap-5">
            <Field id="st-startsAt" label="Date & time" required error={err("startsAt")}>
              <DiliDateTimeInput id="st-startsAt" value={draft.startsAt} onChange={(v) => patch({ startsAt: v })} invalid={Boolean(err("startsAt"))} />
            </Field>
            <Field id="st-hall" label="Hall" required hint="e.g. Hall 1" error={err("hallName")}>
              <Input id="st-hall" value={draft.hallName} maxLength={60} onChange={(e) => patch({ hallName: e.target.value })} aria-invalid={Boolean(err("hallName"))} />
            </Field>
            <Field id="st-price" label="Ticket price (USD)" required error={err("ticketPriceUsd")}>
              <div className="relative">
                <span aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">
                  $
                </span>
                <Input id="st-price" type="number" inputMode="decimal" min={0} step="0.01" value={draft.price} onChange={(e) => patch({ price: e.target.value })} aria-invalid={Boolean(err("ticketPriceUsd"))} className="pl-8" />
              </div>
            </Field>
            <label className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-sm font-medium">
              <input type="checkbox" checked={draft.isActive} onChange={(e) => patch({ isActive: e.target.checked })} className="size-4 accent-[var(--color-ocean)]" />
              <span>
                Listed on the site
                <span className="block text-xs font-normal text-muted">Untick to hide this showtime without deleting it.</span>
              </span>
            </label>
            {formError ? <FormMessage kind="error">{formError}</FormMessage> : null}
          </form>
        ) : null}
      </Drawer>
    </Card>
  );
}
