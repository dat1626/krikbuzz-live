import test from "node:test";
import assert from "node:assert/strict";
import { compare, change } from "./form.js";
import rows from "./history.json" with { type: "json" };
test("archive separates formats, teams and competitions", () => {
  const a = compare(rows, "India", "Australia", "female", "ODI");
  assert.ok(a.meetings.length > 10);
  assert.ok(
    a.meetings.every(
      (r) =>
        r[1] === "ODI" &&
        r[2] === "female" &&
        r.slice(3, 5).sort().join() === "Australia,India",
    ),
  );
  assert.equal(a.teams[0].wins + a.teams[1].wins + a.other, a.meetings.length);
  assert.equal(a.teams[0].recent.length, 5);
  assert.ok(rows.every((r, i) => !i || rows[i - 1][0] >= r[0]));
  assert.deepEqual(
    compare(rows, "India", "Australia", "male", "Test").meetings,
    compare(rows, "Australia", "India", "male", "Test").meetings,
  );
});
test("only positive changes for comparable scores", () => {
  const ball = (score) => ({ teams: [{ name: "India", score }] });
  assert.deepEqual(change(ball("42/2"), ball("35/1")), [
    "India · +7 runs · 1 wicket",
  ]);
  for (const x of ["10/2", "53/1 & 20/1", "39/0", ""])
    assert.deepEqual(change(ball(x), ball("35/1")), []);
});
