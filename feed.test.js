import { test } from "node:test";
import assert from "node:assert/strict";
import { parseScores, scoreFeed } from "./feed.js";
const sample = (date = new Date()) =>
  "<rss><channel><pubDate>" +
  date.toUTCString() +
  "</pubDate>" +
  [
    "Australia 81/3 * v New Zealand",
    "Sydney Sixers v Brisbane Heat",
    "India Women 145/5 v England Women 123/3 *",
    "West Indies 288 & 79/1 v Pakistan 251",
  ]
    .map(
      (title, i) =>
        "<item><title>" +
        title +
        "</title><guid>http://www.cricinfo.com/ci/engine/match/" +
        (i + 1) +
        ".html</guid></item>",
    )
    .join("") +
  "</channel></rss>";
test("Live, scheduled, posted, domestic and multi-innings scores stay distinct", () => {
  const { rows } = parseScores(sample());
  assert.deepEqual(
    rows.map((m) => m.phase),
    ["Live", "Scheduled", "Live", "Score posted"],
  );
  assert.equal(rows[1].international, false);
  assert.equal(rows[2].teams[1].batting, true);
  assert.equal(rows[3].teams[0].score, "288 & 79/1");
  assert.throws(() => parseScores("<html>offline</html>"));
});
test("Share a feed request across 50 viewers and never call old scores live", async () => {
  let hits = 0;
  const load = scoreFeed(async () => {
    hits++;
    return new Response(sample(new Date(0)));
  });
  const all = await Promise.all(Array.from({ length: 50 }, () => load()));
  assert.equal(hits, 1);
  assert(all.every((d) => d.stale && d.rows.every((m) => m.phase !== "Live")));
});
test("Feed outages have an explicit error", async () => {
  const d = await scoreFeed(
    async () => new Response("down", { status: 503 }),
  )();
  assert(d.error);
  assert.deepEqual(d.rows, []);
});
