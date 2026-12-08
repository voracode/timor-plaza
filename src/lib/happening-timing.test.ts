import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { endsLabel, timingOf, type TimedItem } from "./happening-timing";

const at = (iso: string) => new Date(iso);

const market: TimedItem = {
  isRecurring: true,
  recurrence: { days: [6], start: "17:00", end: "22:00" },
  startsAt: null,
  expiresAt: null,
};

describe("timingOf — weekly events (Asia/Dili)", () => {
  it("is live during the Saturday market", () => {
    // Saturday 2026-12-12 19:00 Dili = 10:00 UTC
    const t = timingOf(market, at("2026-12-12T10:00:00Z"));
    assert.equal(t.live, true);
    assert.equal(t.upcoming, false);
  });

  it("points at next Saturday once it has finished", () => {
    // Saturday 22:30 Dili = 13:30 UTC
    const t = timingOf(market, at("2026-12-12T13:30:00Z"));
    assert.equal(t.live, false);
    assert.equal(t.upcoming, true);
    assert.equal(t.start?.toISOString(), "2026-12-19T08:00:00.000Z"); // 17:00 Dili
  });

  it("an open-ended weekly item (Friday livestream) is upcoming, never 'live'", () => {
    const livestream: TimedItem = { ...market, recurrence: { days: [5], start: "17:00" } };
    const t = timingOf(livestream, at("2026-12-11T09:30:00Z")); // Fri 18:30 Dili, after its start
    assert.equal(t.live, false);
  });
});

describe("timingOf — one-off events and promos", () => {
  const promo: TimedItem = {
    isRecurring: false,
    recurrence: null,
    startsAt: "2026-12-01T00:00:00Z",
    expiresAt: "2026-12-20T14:59:59Z", // end of 20 Dec in Dili
  };

  it("is live between start and expiry", () => {
    const t = timingOf(promo, at("2026-12-08T08:00:00Z"));
    assert.equal(t.live, true);
    assert.equal(t.daysLeft, 12);
  });

  it("is upcoming before it starts", () => {
    const t = timingOf(promo, at("2026-11-20T08:00:00Z"));
    assert.equal(t.live, false);
    assert.equal(t.upcoming, true);
  });

  it("is not live after it expires", () => {
    assert.equal(timingOf(promo, at("2026-12-21T00:00:00Z")).live, false);
  });

  it("an undated promo is neither live nor upcoming and has no countdown", () => {
    const t = timingOf({ isRecurring: false, recurrence: null, startsAt: null, expiresAt: null }, at("2026-12-08T08:00:00Z"));
    assert.deepEqual([t.live, t.upcoming, t.daysLeft], [false, false, null]);
  });
});

describe("endsLabel", () => {
  it("chooses the right wording", () => {
    assert.equal(endsLabel(null), null);
    assert.deepEqual(endsLabel(0), { kind: "today" });
    assert.deepEqual(endsLabel(1), { kind: "tomorrow" });
    assert.deepEqual(endsLabel(5), { kind: "days", days: 5 });
    assert.deepEqual(endsLabel(40), { kind: "none" });
  });
});
