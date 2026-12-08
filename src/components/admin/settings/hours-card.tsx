"use client";

import { Copy, Plus, Trash2 } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import type { DayKey, TimeRange } from "@/lib/format";
import { DAY_LABELS, MAX_RANGES_PER_DAY, WEEK_ORDER, hoursPayload, hoursState, type HoursState } from "./hours";
import { SettingCard, useSettingForm, type BuildResult } from "./setting-form";
import type { OpeningHoursSetting, SettingMeta } from "./types";

function build(s: HoursState): BuildResult<HoursState> {
  const { payload, errors } = hoursPayload(s);
  return { payload, normalized: s, errors };
}

/** Defaults offered when someone first adds a range to a day. Nothing is stored until they save. */
const NEW_RANGE: TimeRange = { open: "09:00", close: "21:00" };

export function HoursCard({ initial, meta }: { initial: OpeningHoursSetting; meta: SettingMeta }) {
  const uid = useId();
  const form = useSettingForm("openingHours", hoursState(initial.mall), build);
  const { state, errors, update } = form;

  function setDay(day: DayKey, ranges: TimeRange[]) {
    update({ days: { ...state.days, [day]: ranges } }, "mall");
  }

  function copyMondayToAll() {
    const monday = state.days.mon.map((r) => ({ ...r }));
    update({ days: Object.fromEntries(WEEK_ORDER.map((d) => [d, monday.map((r) => ({ ...r }))])) as Record<DayKey, TimeRange[]> }, "mall");
  }

  return (
    <SettingCard
      id="hours"
      title="Mall opening hours"
      description="Dili time. Drives the Open / Closed badge on the website. Leave it as “not set” until the hours are confirmed: the site then shows no status at all."
      meta={meta}
      form={form}
    >
      <label className="flex items-start gap-3 rounded-xl border border-line bg-background p-3">
        <input
          type="checkbox"
          className="mt-0.5 size-4 accent-ocean"
          checked={state.unset}
          onChange={(e) => update({ unset: e.target.checked }, "mall")}
        />
        <span className="text-sm">
          <b>Not set</b>
          <span className="block text-muted">Hours are unknown. The site hides the Open / Closed status instead of guessing.</span>
        </span>
      </label>

      {state.unset ? null : (
        <div className="space-y-3">
          <ul className="divide-y divide-line rounded-xl border border-line">
            {WEEK_ORDER.map((day) => {
              const ranges = state.days[day];
              return (
                <li key={day} className="grid gap-2 px-3 py-3 sm:grid-cols-[7rem_1fr] sm:items-start">
                  <p className="pt-2 text-sm font-semibold">{DAY_LABELS[day]}</p>
                  <div className="space-y-2">
                    {ranges.length === 0 ? <p className="pt-2 text-sm text-muted">Closed</p> : null}
                    {ranges.map((range, i) => (
                      <div key={i} className="flex flex-wrap items-center gap-2">
                        <Input
                          type="time"
                          aria-label={`${DAY_LABELS[day]} range ${i + 1} opens`}
                          className="w-32"
                          value={range.open}
                          onChange={(e) => setDay(day, ranges.map((r, j) => (j === i ? { ...r, open: e.target.value } : r)))}
                        />
                        <span aria-hidden className="text-muted">to</span>
                        <Input
                          type="time"
                          aria-label={`${DAY_LABELS[day]} range ${i + 1} closes`}
                          className="w-32"
                          value={range.close}
                          onChange={(e) => setDay(day, ranges.map((r, j) => (j === i ? { ...r, close: e.target.value } : r)))}
                        />
                        <Button variant="ghost" size="icon" onClick={() => setDay(day, ranges.filter((_, j) => j !== i))} aria-label={`Remove ${DAY_LABELS[day]} range ${i + 1}`}>
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      </div>
                    ))}
                    <Button variant="outline" size="sm" onClick={() => setDay(day, [...ranges, { ...NEW_RANGE }])} disabled={ranges.length >= MAX_RANGES_PER_DAY}>
                      <Plus className="size-4" aria-hidden />
                      {ranges.length === 0 ? "Open this day" : "Add range"}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p id={`${uid}-help`} className="text-xs text-muted">
              A closing time earlier than the opening time runs past midnight (e.g. 18:00 to 02:00). Use 00:00 for midnight. A day with no range is closed.
            </p>
            <Button variant="outline" size="sm" onClick={copyMondayToAll} disabled={state.days.mon.length === 0} aria-describedby={`${uid}-help`}>
              <Copy className="size-4" aria-hidden />
              Copy Monday to every day
            </Button>
          </div>
        </div>
      )}

      {errors.mall ? (
        <p role="alert" className="text-sm font-medium text-crimson-ink">
          {errors.mall}
        </p>
      ) : null}
    </SettingCard>
  );
}
