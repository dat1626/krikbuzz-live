import test from "node:test";
import assert from "node:assert/strict";
import games from "./results.json" with { type: "json" };
import { topicFor, lessons } from "./insights.js";
test("Completed scorecard totals and partnerships", () => {
  assert.equal(games.length, 25);
  for (const g of games) {
    assert.equal(g.cards.length, 2);
    for (const c of g.cards) {
      assert.equal(
        c.r,
        c.bat.reduce((a, p) => a + p[1], 0) +
          Object.values(c.ex).reduce((a, b) => a + b, 0),
      );
      assert.equal(c.w, c.falls.length);
      assert.equal(
        c.r,
        c.stands.reduce((a, p) => a + p[2], 0),
      );
      assert.equal(
        c.b,
        c.stands.reduce((a, p) => a + p[3], 0),
      );
      if (c.byOver.length) assert.equal(c.r, c.byOver.at(-1)[2]);
    }
  }
});
test("Tutor resolves popular review and rain questions", () => {
  for (const [q, k] of [
    ["What is DRS?", "drs"],
    ["rain delay system", "rain delay"],
    ["explain DLS", "dls"],
    ["umpire's call", "umpire’s call"],
    ["net run rate", "net run rate"],
    ["What is the review system?", "drs"],
  ]) {
    assert.equal(topicFor(q), k);
    assert(lessons[k]);
  }
});
