import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { draftToRecurrence, recurrenceDraftError, recurrenceFromJson, runsPastMidnight, scheduleSummary } from "./schedule";

describe("recurrence builder", () => {
  it("builds the API shape with sorted unique days", () => {
    assert.deepEqual(draftToRecurrence({ days: [6, 5, 6], start: "17:00", end: "22:00" }), { days: [5, 6], start: "17:00", end: "22:00" });
  });

  it("omits the end for open-ended items", () => {
    assert.deepEqual(draftToRecurrence({ days: [5], start: "20:00", end: "" }), { days: [5], start: "20:00" });
  });

  it("rejects an empty or invalid draft", () => {
    assert.equal(recurrenceDraftError({ days: [], start: "17:00", end: "" }), "Pick at least one weekday");
    assert.equal(recurrenceDraftError({ days: [1], start: "", end: "" }), "Set a start time");
    assert.equal(draftToRecurrence({ days: [], start: "17:00", end: "" }), null);
  });

  it("reads stored JSON defensively", () => {
    assert.deepEqual(recurrenceFromJson({ days: [6, 9, "x"], start: "17:00", end: "22:00" }), { days: [6], start: "17:00", end: "22:00" });
    assert.deepEqual(recurrenceFromJson(null).days, []);
  });

  it("flags ranges that run past midnight", () => {
    assert.equal(runsPastMidnight({ days: [6], start: "22:00", end: "02:00" }), true);
    assert.equal(runsPastMidnight({ days: [6], start: "17:00", end: "22:00" }), false);
  });
});

describe("scheduleSummary (Asia/Dili)", () => {
  it("uses the stored rule text for weekly items", () => {
    const text = scheduleSummary({ isRecurring: true, recurrenceJson: { days: [6], start: "17:00", end: "22:00" }, recurrenceRule: "Every Saturday 17:00-22:00" });
    assert.equal(text, "Every Saturday 17:00-22:00");
  });

  it("describes a weekly rule when no text is stored", () => {
    assert.equal(scheduleSummary({ isRecurring: true, recurrenceJson: { days: [6], start: "17:00", end: "22:00" } }), "Every Saturday 17:00-22:00");
  });

  it("shows one-off windows in Dili time", () => {
    // 2026-12-12 10:00 UTC = 19:00 Dili
    const text = scheduleSummary({ isRecurring: false, startsAt: "2026-12-12T10:00:00.000Z", expiresAt: "2026-12-13T10:00:00.000Z" });
    assert.match(text, /7:00 PM/);
    assert.match(text, /→/);
  });

  it("handles undated items", () => {
    assert.equal(scheduleSummary({ isRecurring: false }), "No dates set");
  });
});
