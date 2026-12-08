"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/admin/providers";
import { Button } from "@/components/ui/button";

interface ErrorBody {
  error?: { message?: string };
}

/**
 * Downloads the filtered log as CSV from `/api/admin/audit-logs/export`. A plain link would navigate away
 * to a JSON error page when the server refuses (e.g. more than 20,000 rows), so this fetches and reports in a toast.
 */
export function ExportCsvButton({ query }: { query: Record<string, string> }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      const qs = new URLSearchParams(query).toString();
      const res = await fetch(`/api/admin/audit-logs/export${qs ? `?${qs}` : ""}`, { credentials: "same-origin" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as ErrorBody | null;
        throw new Error(body?.error?.message ?? `Export failed (${res.status})`);
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const name = /filename="([^"]+)"/.exec(disposition)?.[1] ?? "timor-plaza-audit.csv";
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success("Export downloaded. The export itself is recorded in the audit log.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="outline" onClick={download} disabled={busy}>
      <Download className="size-4" aria-hidden />
      {busy ? "Exporting…" : "Export CSV"}
    </Button>
  );
}
