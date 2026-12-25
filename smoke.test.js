import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { once } from "node:events";
test("Day 1 API", async () => {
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
  } finally {
    server.kill();
    await once(server, "exit");
    rmSync(cwd, { recursive: true, force: true });
  }
});
