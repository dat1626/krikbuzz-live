# Krikbuzz Live

A mobile-first cricket match centre. The Live page combines public team totals and optional CricketData scorecards. Demo is a separate simulated T20 match. The local release contains both editable source and a built client.

## Review the project

[Open the public guest demo](https://krikbuzz-live-preview-1626.biggerpuffin64.chatgpt.site) · [Open the simulated match](https://krikbuzz-live-preview-1626.biggerpuffin64.chatgpt.site/#demo)

The hosted guest demo uses browser-local simulated deliveries, predictions and chat. Run the full Node application below to test server-side authentication, WebSockets, persistent storage and the API contracts.

## Run from GitHub

Use Node.js 24. In the repository root on Windows, run these commands in order.

```powershell
npm.cmd ci
npm.cmd run build
node .\start.mjs
```

For macOS or Linux, run `npm ci`, `npm run build`, then `node start.mjs`. Open the printed address. The Windows release instructions below only apply to the separately packaged build.

## Start the Windows release

1. Use Windows Extract All to unpack the complete ZIP to a short local path, e.g. C:\Krikbuzz. Do not run from the ZIP or merge with an old project. Keep dist and node_modules beside server.js.
2. Install Node.js 24 LTS if Node is missing. No npm install is needed for the release.
3. Double-click START.cmd. Alternatively, open a terminal beside server.js and run `node .\start.mjs`. The browser opens after the server returns a successful health check. If needed, copy the printed OPEN address into Chrome.
4. Keep the terminal open. To stop, press Ctrl+C once and wait for Database closed.

If local storage is unavailable or port 5002 is already busy, the launcher starts a temporary session on an available port. DEMO.cmd or `node .\start.mjs --demo` explicitly starts a temporary session without CricketData or OpenRouter keys. Accounts, picks and chat in temporary sessions disappear on exit. Normal startup uses %LOCALAPPDATA%\KrikbuzzLive\submission-v1\db on Windows. It does not open or repair old data folders. Use a fresh login after restarting if a persistent JWT_SECRET is not set.

## Walkthrough

- Demo shows simulated deliveries every 2.8 seconds, legal overs, brief commentary and sequence recovery. Create a test account and predict the next over. Check the leaderboard after it finishes.
- Matches opens stored T20I results and innings details. Explore team comparisons on Live.
- Live → Weather, players & venues searches local international records. Search V Kohli or Wankhede. City weather needs internet.
- Tutor explains cricket rules. Analysis includes matchups and what-if scenarios.
- Live feeds need network access and can be delayed or incomplete. Public totals and snapshots are not a live delivery stream. Scorecard and squad coverage varies. History is a partial archive.

## Optional configuration

Copy .env.example to .env beside server.js for local use only. Never submit keys or database folders. CRICKET_API_KEY enables CricketData. OPENROUTER_API_KEY and OPENROUTER_MODEL enable model features. Without both, chat moderation fails closed, with local commentary and supported statistical answers. Model calls transmit relevant inputs to the provider. No personal credentials are bundled.

The estimated UTC daily credit limit is 90. Directory and fixtures count as one, scorecards and squads as ten. Limits are 35 directory pages, 5 fixture pages, 4 scorecards and 1 squad per day. They exclude usage elsewhere and temporary sessions reset. Check your provider dashboard for actual usage. CricketData lists cache for 20 minutes by default, player figures for 10 minutes and squads for an hour.

## Development and evaluation

For a source-only checkout use Node 24, npm ci, npm run build, npm test and npm start. The Windows release only bundles runtime modules. To rebuild or run all tests use npm.cmd ci in a separate development copy first. Standard npm start uses PORT or 5000, ./data for PGlite or DATABASE_URL for PostgreSQL. The Windows launcher deliberately binds to loopback and uses separate storage. For a hosted deployment use npm start with a persistent database and JWT_SECRET. Do not publish secrets or a development database.

GET /api/health returns server status. GET /api/matches/demo/balls?since=0 lists stored deliveries. WebSocket /ws?matchId=demo&since=N replays missing sequences before live delivery. GET /api/desk and /api/desk/usage provide match discovery and local usage estimates. To run the 50-client test against the Windows launcher in PowerShell set $env:BASE="http://127.0.0.1:5002" (adjust port) then run node load.js. Local timing does not imply public-network performance.

## Attribution

Historical data and identifiers are derived from Cricsheet and its Register under ODC-By. See CRICSHEET-LICENSE.txt, https://cricsheet.org/downloads/ and https://cricsheet.org/register/. The selected India v Sri Lanka scorecard uses BCCI figures with source in results.json. Public totals via ESPNcricinfo RSS. Weather from Open-Meteo (CC BY 4.0), GeoNames city search, for non-commercial use. Optional CricketData access is subject to provider terms. Dependency licenses remain in node_modules. Refresh historical player data using Python 3 with python refresh.py sources --download followed by a rebuild.
