import Scores from "./Scores.jsx";
import React, { useState, useEffect } from "react";
import data from "./archive.json";
import { probability, lessons, simulate, topicFor } from "./insights";
const batters = [...new Set(data.pairs.map((p) => p[0]))];
function pick(list, value, set, label) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {list.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
const choices = (l) => l.map((n) => [n, n]);
function Duel() {
  const [bat, B] = useState(
      batters.includes("V Kohli") ? "V Kohli" : batters[0],
    ),
    [bow, O] = useState("");
  const pairs = data.pairs
    .filter((p) => p[0] === bat)
    .sort((a, b) => b[3] - a[3]);
  const [, name, r, b, d, f, s] = pairs.find((p) => p[1] === bow) || pairs[0];
  return (
    <>
      <h2>Head to head</h2>
      {pick(choices(batters), bat, B, "Batter")}
      {pick(choices(pairs.map((p) => p[1])), name, O, "Bowler")}
      <h2>
        {r} runs from {b} balls
      </h2>
      <p>
        {d} dismissals · {f} fours · {s} sixes
      </p>
      Strike rate {((100 * r) / b).toFixed(1)} · Average{" "}
      {d ? (r / d).toFixed(1) : "—"}
      <p>
        <small>
          Selected international T20s · Minimum 12 balls faced per pairing.
          Wides excluded. Names follow the archive.
        </small>
      </p>
    </>
  );
}
function Chase({ what, s }) {
  const [id, I] = useState(0),
    [pos, P] = useState(0),
    [mark, M] = useState("6");
  const [, team, , target, balls] = data.games[id];
  const [r, w, b, player, run, out, legal] = balls[pos];
  const prob = (runs, wickets, legalBalls, t = target) =>
    probability(data.weights, runs, wickets, legalBalls, t);
  const sims = simulate(
    r + Number(mark === "W" ? 0 : mark),
    w + Number(mark === "W"),
    b + 1,
    target,
  );
  const original = prob(r + run, w + out, b + legal),
    alt = prob(
      r + Number(mark === "W" ? 0 : mark),
      w + Number(mark === "W"),
      b + 1,
    );
  return (
    <>
      <h2>{what ? "What if this ball changed?" : "Chase forecast"}</h2>
      {!what && (
        <p>
          {s.target
            ? "Demo chase · " +
              prob(s.runs, s.wickets, s.legal, s.target).toFixed(1) +
              "% chance of reaching target"
            : "Demo forecast starts in the second innings."}
        </p>
      )}
      {pick(
        data.games.map(([date, a, b, t, e, g], i) => [
          i,
          date + " · " + a + " vs " + b + " · " + g,
        ]),
        id,
        (x) => {
          I(x);
          P(0);
        },
        "Historical T20I chase",
      )}
      <p>
        {team} chasing {target} · {r}/{w} before delivery
      </p>
      <label>
        Delivery {+pos + 1} of {balls.length} · {player} facing
        <input
          type="range"
          min="0"
          max={balls.length - 1}
          value={pos}
          onChange={(e) => P(+e.target.value)}
        />
      </label>
      <p>
        Recorded · {run} runs {out ? " · wicket" : ""}
        {!legal ? " · extra delivery" : ""}
      </p>
      {what &&
        pick(
          choices(["0", "1", "2", "3", "4", "6", "W"]),
          mark,
          M,
          "Replace with a legal ball (W = wicket)",
        )}
      {[
        [original, "Recorded position"],
        ...(what ? [[alt, "Hypothetical position"]] : []),
      ].map(([v, label]) => (
        <article key={label}>
          {label} · {v.toFixed(1)}%<meter value={v} max="100" />
        </article>
      ))}
      {what && (
        <p>
          Change in chase probability · {(alt - original).toFixed(1)} percentage
          points
        </p>
      )}
      {what && (
        <article>
          500 alternate finishes · {sims.wins} wins · {sims.ties} ties ·{" "}
          {500 - sims.wins - sims.ties} losses
          <p>
            Separate demo simulation with fixed scoring odds, legal deliveries
            only. Results can differ from the historical model.
          </p>
        </article>
      )}
      <small>
        Logistic regression on 1,481 T20I chases. Estimates use runs needed,
        wickets, balls and required rate. No player effects or tied-match model.
        Hypothetical changes never affect live scoring.
      </small>
    </>
  );
}
function Tutor() {
  const groups = {
    "Rain & DLS": [
      "rain delay",
      "dls",
      "par score",
      "no result",
      "reserve day",
    ],
    Reviews: [
      "drs",
      "umpire’s call",
      "lbw",
      "ball tracking",
      "ultraedge",
      "third umpire",
    ],
    Rules: [
      "wide",
      "no ball",
      "free hit",
      "dead ball",
      "leg bye",
      "byes",
      "powerplay",
      "super over",
      "retired hurt",
      "concussion substitute",
    ],
    Numbers: [
      "net run rate",
      "required rate",
      "run rate",
      "strike rate",
      "economy",
      "maiden over",
    ],
    Tactics: [
      "swing",
      "reverse swing",
      "yorker",
      "googly",
      "carrom ball",
      "slower ball",
      "follow on",
      "nightwatchman",
    ],
  };
  const [group, G] = useState("Rain & DLS"),
    [q, Q] = useState(""),
    [topic, T] = useState("rain delay"),
    [note, N] = useState("");
  const title = (k) =>
    ({ drs: "DRS", dls: "DLS", lbw: "LBW", ultraedge: "UltraEdge" })[k] ||
    k.charAt(0).toUpperCase() + k.slice(1);
  function select(k) {
    T(k);
    G(Object.keys(groups).find((x) => groups[x].includes(k)));
    Q("");
    N("");
  }
  const matches = Object.keys(lessons).filter(
    (k) => k.includes(q.trim().toLowerCase()) || topicFor(q) === k,
  );
  return (
    <div className="learn">
      <h2>Cricket tutor</h2>
      <form
        className="compose"
        onSubmit={async (e) => {
          e.preventDefault();
          const k = topicFor(q) || matches[0];
          if (k) return select(k);
          N("Checking…");
          try {
            const d = await (
              await fetch("/api/tutor", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ question: q }),
              })
            ).json();
            N(d.text || "Choose a term below.");
          } catch {
            N("Choose a term below.");
          }
        }}
      >
        <input
          required
          maxLength={250}
          aria-label="Ask about cricket"
          placeholder="Try “What is umpire’s call?”"
          value={q}
          onChange={(e) => {
            Q(e.target.value);
            N("");
          }}
        />
        <button>Explain</button>
      </form>
      {note && <output>{note}</output>}
      <nav>
        {Object.keys(groups).map((g) => (
          <button
            key={g}
            aria-pressed={group === g}
            onClick={() => select(groups[g][0])}
          >
            {g}
          </button>
        ))}
      </nav>
      <div>
        {(q.trim() ? matches : groups[group]).map((k) => (
          <button
            className="chip"
            key={k}
            aria-pressed={topic === k}
            onClick={() => select(k)}
          >
            {title(k)}
          </button>
        ))}
      </div>
      <section aria-live="polite">
        <small>
          {group} · {groups[group].indexOf(topic) + 1} of {groups[group].length}
        </small>
        <h2>{title(topic)}</h2>
        <p>{lessons[topic]}</p>
        {group === "Rain & DLS" && (
          <p>
            Example · A 20-minute delay does not automatically remove 20 minutes
            of overs. Officials check available time first.
          </p>
        )}
        {group === "Reviews" && (
          <p>
            Example · If an LBW appeal is given not out and the only marginal
            finding is umpire’s call on the stumps, the batter stays in.
          </p>
        )}
      </section>
      <div className="between">
        <button
          onClick={() =>
            select(
              groups[group][
                (groups[group].indexOf(topic) + 1) % groups[group].length
              ],
            )
          }
        >
          Next term →
        </button>
        <a
          href={
            group === "Rain & DLS"
              ? "https://www.icc-cricket.com/about/cricket/rules-and-regulations/duckworth-lewis-stern"
              : group === "Reviews"
                ? "https://www.icc-cricket.com/about/cricket/rules-and-regulations/decision-review-system"
                : "https://www.icc-cricket.com/about/cricket/rules-and-regulations/playing-conditions"
          }
          target="_blank"
          rel="noreferrer"
        >
          ICC reference
        </a>
      </div>
    </div>
  );
}
export default function Lab({ tab, s, selected }) {
  return (
    <div className="lab">
      {tab === "Tutor" ? (
        <Tutor />
      ) : tab === "International" ? (
        <Scores selected={selected} />
      ) : tab === "Duels" ? (
        <Duel />
      ) : (
        <Chase what={tab === "What if"} s={s} />
      )}
      <footer>
        Historical data from <a href="https://cricsheet.org/">Cricsheet</a> ·
        ODC-By
      </footer>
    </div>
  );
}
