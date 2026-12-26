# Krikbuzz Live
Node 24. Run npm ci, npm test, npm run build, npm start. Open http://localhost:5000.
Uses embedded PostgreSQL (PGlite in data/) unless DATABASE_URL is exported. Export a persistent random JWT_SECRET before deploying. Otherwise tokens expire on restart. Never commit credentials.

## Original six-day plan (superseded by checkpoint below)
1. Started. React signup/login and Express health, matches, bearer auth, fan/admin guard. Finish admin seed, migrations, hosted PostgreSQL and deployment. Admin simulation currently returns 501.
2. Always-live demo T20 simulator every 3 seconds or faster. Store every delivery with increasing seq across cycles. Count legal balls only for overs and rate. Store player stats and scoreboard snapshots. Implement admin POST simulate and GET /api/matches/:id/balls?since=N returning {balls:[...]} strictly after N.
3. Native /ws?matchId=demo&since=N sends JSON type ball and integer seq. Buffer live during ordered replay, deduplicate, recover gaps. Mobile scoreboard and feed with accessibility/loading/error states.
4. Under /api/matches/:id implement POST predictions {innings,over,bucket} for 0-5,6-10,11+. One per fan per over, lock transactionally on first delivery. Award 10 exact, 3 adjacent, else 0 once. Live GET leaderboard. POST chat {text}, persistent live chat, 5 per rolling 10s, AI abuse 422.
5. OpenRouter async one commentary per ball using only event data. POST ask {question} returns {answer} using verified database facts, refuse unsupported questions. Evidence and innings highlights if time.
6. Public 50-client test every ball within 1s, reconnect and API tests, docs and demo. Explain fan-out at 100k and Redis scaling. Optional voice ask, offline scorecard, match timeline.
Update this checkpoint after each tested milestone. Never claim unmeasured performance.

## Latest checkpoint
Local single-process implementation through Day 5, partial Day 6. Run node load.js in a second terminal after startup. BASE can specify another server (synchronize clocks). Test checks 50 sockets over 3 balls and one replay. Local result 10 ms maximum. Run npm test for engine and API checks.
Set environment variables before npm start. ADMIN_EMAIL and ADMIN_PASSWORD seed a new admin only. OPENROUTER_API_KEY and OPENROUTER_MODEL enable remote inference. Without both, local commentary and limited Q&A remain, chat returns 503. Do not commit secrets.
Next: verify model behavior and moderation with real credentials, strengthen commentary validation, browser-test mobile UI and reconnect, test hosted Postgres and deploy. Only run one simulator. Live feed supports demo only. Predictions cover the next over within an innings. Incomplete overs remain unscored. No Redis or offline cache yet.

## International tools
Use Node 24. Run npm ci, npm run build, then npm start. Optional secrets belong in an untracked .env in this folder. Run node --env-file=.env server.js to load it.
- CRICKET_API_KEY from https://cricketdata.org/ enables /api/international. Current matches and fixtures, selected national teams, 20 minute default current cache. Data may lag. Check provider quotas before deployment. No live ball ingestion. Never expose the key to Vite.
- OPENROUTER_API_KEY and OPENROUTER_MODEL enable AI explanations in Tutor and existing AI services including ongoing per-ball requests. Costs may apply. Without them the local guide works.
- Duels aggregates by archived player display names (possible name collisions), minimum 12 balls, across selected international teams and both genders. What If uses a one-delivery legal replacement and 500 simplified continuations, without extras, individual effects or free-hit logic. Forecast uses logistic regression on eligible full-length T20I chases with decisive results. Per-delivery Brier score 0.1151 vs training prevalence baseline 0.2487 on 371 later matches starting 2024-12-07. The model is illustrative, especially on synthetic demo matches.
- Historical data adapted from Cricsheet https://cricsheet.org/downloads/t20s_json.zip under ODC-By (see CRICSHEET-LICENSE.txt). To rebuild archive.json install numpy and scikit-learn in a Python environment, run python train.py t20s_json.zip and rebuild. Updated archives change metrics. Includes 24 selected example chases.

## v4 — International rooms
Use Node 24. Run npm ci, npm run build and npm start from the extracted project. Open http://localhost:5000. On Windows PowerShell, if .env does not exist run Copy-Item .env.example .env, then edit .env locally and restart npm start. No frontend rebuild needed for key changes. Keep .env out of Git.
- Current and Fixtures use CricketData currentMatches and matches. Four pages each, filtered after pagination. Only opening supported match details requests match_scorecard or match_squad. The provider may restrict these. Check /api/international for missing, error, rows and at. The browser never needs the provider key.
- Defaults are an in-memory 90-request daily guard per server process (resets on restart or UTC day rollover), 20 min current listings, 1 h fixtures/squads and 10 min scorecards. Adjust CRICKET_REFRESH_SECONDS and CRICKET_DAILY_BUDGET within your plan. Results may be delayed. Updates are snapshots, never inferred balls. Fetch the directory first to register provider IDs. Use one backend instance.
- Classics work without a key. Each shared historical chase starts when watched, pauses without viewers and persists its progress. Completed replays retain the last result. A signed-in user can predict the next over once. No points for unfinished overs. OpenRouter credentials are required for chat moderation. Ask on the main navigation remains scoped to demo.
- /ws?matchId=classic-0&since=0 replays sequenced balls. Provider rooms use intl-<provider ID> and type snapshot. Each has its own chat. REST /api/matches/:id/balls?since=0 returns separate balls and snapshots for international rooms.
- npm test exercises offline fixtures and local replay. The real account's response and subscription coverage must be verified after key setup.

## Dashboard update
The responsive match centre includes international replay cards, an over chart, match questions and mobile navigation. The stadium and fictional player artwork are generated illustrations. Flag images come from FlagCDN. Use the International tab for CricketData when configured.

## Live match centre
The home screen reads /api/live and opens matches at #live/<id> without navigating away. ESPNcricinfo RSS supplies team totals. It has a two-minute cache and is not ball-by-ball data. Scores older than ten minutes lose the Live label. An asterisk indicates the batting side. Source coverage may vary and a missing score is not a zero. Check data rights before any public redistribution.

The full Node app records up to 60 observed changes per match in live_history (embedded PGlite by default). GET /api/live/:id/history returns those changes. Changes are recorded while clients request the feed. This is not a complete archive. The private demonstration stores a browser-local history and pins. The full app can display optional scorecards and squads when a configured CricketData account supplies one matching live game for the same two teams. Set CRICKET_API_KEY server-side only. No additional database service is required.
