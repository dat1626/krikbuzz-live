# Krikbuzz Live architecture

Krikbuzz has two score paths. The T20 simulator generates individual deliveries and supports ordered replay. Real matches use provider snapshots, which can skip several deliveries. A snapshot cannot establish what happened on each ball.

## What to run

The [public guest demo](https://krikbuzz-live-preview-1626.biggerpuffin64.chatgpt.site) displays public scores and historical records. Its simulation, predictions and chat run in the visitor's browser. For multi-user features, authentication, database persistence and WebSocket evaluation, run the Node application using the [README](README.md).

## Full application

```mermaid
flowchart TD
    UI["React client"] -->|HTTP| API["Express API"]
    UI <-->|WebSocket| Hub["Match rooms"]
    API --> DB[("PGlite or PostgreSQL")]
    Engine["T20 simulator"] -->|Store delivery| DB
    Engine -->|After commit| Hub
    API --> Feeds["CricketData and public score feed"]
    API --> AI["OpenRouter when configured"]
    UI --> Archive["Cricsheet records and local analysis"]
    UI --> Weather["Open-Meteo city forecast"]
```

| Responsibility | Main files | Design |
| --- | --- | --- |
| Browser | `main.jsx`, `Dashboard.jsx`, `LiveNow.jsx` | Load initial state, reconnect the socket and display match rooms. |
| API and storage | `server.js`, `live.js`, `snapshots.js` | Serve the Vite build, authenticate users, persist events and broadcast changes. |
| Scoring | `engine.js`, `live.js` | Advance the demo, count legal balls, settle predictions and publish rankings. |
| Live data | `feed.js`, `international.js`, `meter.js` | Parse public totals, cache provider responses and limit estimated credit use. |
| Match analysis | `Centre.jsx`, `cricket.js`, `ai.js` | Calculate figures, handle incomplete scorecards and select supported answers. |
| Historical data | `TeamHistory.jsx`, `Ground.jsx`, `build_history.py`, `refresh.py` | Build and search historical results, player records and venue aggregates. |

## Delivery, disconnect and recovery

1. The server runs a serialized simulation tick every 2.8 seconds. A wide or no-ball changes the total without advancing the legal-ball count. Run rate is six times runs divided by legal balls.
2. Each demo delivery gets a sequence number. The server stores the event in `balls` and settles completed-over predictions in one SQL statement before sending the ball to subscribers.
3. The browser initially fetches recent history over HTTP. On reconnect it sends its last accepted sequence in `/ws?matchId=demo&since=42`.
4. The server buffers new messages for that socket while reading stored events after 42 in ascending order. It sends the backlog, skips duplicate deliveries in the buffer, then switches to live delivery. The client reconnects if it detects a gap.
5. Commentary runs asynchronously and arrives as a separate message keyed by the delivery sequence. The score does not wait for the model.

For example, if the database contains deliveries 43 through 46 and delivery 47 arrives during replay, the reconnecting client receives 43 through 46 before 47. The HTTP equivalent is `GET /api/matches/demo/balls?since=42`.

## User actions and data integrity

- **Authentication.** Sign-up stores a bcrypt password hash. Login issues a 12-hour bearer JWT. The server checks the stored role before allowing manual simulation. Set a stable `JWT_SECRET` in a hosted environment.
- **Predictions.** The demo accepts the next over only. A unique database key on user, cycle, innings and over prevents duplicates. The three buckets are 0–5, 6–10 and 11+. A correct prediction earns 10 points, an adjacent bucket earns 3 and the remaining bucket earns 0. The server publishes leaderboard changes.
- **Chat.** The server limits each user to five attempts per ten seconds. Moderation runs before storage and broadcast. Blocked messages return HTTP 422. If moderation is unavailable, chat returns 503.
- **Match questions.** Code calculates facts from stored demo state or available provider figures. The optional model classifies the question into a supported intent. Application code supplies the numbers and declines unsupported questions. Missing innings limit the scope of an answer.

## External feeds and storage

The public score feed is checked on demand with a two-minute cache. CricketData provides a separate match directory, squads and player figures when available. Current listings default to 20 minutes, scorecards to 10 minutes and squads to one hour. The local usage meter estimates ten credits per scorecard or squad call and one for other requests. Provider usage elsewhere is outside this counter.

The server keeps recent observed public changes in `live_history` and provider events in `intl_events`. Cricsheet historical data is partial. The weather panel shows a city forecast and cannot confirm an official rain delay. Provider credentials belong in server-side environment variables. Keep personal keys, database directories and backups out of Git.

The standard server uses embedded PGlite unless `DATABASE_URL` selects PostgreSQL. The local submission launcher uses separate storage and can fall back to a temporary in-memory session. Temporary data disappears at shutdown.

## Verification and scaling

After installing dependencies and building the client, run `npm test`. With the full server running, set `BASE` to its URL and run `node load.js`. The script checks 50 clients over three demo deliveries, ordered replay and a one-second delivery threshold. Local results do not establish internet latency.

The current hub keeps sockets, rate limits and simulation scheduling in one process. At 100,000 viewers, connection memory, outbound bandwidth and slow clients could dominate. A scale-out design would use one elected simulator, shared PostgreSQL history, Redis pub/sub for multiple WebSocket hubs and bounded per-client queues. A disconnected slow client could recover using its last sequence. These are proposed production changes.
