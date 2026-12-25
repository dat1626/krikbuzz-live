import test from "node:test";
import assert from "node:assert/strict";
import { provider, detail, replay, classics } from "./international.js";
test("single upstream call for parallel views, filter and remove secrets", async () => {
  let hits = 0;
  const get = provider("private", async (url) => {
    hits++;
    assert.equal(url.searchParams.get("apikey"), "private");
    return Response.json({
      status: "success",
      apikey: "private",
      data: [
        {
          id: "abc",
          teams: ["India", "Australia"],
          matchStarted: true,
          score: [{ inning: "India", r: 50, w: 1, o: 6.2 }],
        },
        { id: "extra", teams: ["Club", "India"] },
      ],
    });
  });
  const results = await Promise.all(
    Array.from({ length: 50 }, () => get("currentMatches")),
  );
  assert.equal(hits, 1);
  assert(!JSON.stringify(results).includes("private"));
  assert.equal(results[0].rows.length, 1);
  assert.equal(results[0].rows[0].score, "India 50/1 (6.2)");
});
test("no key, rejected key, squads and scorecards", async () => {
  assert((await provider("")("currentMatches")).missing);
  const denied = await provider("private", async () =>
    Response.json({ status: "failure", reason: "private" }),
  )("matches");
  assert(denied.error);
  assert(!JSON.stringify(denied).includes("private"));
  assert.equal(
    detail("match_squad", [
      { teamName: "India", players: [{ name: "Test", role: "Bowler" }] },
    ])[0].players[0][1],
    "Bowler",
  );
  assert.equal(
    detail("match_scorecard", {
      scorecard: [{ batting: [{ batsman: { name: "A" }, r: 6 }] }],
    })[0].bat[0][1],
    6,
  );
});
test("replay reproduces archived scores", () => {
  for (const g of classics)
    for (let i = 1; i < g.events.length; i++) {
      const s = replay(g, i - 1).score;
      assert.deepEqual([s.runs, s.wickets, s.legal], g.events[i].slice(0, 3));
    }
});
test("CricketData fixtures keep the status when scores are incomplete", async () => {
  const fetchFixture = provider(" sample ", async (url) => {
    assert.equal(url.pathname, "/v1/matches");
    assert.equal(url.searchParams.get("offset"), "25");
    assert.equal(url.searchParams.get("apikey"), "sample");
    return Response.json({
      status: "success",
      data: [
        null,
        {
          id: "game",
          teams: ["India", "England"],
          matchType: "odi",
          status: "Scheduled",
          score: [null, { inning: "India", r: 0 }],
        },
      ],
    });
  });
  const result = await fetchFixture("matches", "", 25);
  assert.equal(result.rows[0].score, "");
  assert.equal(result.rows[0].phase, "Upcoming");
  assert.equal(result.rows[0].format, "ODI");
  assert.equal((await provider("  ")("currentMatches")).missing, true);
});
test("CricketData reports quota and key errors without exposing credentials", async () => {
  for (const [status, reason, expected] of [
    [200, "Invalid API key: private", /rejected/],
    [429, "private", /quota/],
    [403, "private", /denied/],
  ]) {
    const get = provider("private", async () =>
      Response.json({ status: "failure", reason }, { status }),
    );
    const data = await get("currentMatches");
    assert.match(data.error, expected);
    assert(!JSON.stringify(data).includes("private"));
  }
});
