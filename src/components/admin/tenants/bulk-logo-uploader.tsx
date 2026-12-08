"use client";

import { FileArchive, Loader2, UploadCloud, X } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { AdminApiError, adminFetch, errorMessage } from "@/components/admin/api";
import { useToast } from "@/components/admin/providers";
import { Card, CardBody, CardHeader, EmptyState } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { chunkBySize, formatBytes, isAcceptedLogoFile, isZip, rowsFromReport, type BulkReport, type ResultRow, type ResultStatus } from "./bulk-logos";
import { LogoThumb } from "./logo-thumb";

const STATUS_BADGE: Record<ResultStatus, { label: string; tone: "emerald" | "amber" | "crimson" }> = {
  replaced: { label: "Replaced", tone: "emerald" },
  unmatched: { label: "Unmatched", tone: "amber" },
  rejected: { label: "Rejected", tone: "crimson" },
};

type Filter = "all" | ResultStatus;

/**
 * Drop many logo images and/or ZIP archives. Each file is matched to a tenant by its file name
 * (`burger-king.svg` → slug `burger-king`). Large selections are sent in several requests so none
 * exceeds the API's request-size limit; the per-file outcome of every request is merged into one table.
 */
export function BulkLogoUploader() {
  const toast = useToast();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [queue, setQueue] = useState<File[]>([]);
  const [results, setResults] = useState<ResultRow[]>([]);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  const queueBytes = queue.reduce((sum, f) => sum + f.size, 0);
  const batchCount = chunkBySize(queue).length;

  function addFiles(list: FileList | File[]) {
    const incoming = Array.from(list);
    const refused: ResultRow[] = [];
    const accepted: File[] = [];
    for (const file of incoming) {
      if (isAcceptedLogoFile(file.name)) accepted.push(file);
      else refused.push({ key: `skip-${file.name}-${file.size}-${Math.random()}`, file: file.name, status: "rejected", reason: "Only PNG, JPG, WebP, SVG images and ZIP archives are accepted" });
    }
    setQueue((current) => {
      const seen = new Set(current.map((f) => `${f.name}:${f.size}`));
      return [...current, ...accepted.filter((f) => !seen.has(`${f.name}:${f.size}`))];
    });
    if (refused.length > 0) {
      setResults((current) => [...refused, ...current]);
      toast.error(`${refused.length} file${refused.length === 1 ? " was" : "s were"} not images or ZIPs and were skipped.`);
    }
  }

  async function upload() {
    if (queue.length === 0 || busy) return;
    setBusy(true);
    const batches = chunkBySize(queue);
    setProgress({ done: 0, total: batches.length });
    const collected: ResultRow[] = [];

    for (const [index, batch] of batches.entries()) {
      try {
        const body = new FormData();
        for (const file of batch) body.append("files", file, file.name);
        const report = await adminFetch<BulkReport>("/api/admin/tenants/logos/bulk", { method: "POST", body });
        collected.push(...rowsFromReport(report, index));
      } catch (error) {
        const reason = errorMessage(error);
        for (const [i, file] of batch.entries()) collected.push({ key: `${index}-e-${i}`, file: file.name, status: "rejected", reason });
        if (error instanceof AdminApiError && (error.status === 401 || error.status === 403)) break;
      }
      setProgress({ done: index + 1, total: batches.length });
    }

    setResults((current) => [...collected, ...current.filter((r) => r.key.startsWith("skip-"))]);
    setFilter("all");
    setQueue([]);
    setBusy(false);
    setProgress(null);

    const replaced = collected.filter((r) => r.status === "replaced").length;
    if (replaced > 0) toast.success(`${replaced} logo${replaced === 1 ? "" : "s"} replaced.`);
    else toast.info("No logos were replaced. Check the results below.");
  }

  const counts: Record<ResultStatus, number> = { replaced: 0, unmatched: 0, rejected: 0 };
  for (const r of results) counts[r.status]++;
  const shown = filter === "all" ? results : results.filter((r) => r.status === filter);

  return (
    <div className="space-y-6">
      <Card>
        <CardBody>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!busy) setOver(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              if (!busy) addFiles(e.dataTransfer.files);
            }}
            className={cn("flex flex-col items-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors", over ? "border-ocean bg-ocean/5" : "border-line bg-background")}
          >
            <span className="mb-4 flex size-14 items-center justify-center rounded-full bg-ocean/10 text-ocean-ink">
              <UploadCloud className="size-7" aria-hidden />
            </span>
            <p className="text-base font-bold">Drop logos or ZIP files here</p>
            <p className="mt-1 max-w-lg text-sm text-muted">
              Name each file after the tenant&apos;s slug, for example <code className="rounded bg-line/60 px-1.5 py-0.5 text-foreground">burger-king.svg</code>. A ZIP can hold up to 200 images. PNG, JPG, WebP or SVG, 5 MB each.
            </p>
            <label htmlFor={inputId} className="sr-only">
              Choose logo files
            </label>
            <input
              id={inputId}
              ref={input}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/svg+xml,.zip,application/zip"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const files = e.target.files ? Array.from(e.target.files) : [];
                e.target.value = "";
                addFiles(files);
              }}
            />
            <Button variant="outline" className="mt-5" disabled={busy} onClick={() => input.current?.click()}>
              Choose files
            </Button>
          </div>
        </CardBody>
      </Card>

      {queue.length > 0 ? (
        <Card>
          <CardHeader
            title={`${queue.length} file${queue.length === 1 ? "" : "s"} ready`}
            description={`${formatBytes(queueBytes)} in total${batchCount > 1 ? `, sent in ${batchCount} requests` : ""}.`}
            actions={
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" disabled={busy} onClick={() => setQueue([])}>
                  Clear
                </Button>
                <Button size="sm" disabled={busy} onClick={() => void upload()}>
                  {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UploadCloud className="size-4" aria-hidden />}
                  {busy && progress ? `Uploading ${progress.done} / ${progress.total}…` : "Upload and match"}
                </Button>
              </div>
            }
          />
          <ul className="max-h-72 divide-y divide-line overflow-y-auto">
            {queue.map((file) => (
              <li key={`${file.name}:${file.size}`} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                {isZip(file.name) ? <FileArchive className="size-4 shrink-0 text-muted" aria-hidden /> : <span className="size-4 shrink-0" aria-hidden />}
                <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
                <span className="text-muted tabular-nums">{formatBytes(file.size)}</span>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Remove ${file.name}`}
                  onClick={() => setQueue((current) => current.filter((f) => f !== file))}
                  className="flex size-7 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-foreground disabled:opacity-50"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {results.length > 0 ? (
        <Card>
          <CardHeader
            title="Results"
            description="What happened to each file. Replaced logos are live on the website immediately."
            actions={
              <div role="group" aria-label="Filter results" className="inline-flex flex-wrap gap-1 rounded-full border border-line p-1">
                {(
                  [
                    { value: "all", label: `All ${results.length}` },
                    { value: "replaced", label: `Replaced ${counts.replaced}` },
                    { value: "unmatched", label: `Unmatched ${counts.unmatched}` },
                    { value: "rejected", label: `Rejected ${counts.rejected}` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    aria-pressed={filter === f.value}
                    onClick={() => setFilter(f.value)}
                    className={cn("h-8 rounded-full px-3 text-xs font-semibold transition-colors", filter === f.value ? "bg-foreground text-background" : "text-muted hover:text-foreground")}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            }
          />
          {shown.length === 0 ? (
            <EmptyState title="Nothing in this view" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] border-collapse text-sm">
                <caption className="sr-only">Bulk logo import results</caption>
                <thead>
                  <tr className="border-b border-line text-left">
                    {["File", "Result", "Matched tenant", "Detail"].map((h) => (
                      <th key={h} scope="col" className="px-4 py-3 text-xs font-semibold tracking-wide whitespace-nowrap text-muted uppercase">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shown.map((r) => (
                    <tr key={r.key}>
                      <td className="px-4 py-3 align-middle font-medium break-all">{r.file}</td>
                      <td className="px-4 py-3 align-middle">
                        <Badge tone={STATUS_BADGE[r.status].tone}>{STATUS_BADGE[r.status].label}</Badge>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        {r.tenant && r.slug ? (
                          <span className="flex items-center gap-3">
                            <LogoThumb name={r.tenant} logoUrl={r.url ?? null} className="w-14" />
                            <span className="min-w-0">
                              <Link href={`/admin/tenants?q=${encodeURIComponent(r.slug)}`} className="block font-semibold hover:text-ocean-ink hover:underline">
                                {r.tenant}
                              </Link>
                              <span className="block text-xs text-muted">{r.slug}</span>
                            </span>
                          </span>
                        ) : (
                          <span className="text-muted">None</span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-middle text-muted">{r.reason ?? "Logo saved and the old file removed."}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}
    </div>
  );
}
