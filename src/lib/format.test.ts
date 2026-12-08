import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  centsToUsd,
  describeRecurrence,
  diliDaysUntil,
  diliToUtc,
  endOfDiliDay,
  formatAuditTimestamp,
  formatDiliDateTime,
  formatDiliTime,
  formatUsd,
  formatUsdPerSqm,
  getDiliParts,
  getNextOccurrence,
  getOpenStatus,
  isExpired,
  isWithinWindow,
  parseDiliLocalInput,
  parseHm,
  toDiliLocalInput,
  usdToCents,
  type OpeningHours,
} from "./format";

// Dili is UTC+9: 17:00 Dili == 08:00 UTC.
const utc = (iso: string) => new Date(iso);

describe("USD formatting", () => {
  it("formats numbers, strings and Decimal-likes", () => {
    assert.equal(formatUsd(10), "$10.00");
    assert.equal(formatUsd("1234.5"), "$1,234.50");
    assert.equal(formatUsd({ toString: () => "0.99" }), "$0.99");
  });

  it("formats leasing rates", () => {
    assert.equal(formatUsdPerSqm(25), "$25.00 / sqm / month");
  });

  it("converts to and from cents without float drift", () => {
    assert.equal(usdToCents("19.99"), 1999);
    assert.equal(usdToCents(0.1 + 0.2), 30);
    assert.equal(centsToUsd(1999), 19.99);
    assert.throws(() => centsToUsd(1.5));
  });

  it("rejects garbage", () => {
    assert.throws(() => formatUsd("abc"), RangeError);
  });
});

describe("Dili clock", () => {
  it("converts UTC to Dili wall-clock (UTC+9)", () => {
    const p = getDiliParts(utc("2026-12-08T08:00:00Z"));
    assert.deepEqual(
      [p.year, p.month, p.day, p.hour, p.minute],
      [2026, 12, 8, 17, 0],
    );
  });

  it("rolls the date forward across midnight", () => {
    const p = getDiliParts(utc("2026-12-08T16:00:00Z")); // 01:00 on the 9th in Dili
    assert.deepEqual([p.day, p.hour], [9, 1]);
  });

  it("diliToUtc is the inverse of getDiliParts", () => {
    const instant = diliToUtc(2026, 12, 8, 22, 30);
    assert.equal(instant.toISOString(), "2026-12-08T13:30:00.000Z");
    const p = getDiliParts(instant);
    assert.deepEqual([p.day, p.hour, p.minute], [8, 22, 30]);
  });

  it("agrees with Intl for the Asia/Dili zone", () => {
    const instant = utc("2026-06-15T20:45:00Z");
    const intl = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Dili",
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      hourCycle: "h23",
    }).format(instant);
    const p = getDiliParts(instant);
    const pad = (n: number) => String(n).padStart(2, "0");
    assert.equal(intl, `${pad(p.day)}, ${pad(p.hour)}:${pad(p.minute)}`);
  });

  it("computes end of Dili day", () => {
    const end = endOfDiliDay(utc("2026-12-08T08:00:00Z"));
    assert.equal(formatAuditTimestamp(end), "2026-12-08 23:59:59 Asia/Dili");
  });

  it("parses and prints datetime-local values as Dili time", () => {
    const d = parseDiliLocalInput("2026-12-31T17:00");
    assert.equal(d?.toISOString(), "2026-12-31T08:00:00.000Z");
    assert.equal(toDiliLocalInput(d!), "2026-12-31T17:00");
    assert.equal(parseDiliLocalInput("2026-02-31T10:00"), null);
    assert.equal(parseDiliLocalInput("nonsense"), null);
  });
});

describe("display formatting", () => {
  it("renders in Asia/Dili regardless of the host zone", () => {
    const instant = utc("2026-12-08T08:00:00Z");
    assert.equal(formatDiliTime(instant, "en"), "5:00 PM");
    assert.match(formatDiliDateTime(instant, "en"), /Dec 8, 2026.*5:00\s?PM/);
  });

  it("formats audit timestamps", () => {
    assert.equal(
      formatAuditTimestamp(utc("2026-12-08T08:05:09Z")),
      "2026-12-08 17:05:09 Asia/Dili",
    );
  });
});

describe("opening hours", () => {
  const hours: OpeningHours = {
    mon: [{ open: "09:00", close: "21:00" }],
    tue: [{ open: "09:00", close: "21:00" }],
    sat: [{ open: "09:00", close: "22:00" }],
    fri: [{ open: "18:00", close: "02:00" }], // runs past midnight into Saturday
  };

  it("is unknown without hours", () => {
    assert.deepEqual(getOpenStatus(null), { state: "unknown" });
    assert.deepEqual(getOpenStatus({}), { state: "unknown" });
  });

  it("is open inside a range and reports the closing time", () => {
    // Monday 2026-12-07 10:00 Dili = 01:00 UTC
    const s = getOpenStatus(hours, utc("2026-12-07T01:00:00Z"));
    assert.equal(s.state, "open");
    if (s.state === "open") {
      assert.equal(formatAuditTimestamp(s.closesAt), "2026-12-07 21:00:00 Asia/Dili");
    }
  });

  it("is closed outside a range and reports the next opening", () => {
    // Monday 2026-12-07 22:00 Dili = 13:00 UTC → next open Tuesday 09:00
    const s = getOpenStatus(hours, utc("2026-12-07T13:00:00Z"));
    assert.equal(s.state, "closed");
    if (s.state === "closed") {
      assert.equal(formatAuditTimestamp(s.opensAt!), "2026-12-08 09:00:00 Asia/Dili");
    }
  });

  it("handles ranges that run past midnight", () => {
    // Saturday 2026-12-12 01:00 Dili = Friday 16:00 UTC; Friday's 18:00–02:00 is still open.
    const s = getOpenStatus(hours, utc("2026-12-11T16:00:00Z"));
    assert.equal(s.state, "open");
  });

  it("treats a missing day as closed", () => {
    // Sunday 2026-12-06 12:00 Dili
    const s = getOpenStatus(hours, utc("2026-12-06T03:00:00Z"));
    assert.equal(s.state, "closed");
  });

  it("merges back-to-back ranges (24h trading)", () => {
    const allDay: OpeningHours = Object.fromEntries(
      ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].map((d) => [
        d,
        [{ open: "00:00", close: "24:00" }],
      ]),
    );
    const s = getOpenStatus(allDay, utc("2026-12-07T01:00:00Z"));
    assert.equal(s.state, "open");
    if (s.state === "open") {
      // Closes at the end of the lookahead window, not at the end of "today".
      assert.ok(s.closesAt.getTime() - utc("2026-12-07T01:00:00Z").getTime() > 24 * 3600_000);
    }
  });

  it("rejects malformed times", () => {
    assert.equal(parseHm("24:00"), 1440);
    assert.throws(() => parseHm("9:00"), RangeError);
    assert.throws(() => parseHm("25:00"), RangeError);
  });
});

describe("weekly recurrence", () => {
  // Saturday Night Market: every Saturday 17:00–22:00 Dili.
  const market = { days: [6], start: "17:00", end: "22:00" };
  // Mall Livestream: every Friday 17:00, open-ended.
  const livestream = { days: [5], start: "17:00" };

  it("finds the next Saturday market", () => {
    // Monday 2026-12-07 → Saturday 2026-12-12
    const o = getNextOccurrence(market, utc("2026-12-07T01:00:00Z"))!;
    assert.equal(formatAuditTimestamp(o.startsAt), "2026-12-12 17:00:00 Asia/Dili");
    assert.equal(formatAuditTimestamp(o.endsAt!), "2026-12-12 22:00:00 Asia/Dili");
    assert.equal(o.isLive, false);
  });

  it("is live during the market", () => {
    // Saturday 2026-12-12 19:00 Dili = 10:00 UTC
    const o = getNextOccurrence(market, utc("2026-12-12T10:00:00Z"))!;
    assert.equal(o.isLive, true);
  });

  it("rolls to next week once the market has ended", () => {
    // Saturday 2026-12-12 22:30 Dili = 13:30 UTC
    const o = getNextOccurrence(market, utc("2026-12-12T13:30:00Z"))!;
    assert.equal(formatAuditTimestamp(o.startsAt), "2026-12-19 17:00:00 Asia/Dili");
  });

  it("handles the open-ended Friday livestream", () => {
    // Friday 2026-12-11 12:00 Dili → today 17:00
    const o = getNextOccurrence(livestream, utc("2026-12-11T03:00:00Z"))!;
    assert.equal(formatAuditTimestamp(o.startsAt), "2026-12-11 17:00:00 Asia/Dili");
    assert.equal(o.endsAt, null);
    assert.equal(o.isLive, false);
  });

  it("returns null for an empty rule", () => {
    assert.equal(getNextOccurrence({ days: [], start: "17:00" }), null);
  });

  it("describes rules in words", () => {
    assert.equal(describeRecurrence(market), "Every Saturday 17:00-22:00");
    assert.equal(describeRecurrence(livestream), "Every Friday 17:00");
    assert.equal(describeRecurrence({ days: [6, 5], start: "10:00", end: "12:00" }), "Every Friday and Saturday 10:00-12:00");
    assert.equal(describeRecurrence({ days: [1, 3, 5], start: "09:00" }), "Every Monday, Wednesday and Friday 09:00");
    assert.equal(describeRecurrence({ days: [0, 1, 2, 3, 4, 5, 6], start: "08:00" }), "Every day 08:00");
  });
});

describe("promo windows", () => {
  const now = utc("2026-12-08T08:00:00Z");

  it("expires exactly at the expiry instant", () => {
    assert.equal(isExpired(utc("2026-12-08T08:00:00Z"), now), true);
    assert.equal(isExpired(utc("2026-12-08T08:00:01Z"), now), false);
    assert.equal(isExpired(null, now), false);
  });

  it("respects start and expiry", () => {
    assert.equal(isWithinWindow({ startsAt: utc("2026-12-09T00:00:00Z") }, now), false);
    assert.equal(
      isWithinWindow({ startsAt: utc("2026-12-01T00:00:00Z"), expiresAt: utc("2026-12-31T00:00:00Z") }, now),
      true,
    );
    assert.equal(isWithinWindow({ expiresAt: utc("2025-01-01T00:00:00Z") }, now), false);
  });

  it("counts Dili calendar days", () => {
    // 2026-12-08 17:00 Dili → expiry 2026-12-10 09:00 Dili = 2 days
    assert.equal(diliDaysUntil(utc("2026-12-10T00:00:00Z"), now), 2);
    assert.equal(diliDaysUntil(utc("2026-12-08T12:00:00Z"), now), 0);
  });
});
