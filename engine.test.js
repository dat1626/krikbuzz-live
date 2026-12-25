import test from "node:test";
import assert from "node:assert/strict";
import { play } from "./engine.js";
test("extras, free hit and over", () => {
  let s;
  for (const m of ["wd", "nb", "W", "1", "2", "4", "6", "0"])
    s = play(s, 1, m).score;
  assert.deepEqual([s.legal, s.wickets, s.overs[0], s.runs], [6, 0, 15, 15]);
});
test("innings and cycle reset", () => {
  let s;
  for (let i = 0; i < 10; i++) s = play(s, i, "W").score;
  assert(s.end);
  s = play(s, 11, "1").score;
  assert.equal(s.target, 1);
  assert(s.end);
  assert.equal(play(s, 12, "0").score.cycle, 2);
});
