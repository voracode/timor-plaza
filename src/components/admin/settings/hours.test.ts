import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SETTING_SCHEMAS } from "@/lib/validation/admin";
import { describeDay, emptyDays, hoursPayload, hoursState } from "./hours";

describe("opening hours editor", () => {
  it("treats a null setting as 'not set' and sends null back", () => {
    const state = hoursState(null);
    assert.equal(state.unset, true);
    assert.deepEqual(hoursPayload(state), { payload: { mall: null }, errors: {} });
  });

  it("round-trips a stored week through the server schema", () => {
    const stored = { mon: [{ open: "09:00", close: "21:00" }], sat: [{ open: "10:00", close: "23:00" }, { open: "23:30", close: "02:00" }] };
    const { payload, errors } = hoursPayload(hoursState(stored));
    assert.deepEqual(errors, {});
    assert.equal(payload.mall?.sun?.length, 0);
    assert.ok(SETTING_SCHEMAS.openingHours.safeParse(payload).success);
  });

  it("asks for at least one open day when hours are set", () => {
    const state = { unset: false, days: emptyDays() };
    assert.match(hoursPayload(state).errors.mall!, /at least one day/);
  });

  it("flags a half-filled range", () => {
    const days = emptyDays();
    days.tue = [{ open: "09:00", close: "" }];
    assert.match(hoursPayload({ unset: false, days }).errors.mall!, /Tuesday/);
  });

  it("describes days", () => {
    assert.equal(describeDay([]), "Closed");
    assert.equal(describeDay([{ open: "09:00", close: "21:00" }]), "09:00–21:00");
  });
});
