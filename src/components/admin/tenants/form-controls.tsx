"use client";

import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";
import { Select } from "@/components/ui/field";
import { cn } from "@/lib/utils";

/** The shared <Select> with a visible chevron (the base control has `appearance-none`). */
export function SelectBox({ className, children, ...props }: ComponentProps<typeof Select>) {
  return (
    <div className={cn("relative", className)}>
      <Select {...props}>{children}</Select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  );
}

/** Accessible on/off switch with a label and an optional description. */
export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
  busy,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  busy?: boolean;
}) {
  return (
    <div className="flex items-start gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled || busy}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "bg-emerald" : "bg-line",
        )}
      >
        <span className={cn("inline-block size-5 rounded-full bg-white shadow transition-transform", checked ? "translate-x-[1.375rem]" : "translate-x-0.5")} />
      </button>
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {description ? <p className="text-xs text-muted">{description}</p> : null}
      </div>
    </div>
  );
}
