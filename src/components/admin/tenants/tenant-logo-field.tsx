"use client";

import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import Image from "next/image";
import { useId, useRef, useState } from "react";
import { adminFetch, errorMessage } from "@/components/admin/api";
import { useToast } from "@/components/admin/providers";
import { cn } from "@/lib/utils";
import { initials } from "./logo-thumb";

const ACCEPT = "image/png,image/jpeg,image/webp,image/svg+xml";
const MAX_BYTES = 5 * 1024 * 1024;

export interface QueuedLogo {
  file: File;
  /** data: URL for the preview. */
  preview: string;
}

/**
 * The tenant's single logo. On an existing tenant the file is uploaded straight away to
 * `POST /api/admin/tenants/[id]/logo` (which replaces the old file). While creating a tenant there is
 * no id yet, so the chosen file is queued and the form uploads it right after the tenant is created.
 */
export function TenantLogoField({
  tenantId,
  name,
  logoUrl,
  onUploaded,
  onRemove,
  queued,
  onQueue,
  canUpload,
  canRemove,
}: {
  /** Set on an existing tenant. */
  tenantId?: string;
  name: string;
  logoUrl: string | null;
  /** Called with the new URL after an immediate upload. */
  onUploaded?: (url: string) => void;
  /** Called to detach the saved logo (needs `tenant:update`). */
  onRemove?: () => Promise<void> | void;
  queued?: QueuedLogo | null;
  onQueue?: (next: QueuedLogo | null) => void;
  canUpload: boolean;
  canRemove: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);

  const shown = queued?.preview ?? logoUrl;

  async function handle(file: File | undefined) {
    if (!file || !canUpload) return;
    if (!ACCEPT.split(",").includes(file.type)) {
      toast.error("Use a PNG, JPG, WebP or SVG image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("The logo must be 5 MB or smaller.");
      return;
    }

    if (!tenantId) {
      const reader = new FileReader();
      reader.onload = () => onQueue?.({ file, preview: String(reader.result) });
      reader.onerror = () => toast.error("Could not read that file.");
      reader.readAsDataURL(file);
      return;
    }

    setBusy(true);
    try {
      const body = new FormData();
      body.set("file", file);
      const result = await adminFetch<{ logoUrl: string }>(`/api/admin/tenants/${tenantId}/logo`, { method: "POST", body });
      onUploaded?.(result.logoUrl);
      toast.success("Logo replaced.");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (queued) {
      onQueue?.(null);
      return;
    }
    setBusy(true);
    try {
      await onRemove?.();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sm:col-span-2">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        Logo
      </label>
      <div className="flex flex-wrap items-start gap-5">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (canUpload) setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            void handle(e.dataTransfer.files[0]);
          }}
          className={cn(
            "relative aspect-[16/10] w-64 max-w-full overflow-hidden rounded-xl border-2 border-dashed transition-colors",
            shown ? "bg-white" : "bg-background",
            over ? "border-ocean" : "border-line",
          )}
        >
          {shown ? (
            <Image src={shown} alt={`${name || "Tenant"} logo`} fill unoptimized sizes="256px" className="object-contain p-5" />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-1 p-4 text-center text-sm text-muted">
              <span className="text-2xl font-extrabold tracking-tight" aria-hidden>
                {initials(name || "?")}
              </span>
              <span>No logo yet</span>
            </div>
          )}
          {busy ? (
            <div className="absolute inset-0 flex items-center justify-center bg-surface/70 backdrop-blur-sm" role="status">
              <Loader2 className="size-6 animate-spin text-ocean" aria-hidden />
              <span className="sr-only">Working…</span>
            </div>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-1 flex-col items-start gap-3 text-sm">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!canUpload || busy}
              onClick={() => input.current?.click()}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 font-semibold hover:bg-line/60 disabled:pointer-events-none disabled:opacity-50"
            >
              <ImagePlus className="size-4" aria-hidden />
              {shown ? "Replace logo" : "Choose logo"}
            </button>
            {shown && (queued || canRemove) ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void remove()}
                className="inline-flex h-10 items-center gap-2 rounded-full px-4 font-semibold text-crimson-ink hover:bg-crimson/10 disabled:pointer-events-none disabled:opacity-50"
              >
                <Trash2 className="size-4" aria-hidden />
                {queued ? "Discard" : "Remove"}
              </button>
            ) : null}
          </div>
          <p className="text-xs text-muted">
            PNG, JPG, WebP or SVG up to 5 MB, shown on a white plate. Drop a file on the frame or use the button.
            {!tenantId && canUpload ? " It is uploaded when you create the tenant." : ""}
            {!canUpload ? " Your role cannot upload logos." : ""}
          </p>
          {queued ? <p className="text-xs font-medium text-ocean-ink">Ready to upload: {queued.file.name}</p> : null}
        </div>
      </div>
      <input id={id} ref={input} type="file" accept={ACCEPT} className="sr-only" disabled={!canUpload || busy} onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // lets the same file be chosen again
          void handle(file);
        }}
      />
    </div>
  );
}
