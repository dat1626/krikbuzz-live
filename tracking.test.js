import { test } from "node:test";
import assert from "node:assert/strict";
import { record, matchCoverage } from "./tracking.js";
import { snapshotStore } from "./snapshots.js";
import { PGlite } from "@electric-sql/pglite";
const teams = [
  { name: "Australia", score: "81/3", batting: true },
  { name: "New Zealand", score: "" },
];
const m = { id: "1", phase: "Live", teams };
test("No duplicate or out-of-order snapshots", () => {
  const h = record([], { teams, at: 5 });
  assert.equal(record(h, { teams, at: 6 }), h);
  assert.equal(record(h, { teams: teams.slice().reverse(), at: 2 }), h);
  assert.deepEqual(record([], { teams: [{ score: "" }], at: 6 }), []);
});
test("Match both teams and refuse ambiguous scorecards", () => {
  const row = { phase: "Live", teams: ["New Zealand", "AUSTRALIA"] };
  assert.equal(matchCoverage(m, [row]), row);
  assert.equal(matchCoverage(m, [row, row]), null);
  assert.equal(matchCoverage(m, [{ ...row, phase: "Result" }]), null);
});
test("SQL keeps only changes and ignores stale data", async () => {
  const db = new PGlite();
  try {
    const save = await snapshotStore(db);
    await Promise.all([1, 1, 2].map((at) => save({ at, rows: [m] })));
    const newer = { ...m, teams: [{ ...teams[0], score: "84/3" }, teams[1]] };
    await save({ at: 3, rows: [newer] });
    await save({ at: 4, rows: [m], stale: true });
    const rows = (await db.query("select changes from live_history")).rows;
    assert.deepEqual(
      rows[0].changes.map((x) => x.at),
      [3, 1],
    );
  } finally {
    await db.close();
  }
});
