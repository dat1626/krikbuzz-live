import WebSocket from "ws";
import assert from "node:assert/strict";
const url = process.env.BASE || "http://localhost:5000";
const start = (await (await fetch(url + "/api/matches")).json()).matches[0]
  .last_seq;
let max = 0;
const timer = setTimeout(() => process.exit(2), 20000);
function observe(n, replay = false) {
  return new Promise((resolve) => {
    const ws = new WebSocket(
      url.replace("http", "ws") + "/ws?matchId=demo&since=" + n,
    );
    ws.on("message", (raw) => {
      const b = JSON.parse(raw);
      if (b.type !== "ball") return;
      assert.equal(b.seq, ++n);
      if (!replay) max = Math.max(max, Date.now() - b.ts);
      if (n === start + 3) {
        ws.close();
        resolve();
      }
    });
  });
}
await Promise.all(Array.from({ length: 50 }, () => observe(start)));
await observe(start, true);
console.log("50 clients x 3 balls, ordered replay passed. Max ms", max);
clearTimeout(timer);
assert(max < 1000);
