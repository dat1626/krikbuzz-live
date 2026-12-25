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
