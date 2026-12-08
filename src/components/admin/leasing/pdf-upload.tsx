"use client";

import { ExternalLink, FileText, Loader2, Trash2, Upload } from "lucide-react";
import { useId, useRef, useState } from "react";
import { adminFetch, errorMessage } from "@/components/admin/api";
import { useToast } from "@/components/admin/providers";
import { cn } from "@/lib/utils";

const MAX_BYTES = 10 * 1024 * 1024;

function fileName(url: string): string {
  const last = url.split("/").pop() ?? "floorplan.pdf";
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

/**
 * Floorplan PDF field. The file is uploaded straight away to /api/upload (purpose `leasing-floorplan`,
 * validated by content on the server); `onChange` receives the stored URL, which is saved with the space.
 */
export function PdfUpload({
  value,
  onChange,
  disabled,
  error,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  disabled?: boolean;
  error?: string | null;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setLocalError(null);
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setLocalError("Only PDF files are accepted.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setLocalError("The PDF is larger than 10 MB.");
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("purpose", "leasing-floorplan");
      form.set("label", file.name.replace(/\.[^.]+$/, ""));
      const result = await adminFetch<{ url: string }>("/api/upload", { method: "POST", body: form });
      onChange(result.url);
      toast.info("Floorplan uploaded. Save the space to keep it.");
    } catch (e) {
      setLocalError(errorMessage(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const message = localError ?? error;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        Floorplan (PDF)
      </label>

      <div
        onDragOver={(e) => {
          if (disabled) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!disabled) void upload(e.dataTransfer.files[0]);
        }}
        className={cn("relative rounded-xl border-2 border-dashed bg-background p-4 transition-colors", over ? "border-ocean bg-ocean/5" : "border-line", message && "border-crimson")}
      >
        {value ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-crimson/10 text-crimson-ink">
              <FileText className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{fileName(value)}</p>
              <a href={value} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-ocean-ink hover:underline">
                View floorplan
                <ExternalLink className="size-3.5" aria-hidden />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </div>
            {disabled ? null : (
              <div className="flex gap-2">
                <button type="button" onClick={() => input.current?.click()} disabled={busy} className="h-9 rounded-full border border-line px-4 text-sm font-semibold hover:bg-line/60 disabled:opacity-50">
                  Replace
                </button>
                <button type="button" onClick={() => onChange(null)} disabled={busy} aria-label="Remove floorplan" className="flex size-9 items-center justify-center rounded-full border border-line text-crimson-ink hover:bg-crimson/10 disabled:opacity-50">
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            )}
          </div>
        ) : (
          <button type="button" onClick={() => input.current?.click()} disabled={disabled || busy} className="flex w-full flex-col items-center gap-1.5 py-3 text-center text-sm text-muted enabled:hover:text-foreground">
            <Upload className="size-6" aria-hidden />
            <span className="font-semibold">{disabled ? "No floorplan uploaded" : "Click or drop a PDF"}</span>
            {disabled ? null : <span className="text-xs">PDF up to 10 MB, without scripts or attachments.</span>}
          </button>
        )}

        {busy ? (
          <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-surface/70 backdrop-blur-sm" role="status">
            <Loader2 className="size-6 animate-spin text-ocean" aria-hidden />
            <span className="sr-only">Uploading…</span>
          </div>
        ) : null}
      </div>

      <input id={id} ref={input} type="file" accept="application/pdf,.pdf" className="sr-only" disabled={disabled} onChange={(e) => void upload(e.target.files?.[0])} />
      {message ? (
        <p role="alert" className="mt-1.5 text-xs font-medium text-crimson-ink">
          {message}
        </p>
      ) : null}
    </div>
  );
}
