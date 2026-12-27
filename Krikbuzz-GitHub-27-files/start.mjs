import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "node:net";
import { homedir } from "node:os";
import { spawn } from "node:child_process";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const env = process.env;
if (existsSync(".env")) process.loadEnvFile(".env");
if (!existsSync("dist/index.html"))
  throw Error("Missing dist/index.html. Extract the entire release ZIP first.");
const host = "127.0.0.1";
async function free(port) {
  return new Promise((resolve) => {
    const socket = createServer();
    socket.on("error", () => resolve(false));
    socket.listen(port, host, () => socket.close(() => resolve(true)));
  });
}
let port = 5002;
while (port < 5030 && !(await free(port))) port++;
if (port === 5030) throw Error("No local port available from 5002 to 5029.");
env.PORT = String(port);
env.KB_BIND = host;
delete env.DATABASE_URL;
const home = join(
  env.LOCALAPPDATA || homedir(),
  "KrikbuzzLive",
  "submission-v1",
);
let memory = process.argv.includes("--demo") || port !== 5002;
if (!memory) {
  try {
    mkdirSync(home, { recursive: true });
    env.KB_STORAGE = join(home, "db");
  } catch {
    memory = true;
  }
}
if (memory) env.KB_STORAGE = "memory://";
if (process.argv.includes("--demo")) {
  delete env.CRICKET_API_KEY;
  delete env.OPENROUTER_API_KEY;
}
console.log("Starting Krikbuzz Live. Please wait...");
try {
  const { temporary } = await import("./server.js");
  const base = "http://" + host + ":" + port;
  const url = base + (process.argv.includes("--demo") ? "/#demo" : "");
  const response = await fetch(base + "/api/health", {
    signal: AbortSignal.timeout(8000),
  });
  if ((await response.json()).status !== "ok")
    throw Error("Health check failed");
  console.log(
    temporary
      ? "TEMPORARY SESSION: new accounts and changes disappear when you stop."
      : "Database: " + env.KB_STORAGE,
  );
  console.log(
    "OPEN " + url + "\nKeep this window open. Press Ctrl+C once to stop.",
  );
  if (process.platform === "win32" && !process.argv.includes("--no-browser")) {
    const browser = spawn(
      "rundll32.exe",
      ["url.dll,FileProtocolHandler", url],
      { detached: true, stdio: "ignore" },
    );
    browser.on("error", () => console.log("Open the printed URL in Chrome."));
    browser.unref();
  }
} catch (e) {
  console.error("Startup failed:", e.message);
  process.exit(1);
}
