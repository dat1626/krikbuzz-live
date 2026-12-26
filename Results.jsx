import React, { useState } from "react";
import games from "./results.json";
import { ArrowLeft, Trophy, ChevronDown } from "lucide-react";
export const results = games.map((g, i) => ({
  ...g,
  id: "result-" + i,
  name: g.cards.map((c) => c.team).join(" vs "),
  format: "T20I",
  phase: "Result",
}));
const rate = (r, b, k = 6) => (b ? ((k * r) / b).toFixed(2) : "–");
const balls = (o) => Math.floor(+o) * 6 + Number(o.split(".")[1] || 0);
const top = (arr, idx) => arr.reduce((a, b) => (b[idx] > a[idx] ? b : a));
const sum = (arr, idx) => arr.reduce((a, b) => a + b[idx], 0);
export function ResultTile({ game: g, open }) {
  return (
    <button className="result-tile" onClick={open}>
      <small>
        RESULT · {g.gender === "female" ? "WOMEN’S " : ""}T20I
        <time>{g.date}</time>
      </small>
      {g.cards.map((c) => (
        <strong key={c.team}>
          {c.team}
          <span>
            {c.score} <small>({c.overs})</small>
          </span>
        </strong>
      ))}
      <span>{g.status}</span>
    </button>
  );
}
function Stats({ g }) {
  const [a, b] = g.cards;
  const stats = [
    ["Run rate", (c) => rate(c.r, c.b)],
    ["Fours", (c) => sum(c.bat, 3)],
    ["Sixes", (c) => sum(c.bat, 4)],
    ["Boundary runs", (c) => sum(c.bat, 3) * 4 + sum(c.bat, 4) * 6],
    ["Extras", (c) => Object.values(c.ex).reduce((s, n) => s + n, 0)],
    ["Best stand", (c) => top(c.stands, 2)[2]],
  ];
  return (
    <>
      <h3>Match summary</h3>
      <p>
        {a.team} set a target of {a.r + 1}. {b.team} finished on {b.score} after{" "}
        {b.overs} overs.
      </p>
      <div className="leaders">
        {g.cards.map((c, i) => {
          const x = top(c.bat, 1),
            y = [...g.cards[1 - i].bowl].sort(
              (a, b) => b[3] - a[3] || a[2] - b[2],
            )[0],
            z = top(c.stands, 2);
          return (
            <div key={c.team}>
              <h3>{c.team}</h3>
              <small>Top scorer</small>
              <p>
                {x[0]}{" "}
                <b>
                  {x[1]} ({x[2]})
                </b>
              </p>
              <small>Best bowling</small>
              <p>
                {y[0]}{" "}
                <b>
                  {y[3]}/{y[2]}
                </b>
              </p>
              <small>Highest partnership</small>
              <p>
                {z[0]} &amp; {z[1]}{" "}
                <b>
                  {z[2]} ({z[3]})
                </b>
              </p>
            </div>
          );
        })}
      </div>
      <h3>Team comparison</h3>
      <table>
        <thead>
          <tr>
            <th>Stat</th>
            <th>{a.team}</th>
            <th>{b.team}</th>
          </tr>
        </thead>
        <tbody>
          {stats.map(([label, f]) => (
            <tr key={label}>
              <td>{label}</td>
              <td>{f(a)}</td>
              <td>{f(b)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
function Card({ c }) {
  return (
    <>
      <div className="scroll-stats">
        <table>
          <thead>
            <tr>
              {["Batting", "R", "B", "4s", "6s", "SR"].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {c.bat.map(([name, r, b, f, s, out]) => (
              <tr key={name}>
                <td>
                  {name}
                  <small>{out}</small>
                </td>
                <td>
                  <b>{r}</b>
                </td>
                <td>{b}</td>
                <td>{f}</td>
                <td>{s}</td>
                <td>{rate(r, b, 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Extras <b>{Object.values(c.ex).reduce((x, y) => x + y, 0)}</b>{" "}
        <small>
          {Object.entries(c.ex)
            .filter(([, v]) => v)
            .map(
              ([k, v]) =>
                v +
                " " +
                ({ legbyes: "leg byes", noballs: "no-balls" }[k] || k),
            )
            .join(" · ")}
        </small>
      </p>
      <div className="total-line">
        <strong>Total　{c.score}</strong>
        <span>
          {c.overs} ov · RR {rate(c.r, c.b)}
        </span>
      </div>
      {c.dnb.length > 0 && (
        <p>
          <small>Did not bat · {c.dnb.join(", ")}</small>
        </p>
      )}
      <div className="scroll-stats">
        <table>
          <thead>
            <tr>
              {["Bowling", "O", "M", "R", "W", "Econ", "WD", "NB"].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {c.bowl.map(([name, o, r, w, m, wd, nb]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{o}</td>
                <td>{m}</td>
                <td>{r}</td>
                <td>
                  <b>{w}</b>
                </td>
                <td>{rate(r, balls(o))}</td>
                <td>{wd}</td>
                <td>{nb}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Fall of wickets</h3>
      {c.falls.length ? (
        c.falls.map(([r, o, n], i) => (
          <article className="fall" key={i}>
            <b>
              {r}/{i + 1}
            </b>{" "}
            {n} <small>{o} ov</small>
          </article>
        ))
      ) : (
        <p>No wickets fell.</p>
      )}
    </>
  );
}
function Overs({ c }) {
  const [picked, pick] = useState(null);
  return (
    <>
      <h3>Runs by over</h3>
      <div className="plot">
        {c.byOver.map((o, i) => (
          <button
            key={i}
            aria-label={"Over " + (i + 1) + ", " + o[1] + " runs"}
            aria-pressed={picked === i}
            onClick={() => pick(i === picked ? null : i)}
            style={{
              height: Math.max(5, (100 * o[1]) / top(c.byOver, 1)[1]) + "%",
            }}
          />
        ))}
      </div>
      <small>Select a bar to isolate an over. Select again to see all.</small>
      {c.byOver.map(([bowler, r, total, w, marks], i) =>
        picked !== null && picked !== i ? null : (
          <article key={i}>
            <div className="between">
              <b>
                Over {i + 1} · {bowler}
              </b>
              <span>
                {total}/{w}
              </span>
            </div>
            <div className="marks">
              {marks.map((v, j) => (
                <span key={j} className={v.includes("W") ? "out" : ""}>
                  {v}
                </span>
              ))}
              <small>{r} runs</small>
            </div>
          </article>
        ),
      )}
    </>
  );
}
export default function Result({ game: g, close }) {
  const [tab, T] = useState("Scorecard"),
    [idx, I] = useState(0),
    c = g.cards[idx];
  const tabs = [
    "Scorecard",
    "Summary",
    "Partnerships",
    ...(c.byOver.length ? ["Overs"] : []),
    "Match info",
  ];
  return (
    <div className="report">
      <button onClick={close}>
        <ArrowLeft />
        All results
      </button>
      <section className="final-head">
        <small>
          {g.series} · {g.date}
        </small>
        {g.cards.map((x) => (
          <div className="between" key={x.team}>
            <b>{x.team}</b>
            <b>
              {x.score} <small>({x.overs} ov)</small>
            </b>
          </div>
        ))}
        <strong>
          <Trophy />
          {g.status}
        </strong>
        {g.award && <p>Player of the match · {g.award}</p>}
      </section>
      <nav aria-label="Match details">
        {tabs.map((x) => (
          <button key={x} aria-pressed={tab === x} onClick={() => T(x)}>
            {x}
          </button>
        ))}
      </nav>
      {!["Summary", "Match info"].includes(tab) && (
        <div className="innings">
          {g.cards.map((x, i) => (
            <button key={i} aria-pressed={idx === i} onClick={() => I(i)}>
              {x.team} · {x.score}
            </button>
          ))}
        </div>
      )}
      {tab === "Scorecard" ? (
        <Card c={c} />
      ) : tab === "Summary" ? (
        <Stats g={g} />
      ) : tab === "Overs" ? (
        <Overs key={idx} c={c} />
      ) : tab === "Partnerships" ? (
        <>
          <h3>Batting partnerships</h3>
          {c.stands.map(([a, b, r, n], i) => (
            <article key={i}>
              <div className="between">
                <span>
                  {a} &amp; {b}
                </span>
                <b>
                  {r} ({n})
                </b>
              </div>
              <div className="stand-meter">
                <div style={{ width: (100 * r) / top(c.stands, 2)[2] + "%" }} />
              </div>
            </article>
          ))}
        </>
      ) : (
        <>
          <h3>Match info</h3>
          <p>
            {g.venue} · {g.date}
          </p>
          <p>Toss · {g.toss}</p>
          <p>{g.gender === "male" ? "Men’s" : "Women’s"} T20 international</p>
          {g.cards.map((x) => (
            <details key={x.team} open>
              <summary>{x.team} · Players</summary>
              <p>{[...x.bat.map((p) => p[0]), ...x.dnb].join(" · ")}</p>
            </details>
          ))}
        </>
      )}
      <footer>
        Score data ·{" "}
        <a href={g.source} target="_blank" rel="noreferrer">
          {g.source.includes("bcci") ? "BCCI match centre" : "Cricsheet"}
        </a>
        {!c.byOver.length &&
          " · Delivery breakdown unavailable for this match."}
      </footer>
    </div>
  );
}
