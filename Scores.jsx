import React, { useState, useEffect } from "react";

import Result, { results, ResultTile } from "./Results";
export function useLoad(path) {
  const [state, set] = useState({});
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!path) return;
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
export function Details({ id, kind }) {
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
    [chat, C] = useState([]),
    [online, O] = useState(false),
    [msg, M] = useState(""),
    [kind, K] = useState(m.phase === "Result" && m.details ? "scorecard" : "");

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

        if (e.type === "chat") C(e.rows);
        if (e.matchId === m.id && e.seq > n) {
          if (e.seq !== n + 1) return ws.close();
          n = e.seq;
          E((old) => [e, ...old.slice(0, 29)]);
        }
      };
    }
    open();
    return () => {
      done = true;
      clearTimeout(timer);
      ws.close();
    };
  }, [m.id]);
  const e = events[0],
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
          {match.phase + " · DELAYED FEED"}　·　
          {online ? "Connected" : "Connecting…"}
        </small>
        <h2>{m.name}</h2>
        <h3>{match.score}</h3>
        <p>{match.status}</p>
        {e && <small>Last change {new Date(e.at).toLocaleString()}</small>}
        <small>
          {m.date} · {m.venue || m.gender}
        </small>
      </section>
      {m.details && (
        <>
          {["scorecard", "squad"].map((k) => (
            <button key={k} onClick={() => K(kind === k ? "" : k)}>
              {k}
            </button>
          ))}
          {kind && <Details id={m.id} kind={kind} />}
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
      <h3>Score changes</h3>
      {events.map((x) => (
        <article key={x.seq}>
          {x.match.score} · {x.match.status}
        </article>
      ))}
    </>
  );
}
export default function Scores({ selected }) {
  const [mode, S] = useState(selected?.phase ? "Current" : "Results"),
    [page, P] = useState(0),
    [search, Q] = useState(""),
    [room, R] = useState(
      Number.isInteger(selected) ? results[selected] : selected || null,
    ),
    [format, F] = useState("All");
  const d = useLoad(
    mode === "Results"
      ? null
      : "/api/international?fixtures=" +
          Number(mode === "Fixtures") +
          "&offset=" +
          page * 25,
  );
  const classic = mode === "Results",
    rows = (classic ? results : d.rows)?.filter(
      (m) =>
        m.name.toLowerCase().includes(search.trim().toLowerCase()) &&
        (format === "All" || m.format.startsWith(format)),
    );
  if (room?.cards)
    return (
      <Result
        game={room}
        close={() => {
          R(null);
          S("Results");
          window.scrollTo(0, 0);
        }}
      />
    );
  if (room) return <Room m={room} close={() => R(null)} />;
  return (
    <>
      <h2>International cricket</h2>
      <nav>
        {["Results", "Current", "Fixtures"].map((x) => (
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
            ? "CricketData key missing. Set CRICKET_API_KEY in .env and restart. Results are ready."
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
                S("Results");
                P(0);
              }}
            >
              Browse results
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
        <p>Completed T20 internationals · Select a result for both innings.</p>
      )}
      <input
        aria-label="Find team"
        placeholder="Search teams"
        value={search}
        onChange={(e) => Q(e.target.value)}
      />
      <nav>
        {(classic ? [] : ["All", "T20", "ODI", "TEST"]).map((x) => (
          <button key={x} aria-pressed={format === x} onClick={() => F(x)}>
            {x}
          </button>
        ))}
      </nav>
      {!rows && !d.error
        ? "Loading…"
        : rows?.length === 0 && (classic || !d.missing)
          ? "No matching fixtures on this page."
          : ""}
      <div className="fixtures">
        {rows?.map((m) =>
          classic ? (
            <ResultTile
              key={m.id}
              game={m}
              open={() => {
                R(m);
                window.scrollTo(0, 0);
              }}
            />
          ) : (
            <button className="fixture" key={m.id} onClick={() => R(m)}>
              <small>
                {m.format} · {m.phase} · {m.gender || m.date?.slice(0, 10)}
              </small>
              <strong>{m.name}</strong>
              {m.score || m.status}
              <small>{m.venue || "Open match →"}</small>
            </button>
          ),
        )}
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
