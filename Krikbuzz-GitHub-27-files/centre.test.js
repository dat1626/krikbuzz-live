import test from "node:test";
import assert from "node:assert/strict";
import { rate, combine, question, figures } from "./cricket.js";
import { listings } from "./international.js";
import { meter } from "./meter.js";
import { PGlite } from "@electric-sql/pglite";
const cards = [
  {
    name: "Australia Inning 1",
    bat: [
      ["Travis Head", 48, 68, 5, 0, 70.59],
      ["Steven Smith", 14, 61, 1, 0, 22.95],
    ],
    bowl: [
      ["Matt Henry", 8, 1, 20, 1],
      ["Kyle Jamieson", 11, 2, 37, 2],
    ],
  },
];
test("Supplied figures and base-six bowling overs", () => {
  assert.equal(rate(64, 15.5), "4.04");
  assert.equal(rate(37, 11), "3.36");
  assert.equal(rate(0, 0), "—");
  assert.equal(figures(cards[0]).boundaries, 24);
  assert.match(question("top scorer", {}, cards), /Travis Head 48/);
  assert.match(question("most wickets", {}, cards), /Jamieson 2/);
  assert.match(question("predict tomorrow", {}, cards), /verify/);
});
test("Paused games are not labelled in play, malformed team labels are cleaned", () => {
  const m = {
    id: "s",
    teams: ["South Africa", "England"],
    matchStarted: true,
    status: "Day 1: Stumps - England trail by 239 runs",
    score: [
      { inning: "south africa Inning 1", r: 247, w: 10, o: 75.4 },
      { inning: "South Africa,England Inning 1", r: 8, w: 0, o: 4 },
    ],
  };
  const games = combine(
    [{ id: "1", phase: "Live", teams: m.teams.map((name) => ({ name })) }],
    listings([m]),
  );
  assert.equal(games.length, 1);
  assert.equal(games[0].phase, "Stumps");
  assert.equal(games[0].teams[1].score, "8/0 (4)");
  assert.equal(
    listings([{ ...m, status: "India Women opt to bowl", score: [] }])[0].phase,
    "Toss",
  );
});
test("Persistent usage guard respects squad budget", async () => {
  const db = new PGlite();
  try {
    const q = async (sql, ...args) => (await db.query(sql, args)).rows;
    const u = await meter(q);
    const ids = await Promise.all(
      Array.from({ length: 7 }, () => u.reserve("match_squad")),
    );
    assert.equal(ids.filter(Boolean).length, 1);
    await u.finish(ids[0], true);
    await u.finish(await u.reserve("currentMatches"), false);
    const info = await (await meter(q)).read();
    assert.equal(info.hits, 11);
    assert.equal(info.errors, 1);
  } finally {
    await db.close();
  }
});
