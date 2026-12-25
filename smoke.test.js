import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { once } from "node:events";
import WebSocket from "ws";
test("Authentication, demo and international replay API", async () => {
  const cwd = mkdtempSync(tmpdir() + "/match-");
  const server = spawn(process.execPath, [process.cwd() + "/server.js"], {
    cwd,
    env: { PORT: "18745" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  try {
    await once(server.stdout, "data");
    const get = (path, body, token) =>
      fetch("http://localhost:18745/api/" + path, {
        method: body ? "POST" : "GET",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer " + token,
        },
        body: JSON.stringify(body),
      });
    assert.deepEqual(await (await get("health")).json(), { status: "ok" });
    assert.equal((await (await get("matches")).json()).matches[0].id, "demo");
    const form = {
      email: "a@b.co",
      name: "Fan",
      password: "testpass123",
      role: "admin",
    };
    const u = await (await get("auth/signup", form)).json();
    assert.equal(u.user.role, "fan");
    assert.equal((await get("auth/signup", form)).status, 409);
    const login = await (await get("auth/login", form)).json();
    assert.equal(
      (await get("matches/demo/simulate", {}, login.token)).status,
      403,
    );
    assert.equal((await get("matches/demo/simulate", {})).status, 401);
    const pick = { innings: 1, over: 2, bucket: "6-10" };
    const path = "matches/demo/predictions";
    assert.equal((await get(path, pick, login.token)).status, 200);
    assert.equal((await get(path, pick, login.token)).status, 409);
    assert.equal(
      (await get("matches/demo/chat", { text: "hello" }, login.token)).status,
      503,
    );
    const list = await (await get("international")).json();
    assert.equal(list.classics.length, 24);
    const path2 = "matches/classic-0/predictions";
    const pick2 = { innings: 2, over: 1, bucket: "0-5" };
    assert.equal((await get(path2, pick2, login.token)).status, 200);
    assert.equal((await get(path2, pick2, login.token)).status, 409);
    assert.equal(
      (await get("matches/classic-1/predictions", pick2, login.token)).status,
      200,
    );
    async function receive(since) {
      const ws = new WebSocket(
        "ws://127.0.0.1:18745/ws?matchId=classic-0&since=" + since,
      );
      try {
        return await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(Error("Timeout")), 8000);
          ws.on("message", (raw) => {
            const e = JSON.parse(raw);
            if (e.type === "ball") {
              clearTimeout(timer);
              resolve(e);
            }
          });
          ws.on("error", reject);
        });
      } finally {
        ws.close();
      }
    }
    const first = await receive(0);
    assert.equal(first.matchId, "classic-0");
    assert.equal(first.seq, 1);
    assert.equal((await receive(0)).seq, 1);
    assert.equal((await receive(1)).seq, 2);
    const history = await (await get("matches/classic-0/balls?since=1")).json();
    assert.equal(history.balls[0].seq, 2);
    assert.equal((await get(path2, pick2, login.token)).status, 409);
  } finally {
    server.kill();
    await once(server, "exit");
    rmSync(cwd, { recursive: true, force: true });
  }
});
