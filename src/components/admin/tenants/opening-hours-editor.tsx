"use client";

import { Copy, Plus, X } from "lucide-react";
import type { DayKey } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Toggle } from "./form-controls";
import {
  copyDayToAll,
  DAY_LABELS,
  DEFAULT_RANGE,
  MAX_RANGES_PER_DAY,
  WEEK_ORDER,
  type DayState,
  type HoursState,
} from "./opening-hours";

const timeInput = "h-10 rounded-lg border border-line bg-surface px-2.5 text-sm tabular-nums text-foreground focus-visible:border-ocean disabled:opacity-60";

/**
 * Seven-day opening-hours editor (times in Dili time). Each day is closed, open 24 hours, or has
 * up to four open/close ranges. Hours can be left unset, in which case the website shows no
 * Open/Closed badge for the tenant.
 */
export function OpeningHoursEditor({
  value,
  onChange,
  errors,
  disabled,
}: {
  value: HoursState;
  onChange: (next: HoursState) => void;
  /** Per-day validation messages. */
  errors: Partial<Record<DayKey, string>>;
  disabled?: boolean;
}) {
  function setDay(day: DayKey, next: DayState) {
    onChange({ ...value, week: { ...value.week, [day]: next } });
  }

  return (
    <div className="sm:col-span-2">
      <Toggle
        checked={value.enabled}
        onChange={(enabled) => onChange({ ...value, enabled })}
        disabled={disabled}
        label="Show opening hours"
        description="Off means the hours are unknown: the website shows no Open / Closed badge for this tenant."
      />

      {value.enabled ? (
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted">All times are Dili time (Asia/Dili). A closing time earlier than the opening time runs past midnight.</p>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange({ ...value, week: copyDayToAll(value.week, "mon") })}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-sm font-semibold hover:bg-line/60 disabled:pointer-events-none disabled:opacity-50"
            >
              <Copy className="size-4" aria-hidden />
              Copy Monday to all days
            </button>
          </div>

          <ul className="divide-y divide-line rounded-xl border border-line">
            {WEEK_ORDER.map((day) => {
              const d = value.week[day];
              const error = errors[day];
              return (
                <li key={day} className="grid gap-3 p-3 sm:grid-cols-[7.5rem_11rem_1fr] sm:items-start">
                  <p className="pt-2 text-sm font-semibold">{DAY_LABELS[day]}</p>

                  <div role="radiogroup" aria-label={`${DAY_LABELS[day]} status`} className="inline-flex h-10 w-fit overflow-hidden rounded-full border border-line text-sm font-semibold">
                    {(
                      [
                        { mode: "open", label: "Open" },
                        { mode: "allDay", label: "24 h" },
                        { mode: "closed", label: "Closed" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.mode}
                        type="button"
                        role="radio"
                        aria-checked={d.mode === opt.mode}
                        disabled={disabled}
                        onClick={() => setDay(day, { mode: opt.mode, ranges: opt.mode === "open" && d.ranges.length === 0 ? [{ ...DEFAULT_RANGE }] : d.ranges })}
                        className={cn("px-3.5 transition-colors disabled:cursor-not-allowed", d.mode === opt.mode ? "bg-foreground text-background" : "hover:bg-line/60")}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="min-w-0">
                    {d.mode === "open" ? (
                      <div className="flex flex-col gap-2">
                        {d.ranges.map((r, i) => (
                          <div key={i} className="flex flex-wrap items-center gap-2">
                            <input
                              type="time"
                              aria-label={`${DAY_LABELS[day]} range ${i + 1} opens`}
                              value={r.open}
                              disabled={disabled}
                              onChange={(e) => setDay(day, { ...d, ranges: d.ranges.map((x, j) => (j === i ? { ...x, open: e.target.value } : x)) })}
                              className={timeInput}
                            />
                            <span className="text-sm text-muted" aria-hidden>
                              to
                            </span>
                            <input
                              type="time"
                              aria-label={`${DAY_LABELS[day]} range ${i + 1} closes`}
                              value={r.close}
                              disabled={disabled}
                              onChange={(e) => setDay(day, { ...d, ranges: d.ranges.map((x, j) => (j === i ? { ...x, close: e.target.value } : x)) })}
                              className={timeInput}
                            />
                            {d.ranges.length > 1 ? (
                              <button
                                type="button"
                                disabled={disabled}
                                onClick={() => setDay(day, { ...d, ranges: d.ranges.filter((_, j) => j !== i) })}
                                aria-label={`Remove ${DAY_LABELS[day]} range ${i + 1}`}
                                className="flex size-8 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-foreground disabled:opacity-50"
                              >
                                <X className="size-4" aria-hidden />
                              </button>
                            ) : null}
                          </div>
                        ))}
                        {d.ranges.length < MAX_RANGES_PER_DAY ? (
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => setDay(day, { ...d, ranges: [...d.ranges, { open: "13:00", close: "18:00" }] })}
                            className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-ocean-ink hover:underline disabled:opacity-50"
                          >
                            <Plus className="size-4" aria-hidden />
                            Add a range (e.g. after a lunch break)
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <p className="pt-2 text-sm text-muted">{d.mode === "allDay" ? "Open 24 hours" : "Closed all day"}</p>
                    )}
                    {error ? (
                      <p role="alert" className="mt-1.5 text-xs font-medium text-crimson-ink">
                        {error}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
