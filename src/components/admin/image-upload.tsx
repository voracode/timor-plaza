"use client";

import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import Image from "next/image";
import { useId, useRef, useState } from "react";
import { adminFetch, errorMessage } from "./api";
import { useToast } from "./providers";
import { cn } from "@/lib/utils";

/** Allowed `purpose` values of POST /api/upload (each is permission-checked on the server). */
export type UploadPurpose = "tenant-logo" | "tenant-gallery" | "event-poster" | "event-banner" | "hero-banner" | "leasing-floorplan";

/**
 * Image field: click or drop a file, it is uploaded to /api/upload (validated by content on the
 * server), and `onChange` receives the stored public URL to save on the record (or `null`).
 *
 *   <ImageUpload purpose="event-poster" value={posterUrl} onChange={setPosterUrl} label="Poster" />
 */
export function ImageUpload({
  purpose,
  value,
  onChange,
  label,
  hint = "PNG, JPG, WebP or SVG up to 5 MB.",
  aspect = "aspect-[4/3]",
  contain = false,
  accept = "image/png,image/jpeg,image/webp,image/svg+xml",
  disabled,
}: {
  purpose: UploadPurpose;
  value: string | null;
  onChange: (url: string | null) => void;
  label: string;
  hint?: string;
  /** Tailwind aspect class for the preview frame. */
  aspect?: string;
  /** Logos: fit inside the frame instead of cropping. */
  contain?: boolean;
  accept?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("purpose", purpose);
      form.set("label", file.name.replace(/\.[^.]+$/, ""));
      const result = await adminFetch<{ url: string }>("/api/upload", { method: "POST", body: form });
      onChange(result.url);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!disabled) void upload(e.dataTransfer.files[0]);
        }}
        className={cn("relative overflow-hidden rounded-xl border-2 border-dashed bg-background transition-colors", over ? "border-ocean bg-ocean/5" : "border-line", aspect)}
      >
        {value ? (
          <Image src={value} alt="" fill unoptimized sizes="320px" className={contain ? "bg-white object-contain p-4" : "object-cover"} />
        ) : (
          <button type="button" onClick={() => input.current?.click()} disabled={disabled || busy} className="flex size-full flex-col items-center justify-center gap-2 p-4 text-center text-sm text-muted hover:text-foreground">
            <ImagePlus className="size-7" aria-hidden />
            <span className="font-semibold">Click or drop an image</span>
          </button>
        )}

        {busy ? (
          <div className="absolute inset-0 flex items-center justify-center bg-surface/70 backdrop-blur-sm" role="status">
            <Loader2 className="size-6 animate-spin text-ocean" aria-hidden />
            <span className="sr-only">Uploading…</span>
          </div>
        ) : null}

        {value && !disabled ? (
          <div className="absolute top-2 right-2 flex gap-1.5">
            <button type="button" onClick={() => input.current?.click()} className="rounded-full bg-slate-deep/80 px-3 py-1 text-xs font-semibold text-white backdrop-blur hover:bg-slate-deep">
              Replace
            </button>
            <button type="button" onClick={() => onChange(null)} aria-label={`Remove ${label}`} className="flex size-7 items-center justify-center rounded-full bg-crimson text-white hover:brightness-110">
              <Trash2 className="size-3.5" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
      <input id={id} ref={input} type="file" accept={accept} className="sr-only" disabled={disabled} onChange={(e) => void upload(e.target.files?.[0])} />
      <p className="mt-1.5 text-xs text-muted">{hint}</p>
    </div>
  );
}
