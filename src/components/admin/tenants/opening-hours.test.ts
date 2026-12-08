import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { copyDayToAll, emptyHours, fromOpeningHours, summariseHours, toOpeningHours, validateHours } from "./opening-hours";

describe("opening hours editor state", () => {
  it("treats null / junk as unknown hours", () => {
    assert.equal(fromOpeningHours(null).enabled, false);
    assert.equal(fromOpeningHours("nope").enabled, false);
    assert.equal(toOpeningHours(emptyHours()), null);
  });

  it("round-trips ranges, closed days and 24-hour days", () => {
    const stored = {
      mon: [{ open: "09:00", close: "12:00" }, { open: "13:00", close: "18:00" }],
      tue: [],
      wed: [{ open: "00:00", close: "24:00" }],
    };
    const state = fromOpeningHours(stored);
    assert.equal(state.enabled, true);
    assert.equal(state.week.mon.mode, "open");
    assert.equal(state.week.tue.mode, "closed");
    assert.equal(state.week.wed.mode, "allDay");
    assert.equal(state.week.sun.mode, "closed"); // missing day = closed

    const out = toOpeningHours(state);
    assert.deepEqual(out?.mon, stored.mon);
    assert.deepEqual(out?.tue, []);
    assert.deepEqual(out?.wed, stored.wed);
    assert.deepEqual(out?.sun, []);
  });

  it("ignores malformed ranges", () => {
    const state = fromOpeningHours({ mon: [{ open: 9, close: "18:00" }, { open: "10:00", close: "11:00" }] });
    assert.deepEqual(state.week.mon.ranges, [{ open: "10:00", close: "11:00" }]);
  });

  it("copies one day to the whole week without sharing references", () => {
    const state = fromOpeningHours({ mon: [{ open: "08:00", close: "17:00" }] });
    const week = copyDayToAll(state.week, "mon");
    assert.deepEqual(week.sun.ranges, [{ open: "08:00", close: "17:00" }]);
    week.sun.ranges[0]!.open = "10:00";
    assert.equal(week.mon.ranges[0]!.open, "08:00");
  });

  it("flags empty, incomplete and identical ranges", () => {
    const state = fromOpeningHours({ mon: [{ open: "09:00", close: "18:00" }] });
    state.week.tue = { mode: "open", ranges: [] };
    state.week.wed = { mode: "open", ranges: [{ open: "", close: "18:00" }] };
    state.week.thu = { mode: "open", ranges: [{ open: "09:00", close: "09:00" }] };
    const errors = validateHours(state);
    assert.equal(errors.mon, undefined);
    assert.ok(errors.tue);
    assert.ok(errors.wed);
    assert.ok(errors.thu);
  });

  it("summarises consecutive identical days", () => {
    const hours = { mon: [{ open: "09:00", close: "18:00" }], tue: [{ open: "09:00", close: "18:00" }], sat: [{ open: "09:00", close: "13:00" }] };
    assert.equal(summariseHours(fromOpeningHours(hours)), "Mon–Tue 09:00–18:00 · Wed–Fri closed · Sat 09:00–13:00 · Sun closed");
  });
});
