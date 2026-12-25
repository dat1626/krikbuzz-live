import React, { useState } from "react";
import { createRoot } from "react-dom/client";
function App() {
  const [signup, toggle] = useState(true),
    [message, set] = useState("");
  async function submit(e) {
    e.preventDefault();
    try {
      const r = await fetch("/api/auth/" + (signup ? "signup" : "login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(e.target))),
      });
      if (!r.ok)
        return set(
          r.status === 409
            ? "Email already registered"
            : "Check your details and try again.",
        );
      const data = await r.json();
      sessionStorage.setItem("token", data.token);
      location.reload();
    } catch {
      set("Connection failed. Please retry.");
    }
  }
  return (
    <form onSubmit={submit}>
      <h1>Krikbuzz Live</h1>
      {signup && (
        <label>
          Name
          <input name="name" required />
        </label>
      )}
      <label>
        Email
        <input type="email" name="email" required />
      </label>
      <label>
        Password
        <input type="password" name="password" minLength={8} required />
      </label>
      <button>{signup ? "Create account" : "Sign in"}</button>
      <button
        type="button"
        onClick={() => {
          toggle(!signup);
          set("");
        }}
      >
        {signup ? "Already registered? Sign in" : "Create an account"}
      </button>
      <output>{message}</output>
    </form>
  );
}
import "./style.css";
const token = sessionStorage.getItem("token");
function Centre() {
  const [balls, B] = useState([]),
    [online, O] = useState(false),
    [board, L] = useState([]),
    [chat, C] = useState([]),
    [tab, T] = useState("Feed"),
    [msg, M] = useState(""),
    [past, P] = useState(null);
  React.useEffect(() => {
    let stop = false,
      ws,
      n = 0;
    async function connect() {
      try {
        if (!n) {
          const { matches } = await (await fetch("/api/matches")).json();
          const history = await (
            await fetch(
              "/api/matches/demo/balls?since=" +
                Math.max(0, matches[0].last_seq - 250),
            )
          ).json();
          B(history.balls);
          n = history.balls.at(-1)?.seq || 0;
        }
        ws = new WebSocket(
          location.origin.replace("http", "ws") + "/ws?matchId=demo&since=" + n,
        );
        ws.onopen = () => O(true);
        ws.onclose = () => {
          O(false);
          if (!stop) setTimeout(() => !stop && connect(), 1200);
        };
        ws.onmessage = ({ data }) => {
          const b = JSON.parse(data);
          if (b.type === "ball" && b.seq > n) {
            if (b.seq !== n + 1) return ws.close();
            n = b.seq;
            B((a) => [...a.slice(-499), b]);
          }
          if (b.type === "commentary")
            B((a) =>
              a.map((x) => (x.seq === b.seq ? { ...x, line: b.line } : x)),
            );
          if (b.type === "chat") C(b.rows);
          if (b.type === "board") L(b.rows);
        };
      } catch {
        if (!stop) setTimeout(() => !stop && connect(), 2000);
      }
    }
    connect();
    return () => {
      stop = true;
      ws?.close();
    };
  }, []);
  async function post(path, data) {
    M("Sending…");
    try {
      const r = await fetch("/api/matches/demo/" + path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify(data),
      });
      if (!r.ok)
        return M(
          {
            401: "Please sign in again.",
            409: "Already entered or over locked.",
            422: "Message blocked.",
            429: "Please wait before sending again.",
            503: "AI moderation offline. Chat paused.",
          }[r.status] || "Request failed.",
        );
      const v = await r.json();
      M(
        v.answer
          ? v.answer + " · Through delivery #" + v.seq
          : v.bucket
            ? "Prediction saved · " + v.bucket
            : "Sent",
      );
    } catch {
      M("Connection failed. Retry.");
    }
  }
  const latest = balls.at(-1),
    current = balls.find((b) => b.seq === past) || latest;
  if (!latest) return <p role="status">Connecting to the demo match…</p>;
  const s = current.score,
    live = latest.score;
  return (
    <main>
      <header>
        <strong>◉ Krikbuzz Live</strong>
        <small>{online ? "● Connected" : "Reconnecting…"}</small>
        {token && (
          <button
            onClick={() => {
              sessionStorage.clear();
              location.reload();
            }}
          >
            Sign out
          </button>
        )}
      </header>
      <section>
        <small>
          SIMULATED T20　/　INNINGS {s.innings}　/　{past ? "REPLAY" : "LIVE"}
        </small>
        <h2>
          {s.team} <span>vs {s.team === "Pune" ? "Nagpur" : "Pune"}</span>
        </h2>
        <strong className="score">
          {s.runs}/{s.wickets}
        </strong>
        　{s.display} overs　·　RR {s.rate}
        {!!s.target && (
          <p>
            Target {s.target} · {Math.max(0, s.target - s.runs)} needed off{" "}
            {120 - s.legal}
          </p>
        )}
        <p>
          {s.recent.map((m, i) => (
            <b key={i} className={"m" + m}>
              {m}
            </b>
          ))}
        </p>
        {s.players
          .filter((p, i) => !p.out && (i === s.a || i === s.b))
          .map((p) => (
            <span key={p.name}>
              {p.name} {p.r} ({p.b})　
            </span>
          ))}
        <label>
          Match timeline · #{current.seq}
          <input
            type="range"
            min={balls[0].seq}
            max={latest.seq}
            value={current.seq}
            onChange={(e) => P(+e.target.value)}
          />
        </label>
        {past && <button onClick={() => P(null)}>Return live</button>}
      </section>
      <nav>
        {["Feed", "Predict", "Ranks", "Chat", "Ask", "Account"].map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              T(t);
              M("");
              P(null);
            }}
          >
            {t}
          </button>
        ))}
      </nav>
      {tab === "Feed" ? (
        <>
          <small>
            Runs per completed over　
            {s.overs.join(" · ") || "First over in progress"}
          </small>
          {balls
            .filter((b) => b.seq <= current.seq)
            .slice(-25)
            .reverse()
            .map((b) => (
              <article key={b.seq}>
                <b className={"m" + b.mark}>{b.mark}</b>
                {b.line?.text || b.batter + " facing"}
                <small>
                  {" "}
                  #{b.seq} · {b.score.runs}/{b.score.wickets} ·{" "}
                  {b.line?.source || "Pending"}
                </small>
              </article>
            ))}
        </>
      ) : tab === "Ranks" ? (
        board.length ? (
          board.map((p, i) => (
            <article key={i}>
              {i + 1}. {p.name}　{p.points} pts
            </article>
          ))
        ) : (
          <p>No scored predictions yet.</p>
        )
      ) : !token ? (
        <App />
      ) : tab === "Account" ? (
        <p>Signed in as a match participant.</p>
      ) : tab === "Predict" ? (
        <>
          <h2>Live · Over {latest.over + 1}</h2>
          {["0-5", "6-10", "11+"].map((bucket) => (
            <button
              key={bucket}
              disabled={live.end || latest.over >= 20 || !online}
              onClick={() =>
                post("predictions", {
                  innings: live.innings,
                  over: latest.over + 1,
                  bucket,
                })
              }
            >
              {bucket} runs
            </button>
          ))}
        </>
      ) : (
        <>
          <form
            key={tab}
            onSubmit={(e) => {
              e.preventDefault();
              post(tab.toLowerCase(), {
                [tab === "Ask" ? "question" : "text"]:
                  e.target.elements.body.value,
              });
              e.target.reset();
            }}
          >
            <label>
              {tab === "Ask" ? "Ask about the live innings" : "Message fans"}
              <input
                name="body"
                required
                maxLength="300"
                placeholder={
                  tab === "Ask" ? "Who is the top scorer?" : "Your message"
                }
              />
            </label>
            <button>Send</button>
          </form>
          {tab === "Chat" &&
            chat
              .slice()
              .reverse()
              .map((m) => (
                <article key={m.id}>
                  {m.name} · {m.text}
                </article>
              ))}
        </>
      )}
      <output>{msg}</output>
    </main>
  );
}
createRoot(document.getElementById("root")).render(<Centre />);
