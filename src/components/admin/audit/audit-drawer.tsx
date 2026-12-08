"use client";

import { Lock } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Drawer } from "@/components/admin/drawer";
import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import { ActionBadge } from "./action-badge";
import { countByStatus, diffJson, formatJsonValue, type DiffRow } from "./json-diff";
import type { AuditRow } from "./types";

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words">{children}</dd>
    </div>
  );
}

function ValueCell({ value, tone }: { value: DiffRow["before"]; tone: "remove" | "add" | "none" }) {
  if (value === undefined) return <span className="text-muted">—</span>;
  const text = formatJsonValue(value);
  return (
    <pre
      className={cn(
        "max-w-full rounded-md px-2 py-1 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap",
        tone === "remove" && "bg-crimson/10 text-crimson-ink",
        tone === "add" && "bg-emerald/10 text-emerald-ink",
        tone === "none" && "text-muted",
        value === null && "italic",
      )}
    >
      {text}
    </pre>
  );
}

const STATUS_MARK: Record<DiffRow["status"], { label: string; tone: "crimson" | "emerald" | "amber" | "neutral" }> = {
  added: { label: "added", tone: "emerald" },
  removed: { label: "removed", tone: "crimson" },
  changed: { label: "changed", tone: "amber" },
  same: { label: "same", tone: "neutral" },
};

function DiffTable({ rows }: { rows: DiffRow[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[32rem] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs font-semibold tracking-wide text-muted uppercase">
            <th scope="col" className="px-3 py-2">Field</th>
            <th scope="col" className="px-3 py-2">Before</th>
            <th scope="col" className="px-3 py-2">After</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.path} className={cn("align-top", row.status === "same" && "opacity-70")}>
              <th scope="row" className="w-1/4 px-3 py-2 text-left font-mono text-xs font-semibold break-all">
                {row.path}
                <span className="mt-1 block">
                  <Badge tone={STATUS_MARK[row.status].tone}>{STATUS_MARK[row.status].label}</Badge>
                </span>
              </th>
              <td className="px-3 py-2">
                <ValueCell value={row.before} tone={row.status === "changed" || row.status === "removed" ? "remove" : "none"} />
              </td>
              <td className="px-3 py-2">
                <ValueCell value={row.after} tone={row.status === "changed" || row.status === "added" ? "add" : "none"} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One audit entry in full: who, when, from where, and exactly what changed. Read-only by design. */
export function AuditDrawer({ entry, onClose }: { entry: AuditRow; onClose: () => void }) {
  const [showSame, setShowSame] = useState(false);
  const rows = diffJson(entry.before, entry.after);
  const counts = countByStatus(rows);
  const visible = showSame ? rows : rows.filter((r) => r.status !== "same");
  const hasPayload = entry.before !== null || entry.after !== null;

  return (
    <Drawer
      open
      onClose={onClose}
      title={`${entry.entityType}${entry.entityId ? ` · ${entry.entityId}` : ""}`}
      description={entry.timeDili}
      width="max-w-3xl"
    >
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <ActionBadge action={entry.action} />
        <Badge tone="neutral">
          <Lock className="size-3" aria-hidden />
          Read-only record
        </Badge>
      </div>

      <dl className="mb-6 grid gap-4 sm:grid-cols-2">
        <Meta label="Time (Dili)">
          <span className="tabular-nums">{entry.timeDili}</span>
        </Meta>
        <Meta label="Time (UTC)">
          <span className="tabular-nums">{entry.timeUtc}</span>
        </Meta>
        <Meta label="Actor">
          {entry.actor ? (
            <>
              {entry.actor.name}
              <span className="block text-xs font-normal text-muted">
                {entry.actor.email} · {ROLE_LABELS[entry.actor.role]}
              </span>
            </>
          ) : (
            <span className="text-muted">System or not signed in</span>
          )}
        </Meta>
        <Meta label="IP address">{entry.ipAddress ?? <span className="text-muted">Not recorded</span>}</Meta>
        <Meta label="Entity">
          {entry.entityType}
          {entry.entityId ? <span className="block font-mono text-xs font-normal break-all text-muted">{entry.entityId}</span> : null}
        </Meta>
        <Meta label="Entry id">
          <span className="font-mono text-xs break-all">{entry.id}</span>
        </Meta>
        <div className="sm:col-span-2">
          <Meta label="User agent">{entry.userAgent ?? <span className="text-muted">Not recorded</span>}</Meta>
        </div>
      </dl>

      <section aria-labelledby="audit-changes">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 id="audit-changes" className="text-sm font-bold tracking-tight">
            {entry.action === "CREATE" ? "Created with" : entry.action === "DELETE" ? "Deleted record" : "Changes"}
          </h3>
          {hasPayload && rows.length > 0 ? (
            <p className="text-xs text-muted">
              {counts.changed} changed · {counts.added} added · {counts.removed} removed
            </p>
          ) : null}
        </div>

        {!hasPayload ? (
          <p className="rounded-xl border border-line bg-background p-4 text-sm text-muted">No before/after data was recorded for this action.</p>
        ) : (
          <>
            <p className="mb-3 text-xs text-muted">
              Updates store only the fields that changed. Passwords, tokens and other secrets are replaced by <code className="font-mono">[REDACTED]</code> before they are written.
            </p>
            {visible.length > 0 ? <DiffTable rows={visible} /> : <p className="rounded-xl border border-line bg-background p-4 text-sm text-muted">Nothing differs between before and after.</p>}
            {counts.same > 0 ? (
              <button type="button" onClick={() => setShowSame((s) => !s)} className="mt-3 text-sm font-semibold text-ocean-ink hover:underline" aria-pressed={showSame}>
                {showSame ? "Hide unchanged fields" : `Show ${counts.same} unchanged field${counts.same === 1 ? "" : "s"}`}
              </button>
            ) : null}
            <details className="mt-5 rounded-xl border border-line">
              <summary className="cursor-pointer px-4 py-2.5 text-sm font-semibold">Raw JSON</summary>
              <div className="grid gap-3 border-t border-line p-3 md:grid-cols-2">
                {(["before", "after"] as const).map((side) => (
                  <div key={side} className="min-w-0">
                    <p className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">{side}</p>
                    <pre className="max-h-72 overflow-auto rounded-lg bg-background p-3 font-mono text-xs">{JSON.stringify(entry[side], null, 2)}</pre>
                  </div>
                ))}
              </div>
            </details>
          </>
        )}
      </section>
    </Drawer>
  );
}
