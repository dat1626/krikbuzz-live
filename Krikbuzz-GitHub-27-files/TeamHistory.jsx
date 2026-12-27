import React, { useState, useEffect } from "react";
import url from "./history.json?url";
import { compare } from "./form.js";
import "./history.css";
let cached;
function load() {
  return (cached ??= fetch(url)
    .then((r) => {
      if (!r.ok) throw Error();
      return r.json();
    })
    .catch((e) => {
      cached = null;
      throw e;
    }));
}
export default function TeamHistory({ match }) {
  const [data, set] = useState(null),
    [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    load()
      .then((d) => active && set(d))
      .catch(() => active && set(false));
    return () => {
      active = false;
    };
  }, [attempt]);
  const names = match?.teams.map((t) => t.name.replace(/ women$/i, "")) || [
    "India",
    "Australia",
  ];
  const [a, A] = useState(names[0]),
    [b, B] = useState(names[1]),
    [gender, G] = useState(
      match?.teams.some((t) => / women$/i.test(t.name)) ? "female" : "male",
    ),
    [format, F] = useState("All"),
    [limit, L] = useState(5);
  if (!data)
    return data === false ? (
      <button
        onClick={() => {
          set(null);
          retry(attempt + 1);
        }}
      >
        Retry history
      </button>
    ) : (
      <p>Loading match history…</p>
    );
  const options = [
    ...new Set([...names, ...data.flatMap((r) => r.slice(3, 5))]),
  ].sort();
  const { teams, meetings, other } = compare(data, a, b, gender, format);
  const pick = (label, value, change, choices) => (
    <label>
      {label}
      <select
        value={value}
        onChange={(e) => {
          change(e.target.value);
          L(5);
        }}
      >
        {choices.map((x) => (
          <option key={x} value={x}>
            {x === "male" ? "Men" : x === "female" ? "Women" : x}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <section className="kb-history scene">
      <div className="kb-picks">
        {pick(
          "Team",
          a,
          A,
          options.filter((t) => t !== b),
        )}
        {pick(
          "Opponent",
          b,
          B,
          options.filter((t) => t !== a),
        )}
        {pick("Competition", gender, G, ["male", "female"])}
        {pick("Format", format, F, ["All", "T20I", "ODI", "Test"])}
      </div>
      <h3>Head to head · {meetings.length} archived matches</h3>
      {meetings.length > 0 && (
        <>
          <div className="kb-bar" aria-hidden="true">
            <i style={{ flex: teams[0].wins }} />
            <i style={{ flex: other }} />
            <i style={{ flex: teams[1].wins }} />
          </div>
          <small>{other} draws, ties or no results</small>
        </>
      )}
      <div className="kb-pair">
        {teams.map((t) => (
          <div key={t.team}>
            <strong>
              {t.team} · {t.wins} wins{" "}
              {meetings.length > 0 &&
                "(" + Math.round((t.wins * 100) / meetings.length) + "%)"}
            </strong>
            <p>Latest results vs all opponents</p>
            {t.recent.length ? (
              t.recent.map((r, i) => (
                <div className="kb-form" key={i}>
                  <b data-result={r.outcome}>{r.outcome}</b>
                  <span>
                    vs {r.opponent}
                    <br />
                    <small>
                      {r.date} · {r.format}
                    </small>
                  </span>
                </div>
              ))
            ) : (
              <p>No results in this archive.</p>
            )}
          </div>
        ))}
      </div>
      <h3>Previous meetings</h3>
      {!meetings.length && (
        <p>No meetings in this selection. Try another format or pair.</p>
      )}
      {meetings
        .slice(0, limit)
        .map(([date, f, , , , result, margin, venue, method], i) => (
          <article key={i}>
            <small>
              {date} · {f} · {venue}
            </small>
            <div>
              <b>{[a, b].includes(result) ? result + " won" : result}</b>
              {margin ? " · " + margin : ""}
              {method ? " (" + method + ")" : ""}
            </div>
          </article>
        ))}
      {limit < meetings.length && (
        <button onClick={() => L(limit + 10)}>Show older meetings</button>
      )}
      <p>
        <small>
          Selected international results from Cricsheet (ODC-By),{" "}
          {data.at(-1)[0]} to {data[0][0]}. Coverage varies by team and format.
          W win · L loss · D draw · T tie · NR no result.
        </small>
      </p>
    </section>
  );
}
