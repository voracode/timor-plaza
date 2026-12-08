"use client";

import { Field, Input } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { DAY_LONG, DAY_SHORT, WEEK_ORDER, runsPastMidnight, type RecurrenceDraft } from "./schedule";

/**
 * Weekly recurrence builder: weekday chips plus a start/end time (Dili time). It only edits the
 * draft; the editor turns it into `recurrenceJson` + the human text via `schedule.ts`.
 */
export function RecurrenceBuilder({
  id,
  value,
  onChange,
  error,
  disabled,
}: {
  id: string;
  value: RecurrenceDraft;
  onChange: (next: RecurrenceDraft) => void;
  error?: string | null;
  disabled?: boolean;
}) {
  function toggle(day: number) {
    const days = value.days.includes(day) ? value.days.filter((d) => d !== day) : [...value.days, day];
    onChange({ ...value, days });
  }

  return (
    <div className="grid gap-4 sm:col-span-2">
      <fieldset aria-describedby={error ? `${id}-days-error` : undefined}>
        <legend className="mb-1.5 text-sm font-medium">
          Repeats on <span aria-hidden className="text-crimson-ink">*</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {WEEK_ORDER.map((day) => {
            const on = value.days.includes(day);
            return (
              <button
                key={day}
                type="button"
                role="checkbox"
                aria-checked={on}
                aria-label={DAY_LONG[day]}
                disabled={disabled}
                onClick={() => toggle(day)}
                className={cn(
                  "h-10 min-w-14 rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-60",
                  on ? "border-ocean bg-ocean text-white" : "border-line bg-surface text-foreground hover:bg-line/60",
                )}
              >
                {DAY_SHORT[day]}
              </button>
            );
          })}
        </div>
        {error ? (
          <p id={`${id}-days-error`} role="alert" className="mt-1.5 text-xs font-medium text-crimson-ink">
            {error}
          </p>
        ) : null}
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={`${id}-start`} label="Starts at" required hint="Dili time (UTC+9)">
          <Input id={`${id}-start`} type="time" value={value.start} disabled={disabled} onChange={(e) => onChange({ ...value, start: e.target.value })} />
        </Field>
        <Field id={`${id}-end`} label="Ends at" hint={runsPastMidnight(value) ? "Ends the next day" : "Leave empty if there is no set end"}>
          <Input id={`${id}-end`} type="time" value={value.end} disabled={disabled} onChange={(e) => onChange({ ...value, end: e.target.value })} />
        </Field>
      </div>
    </div>
  );
}
