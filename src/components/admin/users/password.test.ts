import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateStrongPassword, passwordProblem } from "./password";

describe("generateStrongPassword", () => {
  it("always satisfies the server's password rules", () => {
    for (let i = 0; i < 200; i++) {
      const pw = generateStrongPassword();
      assert.equal(pw.length, 20);
      assert.equal(passwordProblem(pw), null, pw);
      assert.match(pw, /[-_.!#]/);
    }
  });

  it("does not repeat", () => {
    const seen = new Set(Array.from({ length: 50 }, () => generateStrongPassword()));
    assert.equal(seen.size, 50);
  });
});

describe("passwordProblem", () => {
  it("explains what is missing", () => {
    assert.match(passwordProblem("Short1")!, /at least 12/);
    assert.match(passwordProblem("alllowercase1234")!, /upper- and lower-case/);
    assert.match(passwordProblem("NoDigitsHereAtAll")!, /digit/);
    assert.equal(passwordProblem("Correct-Horse-9-Battery"), null);
  });
});
