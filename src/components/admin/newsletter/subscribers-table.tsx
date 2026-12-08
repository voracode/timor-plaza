"use client";

import { Loader2, MailCheck, MailX, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminFetch, errorMessage } from "@/components/admin/api";
import { useCan, useConfirm, useToast } from "@/components/admin/providers";
import { DataTable, EmptyState, StatusBadge, type Column } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { formatDiliDateTime } from "@/lib/format";

export interface SubscriberRow {
  id: string;
  email: string;
  locale: string;
  isActive: boolean;
  /** ISO instants */
  subscribedAt: string;
  unsubscribedAt: string | null;
}

/** Subscribers with per-row "unsubscribe / reactivate" and "erase" (right to erasure) actions. */
export function SubscribersTable({ rows, filtered }: { rows: SubscriberRow[]; filtered: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const canManage = useCan()("newsletter:manage");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function toggle(row: SubscriberRow) {
    if (busyId) return;
    setBusyId(row.id);
    try {
      await adminFetch(`/api/admin/newsletter/${row.id}`, { method: "PATCH", body: { isActive: !row.isActive } });
      toast.success(row.isActive ? "Marked as unsubscribed" : "Subscription reactivated");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  async function erase(row: SubscriberRow) {
    if (busyId) return;
    const ok = await confirm({
      title: "Delete this subscriber?",
      description: (
        <>
          <b className="break-all text-foreground">{row.email}</b> is erased completely and cannot be restored. To keep the address but stop sending, use Unsubscribe instead.
        </>
      ),
      confirmLabel: "Delete permanently",
      danger: true,
    });
    if (!ok) return;
    setBusyId(row.id);
    try {
      await adminFetch(`/api/admin/newsletter/${row.id}`, { method: "DELETE" });
      toast.success("Subscriber deleted");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  const columns: Column<SubscriberRow>[] = [
    { key: "email", header: "Email", cell: (r) => <span className="font-medium break-all">{r.email}</span> },
    { key: "locale", header: "Language", cell: (r) => <Badge>{r.locale.toUpperCase()}</Badge> },
    { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.isActive ? "ACTIVE" : "UNSUBSCRIBED"} label={r.isActive ? "Active" : "Unsubscribed"} /> },
    { key: "subscribed", header: "Subscribed (Dili)", className: "hidden sm:table-cell whitespace-nowrap tabular-nums text-muted", cell: (r) => formatDiliDateTime(r.subscribedAt) },
    {
      key: "unsubscribed",
      header: "Unsubscribed (Dili)",
      className: "hidden lg:table-cell whitespace-nowrap tabular-nums text-muted",
      cell: (r) => (r.unsubscribedAt ? formatDiliDateTime(r.unsubscribedAt) : <span className="text-muted/60">–</span>),
    },
  ];

  if (canManage) {
    columns.push({
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-px whitespace-nowrap text-right",
      cell: (r) => {
        const busy = busyId === r.id;
        return (
          <span className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => void toggle(r)}
              disabled={busyId !== null}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-sm font-semibold hover:bg-line/60 disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : r.isActive ? <MailX className="size-4" aria-hidden /> : <MailCheck className="size-4" aria-hidden />}
              {r.isActive ? "Unsubscribe" : "Reactivate"}
              <span className="sr-only"> {r.email}</span>
            </button>
            <button
              type="button"
              onClick={() => void erase(r)}
              disabled={busyId !== null}
              aria-label={`Delete ${r.email}`}
              className="flex size-9 items-center justify-center rounded-full text-crimson-ink hover:bg-crimson/10 disabled:opacity-50"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </span>
        );
      },
    });
  }

  return (
    <DataTable
      caption="Newsletter subscribers"
      columns={columns}
      rows={rows}
      rowKey={(r) => r.id}
      empty={<EmptyState title={filtered ? "No subscriber matches these filters" : "No subscribers yet"} description={filtered ? "Try a different search or clear the filters." : "People who sign up through the website footer appear here."} />}
    />
  );
}
