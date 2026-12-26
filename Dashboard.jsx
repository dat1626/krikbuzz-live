import LiveNow from "./LiveNow";
import React, { useState, useRef } from "react";
import {
  Activity,
  Clock3,
  ChevronDown,
  Sun,
  Moon,
  Radio,
  Globe2,
  ChartNoAxesCombined,
  MessageCircle,
  BookOpen,
  UserRound,
  ChevronRight,
  ChevronLeft,
  Send,
  Sparkles,
  Target,
  Trophy,
  Flame,
  PlayCircle,
  Users,
} from "lucide-react";
import data from "./archive.json";
import { probability } from "./insights";
import { useLoad } from "./Scores.jsx";
import { results, ResultTile } from "./Results";
import Lab from "./Lab";
function localPeriod() {
  const h = new Date().getHours();
  return h < 5 || h >= 20
    ? "Night"
    : h < 12
      ? "Morning"
      : h < 17
        ? "Afternoon"
        : "Evening";
}
function Daylight() {
  const [period, setPeriod] = useState(localPeriod);
  const [choice, setChoice] = useState("Auto");
  const active = choice === "Auto" ? period : choice;
  React.useEffect(() => {
    const update = () => setPeriod(localPeriod());
    const timer = setInterval(update, 30000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  React.useLayoutEffect(() => {
    document.documentElement.dataset.period = active;
  }, [active]);
  return (
    <label className="daylight" title="Preview time of day">
      <Clock3 aria-hidden="true" />
      <span>{active}</span>
      <ChevronDown aria-hidden="true" />
      <select
        aria-label="Time of day"
        value={choice}
        onChange={(e) => setChoice(e.target.value)}
      >
        <option value="Auto">Auto · local time</option>
        {["Morning", "Afternoon", "Evening", "Night", "Off"].map((value) => (
          <option key={value}>{value}</option>
        ))}
      </select>
    </label>
  );
}
function ThemeSwitch() {
  const [night, setNight] = useState(
    () => document.documentElement.dataset.theme === "night",
  );
  function toggle() {
    const theme = night ? "day" : "night";
    document.documentElement.dataset.theme = theme;
    setNight(!night);
    try {
      localStorage.setItem("krikbuzz.theme", theme);
    } catch {
      // Private browsing may only support switching for this page.
    }
  }
  return (
    <button
      className="theme-switch"
      role="switch"
      aria-label="Night mode"
      aria-checked={night}
      title={night ? "Switch to day mode" : "Switch to night mode"}
      onClick={toggle}
    >
      <Sun aria-hidden="true" />
      <Moon aria-hidden="true" />
    </button>
  );
}

const menu = [
  ["Live", "Live", Radio],
  ["Feed", "Demo", Activity],
  ["International", "Matches", Globe2],
  ["What if", "Analysis", ChartNoAxesCombined],
  ["Chat", "Chat", MessageCircle],
  ["Tutor", "Tutor", BookOpen],
];
function Strip({ open }) {
  const rail = useRef();
  const matches = useLoad("/api/international");
  const live = (matches.rows || [])
    .filter((m) => m.phase === "Live")
    .slice(0, 6);
  return (
    <div className="rail">
      <button
        aria-label="Previous matches"
        onClick={() => rail.current.scrollBy({ left: -310 })}
      >
        <ChevronLeft />
      </button>
      <div ref={rail}>
        {live.map((m) => (
          <button className="live-card" key={m.id} onClick={() => open(m)}>
            <small>
              <Radio /> {matches.error ? "CACHED" : "LIVE · DELAYED"} ·{" "}
              {m.format}{" "}
              <time>
                {new Date(matches.at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
            </small>
            <strong>{m.name}</strong>
            <span>{m.score || m.status}</span>
          </button>
        ))}
        {[0, 7, 3, 1, 4, 8, 10, 15].map((i) => (
          <ResultTile key={i} game={results[i]} open={() => open(i)} />
        ))}
      </div>
      <button
        aria-label="Next matches"
        onClick={() => rail.current.scrollBy({ left: 310 })}
      >
        <ChevronRight />
      </button>
    </div>
  );
}
function Pulse({ s }) {
  const [pick, set] = useState(null);
  const list = [...s.overs, ...(s.legal % 6 || s.overRuns ? [s.overRuns] : [])];
  const idx = pick !== null && pick < list.length ? pick : list.length - 1;
  return (
    <div className="panel">
      <h3>
        <Activity />
        Match pulse
      </h3>
      <small>
        {idx < 0
          ? "Waiting for play"
          : "Over " +
            (idx + 1) +
            " · " +
            list[idx] +
            " runs" +
            (idx === s.overs.length ? " so far" : "")}
      </small>
      <div className="plot">
        {list.map((n, i) => (
          <button
            key={i}
            onMouseEnter={() => set(i)}
            onClick={() => set(i)}
            onFocus={() => set(i)}
            aria-label={"Over " + (i + 1) + " " + n + " runs"}
            aria-pressed={idx === i}
            style={{
              height: Math.max(4, (n * 95) / Math.max(12, ...list)) + "%",
            }}
          />
        ))}
      </div>
      <div className="between">
        <small>Over 1</small>
        <small>Over {list.length || 1}</small>
      </div>
      {s.target > 0 && (
        <p>
          Chase estimate{" "}
          <strong>
            {probability(
              data.weights,
              s.runs,
              s.wickets,
              s.legal,
              s.target,
            ).toFixed(1)}
            %
          </strong>
        </p>
      )}
    </div>
  );
}
export default function Dashboard({
  balls,
  board,
  chat,
  online,
  tab,
  T,
  past,
  P,
  msg,
  M,
  post,
  token,
  Login,
  preview,
}) {
  const [selected, select] = useState(null),
    [view, V] = useState("Commentary"),
    [ask, A] = useState(""),
    [channel, H] = useState("");
  const latest = balls.at(-1),
    current = balls.find((b) => b.seq === past) || latest;
  const s = current.score,
    l = latest.score,
    liveTab = ["Feed", "Predict", "Ranks", "Ask"].includes(tab);
  function go(t, i = null) {
    const hash = window.location.hash;
    if (
      hash.startsWith("#live/") ||
      (hash === "#tutor" && t !== "Tutor") ||
      (hash === "#ind-sl-2026-12-24" && i !== 0)
    ) {
      history.replaceState(null, "", location.pathname + location.search);
      if (hash.startsWith("#live/") && t === "Live")
        window.dispatchEvent(new Event("hashchange"));
    }
    select(i);
    T(t);
    M("");
    P(null);
    window.scrollTo(0, 0);
  }
  React.useEffect(() => {
    function openLink() {
      const hash = window.location.hash;
      if (hash === "#tutor") go("Tutor");
      else if (hash.startsWith("#live/")) T("Live");
      else if (hash === "#ind-sl-2026-12-24") go("International", 0);
    }
    openLink();
    window.addEventListener("hashchange", openLink);
    return () => window.removeEventListener("hashchange", openLink);
  }, []);
  function submit(path, payload) {
    if (!token) return go("Account");
    H(path);
    post(path, payload);
  }
  const reply = (path) => channel === path && msg && <output>{msg}</output>;
  const [previous, showPrevious] = useState(false);
  const canReview = current.over > 1 && view === "Commentary";
  const shownOver = current.over - Number(previous && canReview);
  const feed = balls.filter(
    (b) =>
      b.seq <= current.seq &&
      b.over === shownOver &&
      b.score.cycle === s.cycle &&
      b.innings === s.innings,
  );
  const askBox = (
    <div className="panel assistant">
      <h3>
        <Sparkles />
        Ask the match
      </h3>
      <small>
        {preview
          ? "Local answers · demo innings"
          : "Live innings · verified stats"}
      </small>
      {[
        "Who is the top scorer?",
        "What is the run rate?",
        "How many wickets?",
      ].map((q) => (
        <button
          className="chip"
          key={q}
          onClick={() => submit("ask", { question: q })}
        >
          {q}
        </button>
      ))}
      {reply("ask")}
      <form
        className="compose"
        onSubmit={(e) => {
          e.preventDefault();
          submit("ask", { question: ask });
          A("");
        }}
      >
        <input
          required
          value={ask}
          onChange={(e) => A(e.target.value)}
          placeholder="Ask about the match"
          aria-label="Ask about the match"
        />
        <button aria-label="Send question">
          <Send />
        </button>
      </form>
    </div>
  );
  const rank = (
    <div className="panel">
      <h3>
        <Trophy />
        Leaderboard
      </h3>
      {board.length ? (
        board.map((p, i) => (
          <article className="between" key={i}>
            {i + 1}. {p.name}
            <strong>{p.points} pts</strong>
          </article>
        ))
      ) : (
        <small>Scores appear after the first prediction is settled.</small>
      )}
    </div>
  );
  return (
    <>
      <header>
        <div className="bound">
          <button className="brand" onClick={() => go("Live")}>
            <i>
              <Activity />
            </i>
            Krikbuzz <em>Live</em>
          </button>
          <nav>
            {menu.map(([k, label, Icon]) => (
              <button
                key={k}
                aria-pressed={
                  tab === k ||
                  (k === "What if" && ["Forecast", "Duels"].includes(tab))
                }
                onClick={() => go(k)}
              >
                <Icon />
                {label}
              </button>
            ))}
          </nav>
          <div className="actions">
            <Daylight />
            <ThemeSwitch />
            <button
              className="profile"
              onClick={() => go("Account")}
              aria-label="Account"
            >
              <UserRound />
              <span>{preview ? "Guest" : token ? "Account" : "Sign in"}</span>
            </button>
          </div>
        </div>
      </header>
      <main className="bound scene" key={tab}>
        {tab === "Live" ? (
          <LiveNow go={go} preview={preview} />
        ) : liveTab ? (
          <>
            <Strip open={(i) => go("International", i)} />
            <section className="scoreboard" aria-label="Scoreboard">
              <div className="light-band" aria-hidden="true">
                <i />
                <i />
                <i />
              </div>
              <div>
                <small>
                  <i className="badge">
                    {past ? "REPLAY" : online ? "LIVE" : "RECONNECTING"}
                  </i>{" "}
                  Simulated T20 · Innings {s.innings}
                </small>
                <h1>
                  {s.team} <span>vs</span>{" "}
                  {s.team === "Pune" ? "Nagpur" : "Pune"}
                </h1>
              </div>
              <div className="scoreline" aria-live="polite" aria-atomic="true">
                <strong key={current.seq}>
                  {s.runs}/{s.wickets}
                </strong>
                <div>
                  <span>{s.display} overs</span>
                  <small>CRR {s.rate}</small>
                </div>
              </div>
              {s.target > 0 && (
                <p>
                  {s.runs >= s.target
                    ? "Target reached"
                    : s.end
                      ? "Chase finished"
                      : Math.max(0, s.target - s.runs) +
                        " needed off " +
                        (120 - s.legal) +
                        " balls"}{" "}
                  · Target {s.target}
                </p>
              )}
            </section>
            <div className="columns">
              <aside>
                <div className="panel">
                  <h3>
                    <Users />
                    At the crease
                  </h3>
                  {s.players.map(
                    (p, i) =>
                      !p.out &&
                      (i === s.a || i === s.b) && (
                        <article className="batter" key={i}>
                          <strong>
                            {p.name}
                            {i === s.a ? " *" : ""}
                          </strong>
                          <strong>
                            {p.r} <small>({p.b})</small>
                          </strong>
                        </article>
                      ),
                  )}
                </div>
                <Pulse s={s} />
                {rank}
              </aside>
              <div className="panel centre">
                <nav>
                  {["Commentary", "Scorecard", "Timeline"].map((k) => (
                    <button
                      aria-pressed={view === k}
                      key={k}
                      onClick={() => {
                        V(k);
                        showPrevious(false);
                      }}
                    >
                      {k}
                    </button>
                  ))}
                </nav>
                {(past || view === "Timeline") && (
                  <label>
                    Delivery #{current.seq}
                    <input
                      type="range"
                      min={balls[0].seq}
                      max={latest.seq}
                      value={current.seq}
                      onChange={(e) => P(+e.target.value)}
                    />
                    {past && (
                      <button onClick={() => P(null)}>Return live</button>
                    )}
                  </label>
                )}
                {view === "Scorecard" ? (
                  <table>
                    <thead>
                      <tr>
                        <th>Batter</th>
                        <th>R</th>
                        <th>B</th>
                        <th>SR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.players.map((p) => (
                        <tr key={p.name}>
                          <td>
                            {p.name}
                            {p.out ? " · out" : ""}
                          </td>
                          <td>{p.r}</td>
                          <td>{p.b}</td>
                          <td>{p.b ? ((100 * p.r) / p.b).toFixed(1) : "–"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <>
                    <div className="over-bar">
                      <strong>
                        Over {shownOver} ·{" "}
                        {feed.reduce((n, b) => n + b.runs, 0)} runs
                      </strong>
                      {canReview && (
                        <button
                          className="switch-over"
                          aria-pressed={previous}
                          onClick={() => showPrevious(!previous)}
                        >
                          {previous ? (
                            <>
                              <Radio /> Latest over
                            </>
                          ) : (
                            <>
                              <ChevronLeft /> Last over
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    {feed.reverse().map((b) => (
                      <article className="ball" key={b.seq}>
                        <small>{b.score.display}</small>
                        <b className={"m" + b.mark}>{b.mark}</b>
                        <div>
                          <strong>{b.batter}</strong>
                          <p>{b.line?.text || "Delivery recorded"}</p>
                        </div>
                        <small>
                          {b.score.runs}/{b.score.wickets}
                        </small>
                      </article>
                    ))}
                  </>
                )}
              </div>
              <aside>
                <div className="panel picks">
                  <h3>
                    <Target />
                    Predict the over
                  </h3>
                  <p>
                    {latest.over < 20 && !l.end
                      ? "Runs in over " + (latest.over + 1) + "?"
                      : "Waiting for the next innings"}
                  </p>
                  <div className="between">
                    {["0-5", "6-10", "11+"].map((bucket) => (
                      <button
                        disabled={!online || l.end || latest.over >= 20}
                        key={bucket}
                        onClick={() =>
                          submit("predictions", {
                            innings: l.innings,
                            over: latest.over + 1,
                            bucket,
                          })
                        }
                      >
                        {bucket}
                      </button>
                    ))}
                  </div>
                  <small>Exact +10 pts　·　Adjacent +3 pts</small>
                  {reply("predictions")}
                </div>
                {askBox}
                <button className="chatlink" onClick={() => go("Chat")}>
                  <MessageCircle />
                  Join fan chat
                </button>
              </aside>
            </div>
          </>
        ) : (
          <div className="panel tools">
            {tab === "Account" ? (
              token ? (
                <>
                  <h2>{preview ? "Guest session" : "Your account"}</h2>
                  <button
                    onClick={() => {
                      if (!preview) sessionStorage.removeItem("token");
                      location.reload();
                    }}
                  >
                    {preview ? "Reset demo" : "Sign out"}
                  </button>
                </>
              ) : (
                <Login />
              )
            ) : tab === "Chat" ? (
              <>
                <h2>Fan chat</h2>
                <form
                  className="compose"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submit("chat", { text: e.target.body.value });
                    e.target.reset();
                  }}
                >
                  <input
                    name="body"
                    required
                    maxLength="300"
                    placeholder="Message fans"
                  />
                  <button>Send</button>
                </form>
                {reply("chat")}
                {chat
                  .slice()
                  .reverse()
                  .map((m) => (
                    <article key={m.id}>
                      {m.name} · {m.text}
                    </article>
                  ))}
              </>
            ) : (
              <>
                {["What if", "Duels", "Forecast"].includes(tab) && (
                  <nav>
                    {["What if", "Duels", "Forecast"].map((k) => (
                      <button
                        key={k}
                        aria-pressed={k === tab}
                        onClick={() => go(k)}
                      >
                        {k}
                      </button>
                    ))}
                  </nav>
                )}
                <Lab tab={tab} s={s} selected={selected} />
              </>
            )}
          </div>
        )}
        {preview && tab !== "Live" && (
          <footer>
            Private preview · Demo predictions and chat stay in this tab.
          </footer>
        )}
      </main>
    </>
  );
}
