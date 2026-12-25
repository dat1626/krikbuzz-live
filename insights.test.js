import { test } from "node:test";
import assert from "node:assert/strict";
import { simulate, probability } from "./insights.js";
import { normalize } from "./extras.js";
import data from "./archive.json" with { type: "json" };
test("chase outcomes and monotonicity", () => {
  const p = (r) => probability(data.weights, r, 3, 100, 150);
  assert(p(120) < p(140));
  assert.equal(p(150), 100);
  assert.equal(probability(data.weights, 149, 10, 119, 150), 0);
  assert.deepEqual(simulate(149, 3, 120, 150), { wins: 0, ties: 500 });
  assert.deepEqual(simulate(150, 3, 120, 150), { wins: 500, ties: 0 });
});
test("archive pairs and matches", () => {
  assert(data.pairs.every((p) => p[3] >= 12));
  assert.equal(data.games.length, 24);
});
test("current scores filter and key stripping", () =>
  assert.deepEqual(
    normalize([
      {
        teams: ["India Women", "Australia Women"],
        apikey: "secret",
        status: "Playing",
      },
      { teams: ["India", "Club"] },
    ]),
    [{ name: "India Women vs Australia Women", score: "", status: "Playing" }],
  ));
