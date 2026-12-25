import React, { useState, useEffect } from "react";
import { probability } from "./insights";
import data from "./archive.json";
export function useLoad(path) {
  const [state, set] = useState({});
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const r = await fetch(path);
        if (!r.ok) throw Error();
        const d = await r.json();
        if (active) set({ ...d, path });
      } catch {
        if (active)
          set({ path, error: "Unable to load matches. Please retry." });
      }
    }
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [path, attempt]);
  return {
    ...(state.path === path ? state : {}),
    retry: () => retry((a) => a + 1),
  };
}
function Details({ id, kind }) {
  const d = useLoad("/api/international/" + id + "/" + kind);
  return (
    <>
      {d.error ||
        (!d.rows
          ? "Checking coverage…"
          : !d.rows.length
            ? "No entries available."
            : "")}
      {d.rows?.map((x, i) => (
        <article key={i}>
          <strong>{x.name}</strong>
          {x.players
            ? x.players.map(([name, role]) => (
                <p key={name}>
                  {name} · {role}
                </p>
              ))
            : [
                ["Batting", "R", "B", "4s", "6s", "SR"],
                ["Bowling", "O", "M", "R", "W"],
              ].map((cols, j) => (
                <table key={j}>
                  <thead>
                    <tr>
                      {cols.map((c) => (
                        <th key={c}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(j ? x.bowl : x.bat).map((row, k) => (
                      <tr key={k}>
                        {row.map((v, l) => (
                          <td key={l}>{v ?? "–"}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ))}
        </article>
      ))}
    </>
  );
}
function Room({ m, close }) {
  const [events, E] = useState([]),
    [board, B] = useState([]),
    [chat, C] = useState([]),
    [online, O] = useState(false),
    [msg, M] = useState(""),
    [kind, K] = useState("");
  const replay = m.phase === "Replay";
  useEffect(() => {
    let n = 0,
      done = false,
      ws,
      timer;
    function open() {
      ws = new WebSocket(
        location.origin.replace("http", "ws") +
          "/ws?matchId=" +
          m.id +
          "&since=" +
          n,
      );
      ws.onopen = () => O(true);
      ws.onclose = () => {
        O(false);
        if (!done) timer = setTimeout(open, 2500);
      };
      ws.onmessage = ({ data }) => {
        const e = JSON.parse(data);
        if (e.type === "board") B(e.rows);
        if (e.type === "chat") C(e.rows);
        if (e.matchId === m.id && e.seq > n) {
          if (e.seq !== n + 1) return ws.close();
          n = e.seq;
          E((old) =>
            replay
              ? [e, ...old.filter((x) => x.over === e.over)]
              : [e, ...old.slice(0, 29)],
          );
        }
      };
    }
    open();
    return () => {
      done = true;
      clearTimeout(timer);
      ws.close();
    };
  }, [m.id, replay]);
  const e = events[0],
    s = e?.score,
    match = e?.match || m,
    token = sessionStorage.getItem("token");
  async function post(route, body) {
    try {
      const r = await fetch("/api/matches/" + m.id + "/" + route, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      M(
        r.ok
          ? body.bucket
            ? "Saved for over " + body.over + " · " + body.bucket
            : "Sent"
          : {
              401: "Sign in again",
              409: "Already entered or locked",
              422: "Message blocked",
              429: "Slow down",
              503: "Chat moderation unavailable",
            }[r.status] || "Request failed",
      );
    } catch {
      M("Connection lost");
    }
  }
  return (
    <>
      <button onClick={close}>← All matches</button>
      <section>
        <small>
          {replay ? "HISTORICAL REPLAY" : match.phase + " · DELAYED FEED"}　·　
          {online ? "Connected" : "Connecting…"}
        </small>
        <h2>{m.name}</h2>
        {replay ? (
          <>
            <strong className="score">
              {s?.runs || 0}/{s?.wickets || 0}
            </strong>
            <p>
              {m.teams[0]} chasing {m.target} · {s?.legal || 0} balls used
            </p>
            {s && (
              <p>
                {e.end
                  ? "Replay finished"
                  : "Estimated chase win chance · " +
                    probability(
                      data.weights,
                      s.runs,
                      s.wickets,
                      s.legal,
                      s.target,
                    ).toFixed(1) +
                    "%"}
              </p>
            )}
          </>
        ) : (
          <>
            <h3>{match.score}</h3>
            <p>{match.status}</p>
            {e && <small>Last change {new Date(e.at).toLocaleString()}</small>}
          </>
        )}
        <small>
          {m.date} · {m.venue || m.gender}
        </small>
      </section>
      {!replay && m.details && (
        <>
          {["scorecard", "squad"].map((k) => (
            <button key={k} onClick={() => K(kind === k ? "" : k)}>
              {k}
            </button>
          ))}
          {kind && <Details id={m.id} kind={kind} />}
        </>
      )}
      {replay && (
        <>
          {!e?.end && (e?.over || 0) < 20 && (
            <>
              <h3>Predict over {(e?.over || 0) + 1}</h3>
              {["0-5", "6-10", "11+"].map((bucket) => (
                <button
                  disabled={!online || !token}
                  key={bucket}
                  onClick={() =>
                    post("predictions", {
                      bucket,
                      innings: 2,
                      over: (e?.over || 0) + 1,
                    })
                  }
                >
                  {bucket} runs
                </button>
              ))}
            </>
          )}
          <h3>Match leaderboard</h3>
          {board.length
            ? board.map((u, i) => (
                <p key={i}>
                  {i + 1}. {u.name} · {u.points} pts
                </p>
              ))
            : "No scored entries yet."}
        </>
      )}
      <h3>Room chat</h3>
      {token ? (
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            post("chat", { text: ev.target.elements.note.value });
            ev.target.reset();
          }}
        >
          <input
            name="note"
            required
            maxLength="300"
            aria-label="Message"
            placeholder="Message this room"
          />
          <button>Send</button>
        </form>
      ) : (
        <small>Sign in under Account to participate.</small>
      )}
      <output>{msg}</output>
      {chat.map((x) => (
        <p key={x.id}>
          {x.name} · {x.text}
        </p>
      ))}
      <h3>{replay ? "Over " + (e?.over || 1) : "Score changes"}</h3>
      {events.map((x) => (
        <article key={x.seq}>
          {replay
            ? "#" +
              x.seq +
              " · " +
              x.batter +
              " · " +
              x.runs +
              " runs" +
              (x.out ? " · wicket" : "") +
              " · " +
              x.score.runs +
              "/" +
              x.score.wickets
            : x.match.score + " · " + x.match.status}
        </article>
      ))}
    </>
  );
}
export default function Scores({ selected }) {
  const [mode, S] = useState(
      Number.isInteger(selected) ? "Classics" : "Current",
    ),
    [page, P] = useState(0),
    [search, Q] = useState(""),
    [room, R] = useState(
      selected && typeof selected === "object" ? selected : null,
    ),
    [format, F] = useState("All");
  const d = useLoad(
    "/api/international?fixtures=" +
      Number(mode === "Fixtures") +
      "&offset=" +
      page * 25,
  );
  const classic = mode === "Classics",
    rows = (classic ? d.classics : d.rows)?.filter(
      (m) =>
        m.name.toLowerCase().includes(search.trim().toLowerCase()) &&
        (format === "All" || m.format.startsWith(format)),
    );
  useEffect(() => {
    if (Number.isInteger(selected) && d.classics?.[selected])
      R(d.classics[selected]);
  }, [selected, Boolean(d.classics)]);
  if (room) return <Room m={room} close={() => R(null)} />;
  return (
    <>
      <h2>International cricket</h2>
      <nav>
        {["Current", "Fixtures", "Classics"].map((x) => (
          <button
            key={x}
            aria-pressed={x === mode}
            onClick={() => {
              S(x);
              P(0);
              Q("");
              F("All");
            }}
          >
            {x}
          </button>
        ))}
      </nav>
      {!classic && (
        <p className="provider-status" role="status">
          {d.missing
            ? "CricketData key missing. Set CRICKET_API_KEY in .env and restart. Classics are ready."
            : d.error ||
              (d.connection === "connected"
                ? "CricketData connected · " +
                  d.rows.length +
                  " international matches on this page. Scores may be delayed."
                : "Connecting to CricketData…")}{" "}
          {d.at &&
            (d.error ? "Last saved " : "Updated ") +
              new Date(d.at).toLocaleTimeString()}
          {d.missing && (
            <button
              onClick={() => {
                S("Classics");
                P(0);
              }}
            >
              Explore replays
            </button>
          )}
          {d.error && <button onClick={d.retry}>Retry</button>}
          {d.connection === "connected" && d.until && (
            <small>
              Next refresh after {new Date(d.until).toLocaleTimeString()}
            </small>
          )}
        </p>
      )}
      {classic && (
        <p>
          Recorded T20I chases · Shared replay advances while fans are watching.
        </p>
      )}
      <input
        aria-label="Find team"
        placeholder="Search teams"
        value={search}
        onChange={(e) => Q(e.target.value)}
      />
      <nav>
        {["All", "T20", "ODI", "TEST"].map((x) => (
          <button key={x} aria-pressed={format === x} onClick={() => F(x)}>
            {x}
          </button>
        ))}
      </nav>
      {!rows && !d.error
        ? "Loading…"
        : rows?.length === 0 && !d.missing
          ? "No matching fixtures on this page."
          : ""}
      <div className="fixtures">
        {rows?.map((m) => (
          <button className="fixture" key={m.id} onClick={() => R(m)}>
            <small>
              {m.format} · {m.phase} · {m.gender || m.date?.slice(0, 10)}
            </small>
            <strong>{m.name}</strong>
            {classic
              ? "Target " + m.target + " · " + m.date
              : m.score || m.status}
            <small>{m.venue || "Open match →"}</small>
          </button>
        ))}
      </div>
      {!classic && !d.missing && (
        <>
          <button disabled={!page} onClick={() => P(page - 1)}>
            Previous
          </button>{" "}
          Page {page + 1}{" "}
          <button disabled={page >= 3} onClick={() => P(page + 1)}>
            Next
          </button>
        </>
      )}
    </>
  );
}
