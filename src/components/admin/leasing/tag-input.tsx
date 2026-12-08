"use client";

import { X } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { controlClass } from "@/components/ui/field";
import { cn } from "@/lib/utils";

/**
 * Free-text tag field. Enter or comma adds a tag, Backspace on an empty box removes the last one,
 * pasting "a, b, c" adds three. Duplicates (case-insensitive) are ignored.
 */
export function TagInput({
  id,
  value,
  onChange,
  disabled,
  invalid,
  max = 30,
  maxLength = 60,
  placeholder = "Type an amenity and press Enter",
  describedBy,
}: {
  id: string;
  value: string[];
  onChange: (tags: string[]) => void;
  disabled?: boolean;
  invalid?: boolean;
  max?: number;
  maxLength?: number;
  placeholder?: string;
  describedBy?: string;
}) {
  const [draft, setDraft] = useState("");

  function addMany(raw: string) {
    const parts = raw
      .split(/[,\n]/)
      .map((p) => p.trim().slice(0, maxLength))
      .filter(Boolean);
    if (parts.length === 0) return;
    const next = [...value];
    for (const part of parts) {
      if (next.length >= max) break;
      if (!next.some((t) => t.toLowerCase() === part.toLowerCase())) next.push(part);
    }
    if (next.length !== value.length) onChange(next);
    setDraft("");
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addMany(draft);
    } else if (e.key === "Backspace" && draft === "" && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  const full = value.length >= max;

  return (
    <div>
      <div className={cn(controlClass, "flex flex-wrap items-center gap-2 px-3 py-2 focus-within:border-ocean", disabled && "opacity-60")} aria-invalid={invalid || undefined}>
        {value.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-ocean/10 py-1 pr-1.5 pl-3 text-sm font-medium text-ocean-ink">
            {tag}
            {disabled ? null : (
              <button type="button" onClick={() => onChange(value.filter((t) => t !== tag))} aria-label={`Remove ${tag}`} className="flex size-5 items-center justify-center rounded-full hover:bg-ocean/20">
                <X className="size-3.5" aria-hidden />
              </button>
            )}
          </span>
        ))}
        <input
          id={id}
          type="text"
          value={draft}
          disabled={disabled || full}
          maxLength={maxLength * 4}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => addMany(draft)}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text");
            if (/[,\n]/.test(text)) {
              e.preventDefault();
              addMany(draft + text);
            }
          }}
          placeholder={value.length === 0 ? placeholder : full ? "" : "Add another"}
          aria-describedby={describedBy}
          className="min-w-[10rem] flex-1 bg-transparent py-1 text-base outline-none placeholder:text-muted/70"
        />
      </div>
      <p className="mt-1.5 text-xs text-muted" aria-live="polite">
        {value.length} of {max} amenities{full ? " (limit reached)" : ""}
      </p>
    </div>
  );
}
