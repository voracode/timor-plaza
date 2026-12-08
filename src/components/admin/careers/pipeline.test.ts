import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  deadlineInfo,
  effectiveStatus,
  filenameFromDisposition,
  groupByStatus,
  isNotifiable,
  isRichTextEmpty,
  matchesDepartment,
  parseMoneyInput,
  type ApplicationStatus,
} from "./pipeline";

describe("pipeline helpers", () => {
  it("knows which statuses e-mail the applicant", () => {
    assert.equal(isNotifiable("INTERVIEW"), true);
    assert.equal(isNotifiable("OFFERED"), true);
    assert.equal(isNotifiable("REJECTED"), true);
    assert.equal(isNotifiable("SCREENING"), false);
    assert.equal(isNotifiable("HIRED"), false);
  });

  it("groups by status and keeps empty columns", () => {
    const items = [
      { id: "a", s: "NEW" as ApplicationStatus },
      { id: "b", s: "INTERVIEW" as ApplicationStatus },
      { id: "c", s: "NEW" as ApplicationStatus },
    ];
    const g = groupByStatus(items, (i) => i.s);
    assert.deepEqual(g.NEW.map((i) => i.id), ["a", "c"]);
    assert.equal(g.HIRED.length, 0);
  });

  it("applies an optimistic override only while the server status is unchanged", () => {
    const overrides = { a: { from: "NEW" as const, to: "SCREENING" as const } };
    assert.equal(effectiveStatus({ id: "a", status: "NEW" }, overrides), "SCREENING");
    // server caught up (or someone else moved it): the stale override is ignored
    assert.equal(effectiveStatus({ id: "a", status: "SCREENING" }, overrides), "SCREENING");
    assert.equal(effectiveStatus({ id: "a", status: "REJECTED" }, overrides), "REJECTED");
    assert.equal(effectiveStatus({ id: "b", status: "NEW" }, overrides), "NEW");
  });

  it("filters by department name", () => {
    assert.equal(matchesDepartment({ departmentName: "Finance" }, null), true);
    assert.equal(matchesDepartment({ departmentName: "Finance" }, "Finance"), true);
    assert.equal(matchesDepartment({ departmentName: null }, "Finance"), false);
  });

  it("classifies deadlines in Dili time", () => {
    const now = new Date("2026-12-08T03:00:00Z"); // 12:00 in Dili
    assert.deepEqual(deadlineInfo(null, now), { kind: "none" });
    assert.deepEqual(deadlineInfo(new Date("2026-12-08T02:59:00Z"), now), { kind: "expired" });
    assert.deepEqual(deadlineInfo(new Date("2026-12-08T10:00:00Z"), now), { kind: "open", daysLeft: 0 });
    assert.deepEqual(deadlineInfo(new Date("2026-12-10T10:00:00Z"), now), { kind: "open", daysLeft: 2 });
  });

  it("detects empty rich text", () => {
    assert.equal(isRichTextEmpty(""), true);
    assert.equal(isRichTextEmpty("<p><br></p>"), true);
    assert.equal(isRichTextEmpty("<p>&nbsp;</p>"), true);
    assert.equal(isRichTextEmpty("<p>Hi</p>"), false);
  });

  it("parses salary inputs", () => {
    assert.equal(parseMoneyInput(""), null);
    assert.equal(parseMoneyInput(" 450 "), 450);
    assert.equal(parseMoneyInput("450.5"), 450.5);
    assert.ok(Number.isNaN(parseMoneyInput("4,50")));
    assert.ok(Number.isNaN(parseMoneyInput("-3")));
    assert.ok(Number.isNaN(parseMoneyInput("1.234")));
  });

  it("reads the download filename", () => {
    assert.equal(filenameFromDisposition(`attachment; filename="cv.pdf"; filename*=UTF-8''Jo%C3%A3o%20CV.pdf`), "João CV.pdf");
    assert.equal(filenameFromDisposition(`attachment; filename="cv.pdf"`), "cv.pdf");
    assert.equal(filenameFromDisposition(null), null);
  });
});
