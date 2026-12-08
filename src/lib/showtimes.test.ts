import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { groupShowtimes } from "./showtimes";

const show = (id: string, iso: string) => ({ id, startsAt: iso, hallName: "Hall 1", ticketPriceUsd: 6 });

// "now" = Saturday 2026-12-12 19:00 in Dili (= 10:00 UTC)
const NOW = new Date("2026-12-12T10:00:00Z");

describe("groupShowtimes (Asia/Dili days)", () => {
  it("groups by Dili calendar day and labels today / tomorrow", () => {
    const days = groupShowtimes(
      [
        show("a", "2026-12-12T12:00:00Z"), // 21:00 Dili, today
        show("b", "2026-12-13T05:00:00Z"), // 14:00 Dili, tomorrow
        show("c", "2026-12-13T11:00:00Z"), // 20:00 Dili, tomorrow
        show("d", "2026-12-15T05:00:00Z"), // 3 days ahead
      ],
      NOW,
    );
    assert.deepEqual(days.map((d) => [d.key, d.daysFromToday, d.items.map((i) => i.id)]), [
      ["2026-12-12", 0, ["a"]],
      ["2026-12-13", 1, ["b", "c"]],
      ["2026-12-15", 3, ["d"]],
    ]);
  });

  it("uses the Dili day, not the UTC day, near midnight", () => {
    // 2026-12-12T16:30Z is 01:30 on the 13th in Dili: it belongs to TOMORROW's list.
    const [day] = groupShowtimes([show("late", "2026-12-12T16:30:00Z")], NOW);
    assert.equal(day?.key, "2026-12-13");
    assert.equal(day?.daysFromToday, 1);
  });

  it("drops sessions that already started, with a short grace period", () => {
    const days = groupShowtimes(
      [
        show("old", "2026-12-12T08:00:00Z"), // 2 h ago
        show("just-started", "2026-12-12T09:50:00Z"), // 10 min ago → still listed
        show("soon", "2026-12-12T10:30:00Z"),
      ],
      NOW,
    );
    assert.deepEqual(days.flatMap((d) => d.items.map((i) => i.id)), ["just-started", "soon"]);
  });

  it("sorts sessions inside a day and handles an empty list", () => {
    const [day] = groupShowtimes([show("2", "2026-12-12T13:00:00Z"), show("1", "2026-12-12T11:00:00Z")], NOW);
    assert.deepEqual(day?.items.map((i) => i.id), ["1", "2"]);
    assert.deepEqual(groupShowtimes([], NOW), []);
  });
});
