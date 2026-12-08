"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

/** An editable list of short text values (Instagram handles, YouTube channel names…). */
export function StringListEditor({
  id,
  label,
  values,
  onChange,
  max,
  placeholder,
  prefix,
  maxLength = 80,
  addLabel,
}: {
  id: string;
  /** Singular item name for accessible labels, e.g. "Instagram handle". */
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  max: number;
  placeholder?: string;
  /** Static text shown before each input, e.g. "@". */
  prefix?: string;
  maxLength?: number;
  addLabel: string;
}) {
  return (
    <div className="space-y-2">
      {values.length === 0 ? <p className="text-sm text-muted">None added.</p> : null}
      {values.map((value, i) => (
        <div key={i} className="flex items-center gap-2">
          {prefix ? <span aria-hidden className="text-muted">{prefix}</span> : null}
          <Input
            id={`${id}-${i}`}
            aria-label={`${label} ${i + 1}`}
            value={value}
            placeholder={placeholder}
            maxLength={maxLength}
            onChange={(e) => onChange(values.map((v, j) => (j === i ? e.target.value : v)))}
          />
          <Button variant="ghost" size="icon" onClick={() => onChange(values.filter((_, j) => j !== i))} aria-label={`Remove ${label} ${i + 1}`}>
            <Trash2 className="size-4" aria-hidden />
          </Button>
        </div>
      ))}
      <Button variant="outline" size="sm" onClick={() => onChange([...values, ""])} disabled={values.length >= max}>
        <Plus className="size-4" aria-hidden />
        {addLabel}
        {values.length >= max ? ` (max ${max})` : ""}
      </Button>
    </div>
  );
}
