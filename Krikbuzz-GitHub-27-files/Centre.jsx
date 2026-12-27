import Ground from "./Ground.jsx";
import React, { useState, useEffect } from "react";
import { useLoad } from "./Scores";
import { rate, figures, asGame, overs } from "./cricket";
import { change } from "./form";
import TeamHistory from "./TeamHistory";
import "./centre.css";
const time = (t) =>
  t
    ? new Date(Number(t)).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
function Metrics({ pairs }) {
  return (
    <div className="cm-metrics">
      {pairs.map(([k, v]) => (
        <div key={k}>
          <small>{k}</small>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}
export function Health({ desk }) {
  const [open, O] = useState(false);
  const u = useLoad(open ? "/api/desk/usage" : null);
  return (
    <details className="cm-health" onToggle={(e) => O(e.currentTarget.open)}>
      <summary>
        CricketData ·{" "}
        {desk.missing
          ? "Key missing"
          : desk.error
            ? "Check connection"
            : desk.rows
              ? desk.rows.length + " matches · " + time(desk.at)
              : "Connecting…"}{" "}
        <b>API usage</b>
      </summary>
      {desk.missing && (
        <p>
          Set CRICKET_API_KEY in .env and restart the server. Public scores
          remain available.
        </p>
      )}
      {desk.error && <p>{desk.error}</p>}
      {u.caps ? (
        <>
          <Metrics
            pairs={[
              ["Estimated credits", u.hits + " / " + u.budget],
              ["Remaining", Math.max(0, u.budget - u.hits)],
              ["Errors", u.errors],
              ["Cache entries", u.cached],
            ]}
          />
          <p>
            {Object.entries(u.caps)
              .map(([k, v]) => k + " " + (u[k] || 0) + "/" + v)
              .join(" · ")}
          </p>
          <small>
            Category counts are requests. Scorecards and squads cost 10
            estimated credits each. Local estimates only · UTC day · Last
            successful request {time(u.last_ok)} · Directory refresh after{" "}
            {time(desk.until)}
          </small>
        </>
      ) : (
        u.error || "Reading usage…"
      )}
    </details>
  );
}
export function Card({ i, index }) {
  const { bat, bowl } = figures(i);
  return (
    <details className="cm-innings" open={index === 0}>
      <summary>{i.name}</summary>
      {[
        ["Batting", "R", "B", "4s", "6s", "SR"],
        ["Bowling", "O", "M", "R", "W", "Econ"],
      ].map((cols, j) => (
        <div className="cm-scroll" key={j}>
          <table>
            <thead>
              <tr>
                {cols.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(j ? i.bowl : i.bat).map((p, n) => (
                <tr key={n} className={p === (j ? bowl : bat)[0] ? "best" : ""}>
                  {(j ? [...p, rate(p[3], p[1])] : p).map((v, k) => (
                    <td key={k}>{v ?? "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </details>
  );
}
export function Squad({ rows }) {
  const [role, R] = useState("All");
  return (
    <>
      <p>Squads reported by the provider. Playing XI unconfirmed.</p>
      <select
        aria-label="Player role"
        value={role}
        onChange={(e) => R(e.target.value)}
      >
        {[
          "All",
          ...new Set(
            rows.flatMap((t) => t.players.map((p) => p[1] || "Unknown")),
          ),
        ].map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      <div className="cm-pair">
        {rows.map((t) => (
          <div key={t.name}>
            <h3>{t.name}</h3>
            {t.players
              .filter((p) => role === "All" || (p[1] || "Unknown") === role)
              .map(([p, r]) => (
                <article key={p}>
                  <b>{p}</b>
                  <br />
                  <small>{r}</small>
                </article>
              ))}
          </div>
        ))}
      </div>
    </>
  );
}
export function Stats({ i, analysis }) {
  const { bat, bowl, fours, sixes, boundaries } = figures(i);
  const runs = bat.reduce((s, p) => s + p[1], 0);
  const metric = (p) =>
    analysis ? Number(rate(p[3], p[1])) || 0 : overs(p[1]);
  const impact = [
    ...bat.map((p) => [p[0], p[1]]),
    ...bowl.map((p) => [p[0], p[4] * 20]),
  ].sort((a, b) => b[1] - a[1]);
  const leading = analysis ? impact : bat.map((p) => [p[0], p[1]]);
  return (
    <article>
      <h3>{i.name}</h3>
      {analysis ? (
        <>
          <p>
            Impact estimate · 1 point per run or 20 per wicket. A simple
            comparison of the listed performances.
          </p>
        </>
      ) : (
        <Metrics
          pairs={[
            ["Fours", fours],
            ["Sixes", sixes],
            ["Boundary runs", boundaries],
            [
              "Share of batter runs",
              runs ? Math.round((100 * boundaries) / runs) + "%" : "—",
            ],
          ]}
        />
      )}
      <h4>{analysis ? "Highest impact" : "Run contribution"}</h4>
      {leading.slice(0, 6).map(([name, value]) => (
        <div key={name} className="cm-bar">
          <span>{name}</span>
          <progress aria-label={name} max={leading[0][1] || 1} value={value} />
          <b>{value}</b>
        </div>
      ))}
      {!analysis && (
        <>
          <h4>Strike rates</h4>
          {bat
            .filter((p) => p[5] != null)
            .map((p) => (
              <div key={p[0]} className="cm-bar">
                <span>{p[0]}</span>
                <progress
                  aria-label={p[0]}
                  max={Math.max(1, ...bat.map((x) => Number(x[5]) || 0))}
                  value={p[5]}
                />
                <b>{p[5]}</b>
              </div>
            ))}
        </>
      )}
      <h4>{analysis ? "Economy · lower is better" : "Bowling workload"}</h4>
      {bowl.map(([name, o, m, r, w]) => (
        <div key={name} className="cm-bar">
          <span>{name}</span>
          <progress
            max={Math.max(1, ...bowl.map(metric))}
            value={metric([name, o, m, r, w])}
            aria-label={name}
          />
          <b>{analysis ? rate(r, o) + " econ" : o + " ov"}</b>
        </div>
      ))}
    </article>
  );
}
function Ask({ m }) {
  const [a, A] = useState(""),
    [pending, P] = useState(false);
  async function ask(question) {
    P(true);
    try {
      const r = await fetch("/api/international/" + m.id + "/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      if (!r.ok) throw Error();
      const d = await r.json();
      A(
        (d.ai ? "AI-assisted · " : "Scorecard · ") +
          d.answer +
          (d.error ? " · " + d.error : ""),
      );
    } catch {
      A("Could not reach the match service. Try again.");
    } finally {
      P(false);
    }
  }
  return (
    <>
      <h3>Ask this match</h3>
      <p>
        Answers use the available innings only. OpenRouter can interpret
        questions when configured.
      </p>
      <div className="cm-quick">
        {[
          "Top scorer",
          "Most wickets",
          "Boundary runs",
          "Venue",
          "Match status",
        ].map((q) => (
          <button key={q} disabled={pending} onClick={() => ask(q)}>
            {q}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const q = e.target.elements.query.value.trim();
          if (q) ask(q);
        }}
      >
        <input
          name="query"
          required
          maxLength={250}
          aria-label="Question"
          placeholder="Who scored the most runs?"
        />
        <button disabled={pending}>Ask</button>
      </form>
      <p role="status">{pending ? "Checking figures…" : a}</p>
    </>
  );
}
function leaders(i) {
  const { bat, bowl } = figures(i);
  return (
    <article key={i.name}>
      <b>{i.name}</b>
      <Metrics
        pairs={[
          [
            bat[0]?.[0] || "Top batter",
            bat.length ? bat[0][1] + " (" + (bat[0][2] ?? "—") + ")" : "—",
          ],
          [
            bowl[0]?.[0] || "Top bowler",
            bowl.length ? bowl[0][4] + "/" + bowl[0][3] : "—",
          ],
        ]}
      />
    </article>
  );
}
function activity(current, prior) {
  if (!prior) return [];
  return current.flatMap((i, k) => {
    const old = prior[k];
    if (old?.name !== i.name) return [];
    return [
      ["bat", 1, [50, 100, 150, 200]],
      ["bowl", 4, [5, 10]],
    ].flatMap(([type, n, marks]) =>
      i[type].flatMap((p) => {
        const prev = old[type].find((v) => v[0] === p[0]);
        return marks
          .filter((x) => prev && prev[n] < x && p[n] >= x)
          .map(
            (x) =>
              p[0] + " reached " + x + (type === "bat" ? " runs" : " wickets"),
          );
      }),
    );
  });
}
export default function Centre({ m, publicMatch, publicTime }) {
  const [tab, T] = useState("Overview");
  const base = "/api/international/" + m.id;
  const can = m.details && !!m.score;
  const card = useLoad(
    can &&
      [
        "Overview",
        "Scorecard",
        "Stats",
        "Analysis",
        "Activity",
        "Ask AI",
      ].includes(tab)
      ? base + "/scorecard"
      : null,
  );
  const squad = useLoad(tab === "Squads" ? base + "/squad" : null);
  const log = useLoad("/api/matches/" + m.id + "/balls?since=0");
  const [alerts, notify] = useState([]);
  useEffect(() => {
    if (!card.at || !card.rows?.length || card.error) return;
    const key = "kb.card." + m.id;
    try {
      const prior = JSON.parse(localStorage.getItem(key) || "null");
      if (prior?.at >= card.at) {
        notify(prior.alerts || []);
        return;
      }
      const events = [
        ...activity(card.rows, prior?.rows).map(
          (s) => time(card.at) + " · " + s,
        ),
        ...(prior?.alerts || []),
      ].slice(0, 10);
      notify(events);
      localStorage.setItem(
        key,
        JSON.stringify({ rows: card.rows, at: card.at, alerts: events }),
      );
    } catch {}
  }, [card.at, m.id]);
  const snapshots = log.snapshots || [],
    last = snapshots.at(-1),
    prev = snapshots.at(-2);
  const changes = prev ? change(asGame(last.match), asGame(prev.match)) : [];
  const cards = card.rows || [];
  const tabs = [
    "Overview",
    ...(can ? ["Scorecard", "Stats", "Analysis"] : []),
    ...(m.details ? ["Squads"] : []),
    "Activity",
    ...(m.international ? ["Head-to-head"] : []),
    "Ground",
    "Match info",
    "Ask AI",
  ];
  const page = tabs.includes(tab) ? tab : "Overview";
  return (
    <section className="cm">
      <nav>
        {tabs.map((t) => (
          <button key={t} aria-pressed={t === page} onClick={() => T(t)}>
            {t}
          </button>
        ))}
      </nav>
      <div className="panel scene" key={page}>
        {card.error && <p role="status">{card.error}</p>}
        {card.path && (
          <small>
            Player figures · {time(card.at)} · {cards.length} innings available
          </small>
        )}
        {card.path && cards.length < (m.innings?.length || 0) && (
          <p>
            Partial scorecard. Some innings are missing from the player feed.
          </p>
        )}
        {page === "Overview" ? (
          <>
            <h3>{m.status || m.phase}</h3>
            <small>CricketData · {time(m.at)}</small>
            <p>
              {m.venue} · {m.format || "Format unreported"}
            </p>
            {(m.innings || []).map((i, k) => (
              <article className="between" key={k}>
                <b>{i.inning}</b>
                <span>
                  {i.r}/{i.w} ({i.o}) · RR {rate(i.r, i.o)}
                </span>
              </article>
            ))}
            {publicMatch && (
              <p>
                <small>Public feed · {time(publicTime)}</small>
                <br />
                {publicMatch.teams
                  .map((t) => t.name + " " + (t.score || "—"))
                  .join(" · ")}
              </p>
            )}
            {changes.map((c) => (
              <p key={c}>Since last score · {c}</p>
            ))}
            {can ? (
              <>
                <h3>Innings leaders</h3>
                {cards.map(leaders)}
                {!cards.length &&
                  !card.error &&
                  (card.rows
                    ? "Player figures unavailable."
                    : "Loading figures…")}
              </>
            ) : (
              <p>Player figures have not been provided for this match.</p>
            )}
          </>
        ) : page === "Head-to-head" ? (
          <TeamHistory match={asGame(m)} />
        ) : page === "Squads" ? (
          <>
            {squad.error}
            {squad.rows?.length ? (
              <>
                <small>Updated {time(squad.at)}</small>
                <Squad rows={squad.rows} />
              </>
            ) : (
              !squad.error &&
              (squad.rows ? "Squads unavailable" : "Loading squads…")
            )}
          </>
        ) : page === "Activity" ? (
          <>
            <h3>Catch up</h3>
            {changes.map((c) => (
              <p key={c}>{c} since the previous score</p>
            ))}
            {m.innings?.map((x, k) => {
              const before = prev?.match.innings?.[k];
              if (!before || before.inning !== x.inning) return null;
              return (
                <p key={k}>
                  {x.inning} · RR {rate(before.r, before.o)} → {rate(x.r, x.o)}
                  {before.r < 200 && x.r >= 200 ? " · Passed 200" : ""}
                </p>
              );
            })}
            {alerts.map((a, i) => (
              <p key={i}>{a}</p>
            ))}
            <small>
              Milestones observed in this browser. Score changes may span
              several balls.
            </small>
            {snapshots
              .slice(-25)
              .reverse()
              .map((e) => (
                <article key={e.seq}>
                  <small>{time(e.at)}</small>
                  <p>{e.match.status}</p>
                  <b>{e.match.score}</b>
                </article>
              ))}
            {!snapshots.length && (log.error || "Waiting for score updates…")}
          </>
        ) : page === "Ask AI" ? (
          <Ask m={m} />
        ) : page === "Ground" ? (
          <Ground venue={m.venue || ""} />
        ) : page === "Match info" ? (
          <>
            <h3>{m.name}</h3>
            <p>
              {m.date
                ? m.date.replace("T", " ") + " GMT"
                : "Start time unavailable"}{" "}
              · {m.format || "Format unreported"}
            </p>
            <p>{m.venue}</p>
            <p>{m.status}</p>
            <small>CricketData · {time(m.at)} · Updates may be delayed.</small>
          </>
        ) : cards.length ? (
          cards.map((i, k) =>
            page === "Scorecard" ? (
              <Card key={k} i={i} index={k} />
            ) : (
              <Stats key={k} i={i} analysis={page === "Analysis"} />
            ),
          )
        ) : (
          !card.error &&
          (card.rows ? "No figures available yet." : "Loading scorecard…")
        )}
      </div>
    </section>
  );
}
