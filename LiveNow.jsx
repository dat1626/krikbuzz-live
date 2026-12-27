import Ground from "./Ground.jsx";
import Centre, { Health } from "./Centre";
import { combine } from "./cricket";
import TeamHistory from "./TeamHistory";
import { change } from "./form";
import React, { useState, useEffect } from "react";
import {
  RefreshCw,
  Radio,
  Search,
  ChevronRight,
  ArrowLeft,
  Star,
  Clock3,
  Pause,
  Play,
} from "lucide-react";
import { Details, useLoad } from "./Scores";
import { results, ResultTile } from "./Results";
import { matchCoverage, record } from "./tracking";
const clock = (t) =>
  new Date(t).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const route = () => location.hash.match(/^#live\/([\w-]+)$/)?.[1] || "";
function stored(key, initial) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? initial;
  } catch {
    return initial;
  }
}
function remember(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
const kindOf = (m) => (m.international ? "International" : "Other cricket");
const nameOf = (m) => m.teams.map((t) => t.name).join(" vs ");
function Status({ m }) {
  return (
    <span className={"phase " + (m.phase === "Live" ? "inplay" : "")}>
      {m.phase === "Live" && <i />}
      {m.phase === "Scheduled" ? "Awaiting score" : m.phase}
    </span>
  );
}
function Teams({ m }) {
  return (
    <div className="duo">
      {m.teams.map((t, i) => (
        <div className="side" key={i}>
          <span>
            {t.name}
            {m.phase === "Live" && t.batting && (
              <sup aria-label="batting">*</sup>
            )}
          </span>
          <b key={t.score}>{t.score || "—"}</b>
        </div>
      ))}
    </div>
  );
}
function Match({ m, open, pinned, pin, index }) {
  return (
    <article
      className={"arena-card " + (m.phase === "Live" ? "prime" : "")}
      style={{ "--delay": Math.min(6, index) * 46 + "ms" }}
    >
      <div className="between">
        <Status m={m} />
        <button
          className="pin"
          aria-label={(pinned ? "Unpin " : "Pin ") + nameOf(m)}
          aria-pressed={pinned}
          onClick={() => pin(m.id)}
        >
          <Star fill={pinned ? "currentColor" : "none"} />
        </button>
      </div>
      <button className="visit" onClick={() => open(m.id)}>
        <Teams m={m} />
        {m.provider && (
          <span className="cm-status">
            {m.fromFeed ? "Public feed" : m.status} · {clock(m.at)}
          </span>
        )}
        <span className="endline">
          <span>{kindOf(m)}</span>
          <b>
            Match centre <ChevronRight />
          </b>
        </span>
      </button>
    </article>
  );
}
function Ticker({ rows }) {
  const [paused, pause] = useState(false);
  const summary = rows.map((m) =>
    m.teams.map((t) => t.name + " " + t.score).join("  /  "),
  );
  if (!summary.length) return null;
  return (
    <div className="wire">
      <button
        aria-label={paused ? "Play score ticker" : "Pause score ticker"}
        onClick={() => pause(!paused)}
      >
        {paused ? <Play /> : <Pause />}
      </button>
      <div aria-hidden="true">
        <div
          style={{
            animationPlayState: paused ? "paused" : "running",
            animationDuration: Math.max(summary.length * 6, 22) + "s",
          }}
        >
          {[0, 1].map((n) => (
            <div key={n}>
              {summary.map((s, i) => (
                <span key={i}>{s}</span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
function MatchView({ m, at, back, history, preview }) {
  const [view, V] = useState("Overview");
  const extra = useLoad(
    !preview && m.phase === "Live" ? "/api/international" : null,
  );
  const cover = matchCoverage(m, extra.rows || []);
  const saved = useLoad(preview ? null : "/api/live/" + m.id + "/history");
  const merged = [
    ...new Map(
      [...(saved.changes || []), ...history].map((x) => [x.at, x]),
    ).values(),
  ]
    .sort((a, b) => a.at - b.at)
    .reduce(record, []);
  const tabs = [
    "Overview",
    "Updates",
    ...(m.international ? ["History"] : []),
    ...(cover?.details ? ["Scorecard", "Squad"] : []),
  ];
  const page = tabs.includes(view) ? view : "Overview";
  return (
    <div className="match-view scene">
      <button className="back" onClick={back}>
        <ArrowLeft /> All matches
      </button>
      <section className="arena-card prime">
        <div className="between">
          <Status m={m} />
          <span>{kindOf(m)}</span>
        </div>
        <div aria-live="polite">
          <Teams m={m} />
        </div>
        <div className="endline">
          <span>Feed time · {clock(at)}</span>
          <span>{m.phase === "Live" ? "* Batting" : "Team totals"}</span>
        </div>
      </section>
      <nav>
        {tabs.map((t) => (
          <button key={t} aria-pressed={page === t} onClick={() => V(t)}>
            {t}
          </button>
        ))}
      </nav>
      <div className="panel scene" key={page}>
        {page === "Overview" ? (
          <>
            {change(merged[0], merged[1]).map((text) => (
              <p key={text}>
                <small>Since the previous recorded score</small>
                <br />
                <strong>{text}</strong>
              </p>
            ))}
            <h3>Innings scores</h3>
            {m.teams.map((t) => (
              <article className="between" key={t.name}>
                <b>{t.name}</b>
                <div>
                  {t.score ? (
                    t.score.split(/\s*&\s*/).map((s, i) => (
                      <div key={i}>
                        Innings {i + 1}　<strong>{s}</strong>
                      </div>
                    ))
                  ) : (
                    <small>No score reported</small>
                  )}
                </div>
              </article>
            ))}
            {cover && (
              <p>
                {cover.venue} · {cover.format} · {cover.status}
              </p>
            )}
            <small>
              {m.phase === "Scheduled"
                ? "This page updates automatically when the feed reports a score."
                : cover?.details
                  ? "Player figures may update separately from team totals."
                  : "The feed currently provides team totals only. Open Updates to see recorded changes."}
            </small>
          </>
        ) : page === "History" ? (
          <TeamHistory match={m} />
        ) : page === "Updates" ? (
          <>
            <h3>Score changes</h3>
            <p>
              <small>
                Snapshots from the feed. Several deliveries can occur between
                updates.
              </small>
            </p>
            {merged.length ? (
              merged.map((h) => (
                <article key={h.at}>
                  <small>{clock(h.at)}</small>
                  <p>
                    {h.teams
                      .filter((t) => t.score)
                      .map((t) => t.name + " " + t.score)
                      .join("  ·  ")}
                  </p>
                </article>
              ))
            ) : (
              <p>Waiting for the first score.</p>
            )}
          </>
        ) : (
          <Details id={cover.id} kind={page.toLowerCase()} />
        )}
      </div>
    </div>
  );
}
export default function LiveNow({ go, preview }) {
  const [showHistory, setShowHistory] = useState(false);
  const [data, set] = useState(null),
    [pending, busy] = useState(false),
    [retry, refresh] = useState(0),
    [kind, K] = useState("All"),
    [query, Q] = useState("");
  useEffect(() => {
    let active = true,
      timer,
      controller;
    async function read() {
      if (controller) return;
      controller = new AbortController();
      busy(true);
      try {
        const res = await fetch("/api/live", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw Error();
        const d = await res.json();
        if (!Array.isArray(d.rows)) throw Error();
        if (active) set(d);
      } catch {
        if (active)
          set((last) =>
            last?.rows?.length
              ? {
                  ...last,
                  stale: true,
                  rows: last.rows.map((m) => ({ ...m, phase: "Last update" })),
                }
              : {
                  rows: [],
                  error: "Unable to reach the score service. Please retry.",
                },
          );
      } finally {
        controller = null;
        if (active) {
          busy(false);
          timer = setTimeout(read, 60000);
        }
      }
    }
    function wake() {
      if (!document.hidden) {
        clearTimeout(timer);
        read();
      }
    }
    read();
    document.addEventListener("visibilitychange", wake);
    return () => {
      active = false;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", wake);
    };
  }, [retry]);
  const [id, select] = useState(route);
  const [pins, setPins] = useState(() => stored("kb.favourites", []));
  const [observed, save] = useState(() => stored("kb.observed", {}));
  useEffect(() => {
    function sync() {
      select(route());
      window.scrollTo(0, 0);
    }
    addEventListener("hashchange", sync);
    return () => removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    if (!data?.at || data.stale || data.error) return;
    save((old) => {
      const all = {};
      for (const m of data.rows)
        all[m.id] = record(old[m.id] || [], { at: data.at, teams: m.teams });
      remember("kb.observed", all);
      return all;
    });
  }, [data]);
  function pin(id) {
    const list = pins.includes(id)
      ? pins.filter((i) => i !== id)
      : [id, ...pins].slice(0, 32);
    setPins(list);
    remember("kb.favourites", list);
  }
  function open(id) {
    location.hash = "live/" + id;
  }
  function back() {
    window.history.replaceState(null, "", location.pathname + location.search);
    select("");
    window.scrollTo(0, 0);
  }
  const desk = useLoad(preview ? null : "/api/desk");
  const matches = combine(data?.rows || [], desk.rows || [], data?.at);
  const [follows, follow] = useState(() => stored("kb.teams", []));
  const favorite = (g) => g.teams.some((t) => follows.includes(t.name));
  const pickTeam = (name) => {
    const list = follows.includes(name)
      ? follows.filter((t) => t !== name)
      : [...follows, name];
    follow(list);
    remember("kb.teams", list);
  };

  const picked = matches.find((m) => m.id === id || m.publicId === id);
  const rows = matches
    .filter(
      (m) =>
        (kind === "All" ||
          (kind === "In play" && m.phase === "Live") ||
          (kind === "My teams" && favorite(m)) ||
          (kind === "Pinned" ? pins.includes(m.id) : kind === kindOf(m))) &&
        nameOf(m).toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(pins.includes(b.id)) - Number(pins.includes(a.id)) ||
        Number(favorite(b)) - Number(favorite(a)) ||
        Number(b.international) - Number(a.international),
    );
  const live = rows.filter((m) => m.phase === "Live");
  const rest = rows.filter((m) => m.phase !== "Live");
  function cards(list) {
    return (
      <div className="arena-grid">
        {list.map((m, i) => (
          <Match
            key={m.id}
            m={m}
            index={i}
            open={open}
            pin={pin}
            pinned={pins.includes(m.id)}
          />
        ))}
      </div>
    );
  }
  const status =
    (desk.at ? "CricketData · " + clock(desk.at) : null) ||
    data?.error ||
    (!data
      ? "Checking scores…"
      : (data.stale ? "Delayed feed · " : "Updated ") + clock(data.at));
  return (
    <div className="arena">
      <div className="arena-head">
        <div>
          <div className="kicker">
            <Radio />
            KRIKBUZZ / SCORE DESK
          </div>
          <h1>
            {id ? "Match centre" : "Live scores"}
            <em>.</em>
          </h1>
        </div>
        <div className="sync">
          <small role="status">{status}</small>
          <button
            className={pending ? "checking" : ""}
            disabled={pending}
            aria-label="Refresh scores"
            onClick={() => {
              desk.retry();
              refresh((n) => n + 1);
            }}
          >
            <RefreshCw />
          </button>
        </div>
      </div>
      {id ? (
        picked?.provider ? (
          <div className="match-view scene">
            <button onClick={back}>
              <ArrowLeft />
              All matches
            </button>
            <section className="arena-card prime">
              <div className="between">
                <Status m={picked} />
                <span>{picked.format || kindOf(picked)}</span>
              </div>
              <Teams m={picked} />
              <div className="endline">
                <span>
                  {picked.fromFeed ? "Public feed" : "CricketData"} ·{" "}
                  {clock(picked.at)}
                </span>
                <span>Delayed scores</span>
              </div>
            </section>
            <div className="cm-quick">
              {picked.teams.map((t) => (
                <button
                  key={t.name}
                  aria-pressed={follows.includes(t.name)}
                  onClick={() => pickTeam(t.name)}
                >
                  {follows.includes(t.name) ? "Following" : "Follow"} {t.name}
                </button>
              ))}
            </div>
            <Centre
              key={picked.id}
              m={picked.provider}
              publicMatch={picked.publicMatch}
              publicTime={data?.at}
            />
          </div>
        ) : picked ? (
          <MatchView
            key={id}
            m={picked}
            preview={preview}
            history={observed[id] || []}
            at={data.at}
            back={back}
          />
        ) : (
          <div className="panel">
            <button onClick={back}>
              <ArrowLeft /> All matches
            </button>
            <p>
              {!data || (!desk.path && !preview)
                ? "Loading match…"
                : data.error || "This match has left the current feed."}
            </p>
          </div>
        )
      ) : (
        <div className="scene">
          <Ticker rows={matches.filter((m) => m.phase !== "Last update")} />
          <div className="filters">
            <nav>
              {[
                "All",
                "In play",
                "International",
                "Other cricket",
                "My teams",
                "Pinned",
              ].map((k) => (
                <button key={k} aria-pressed={kind === k} onClick={() => K(k)}>
                  {k === "Pinned" && <Star />}
                  {k}
                </button>
              ))}
            </nav>
            <label>
              <Search />
              <input
                type="search"
                aria-label="Search teams"
                placeholder="Search teams"
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
            </label>
          </div>
          {!preview && <Health desk={desk} />}
          {kind === "My teams" && (
            <div className="cm-quick">
              {follows.length
                ? follows.map((t) => (
                    <button key={t} onClick={() => pickTeam(t)}>
                      Unfollow {t}
                    </button>
                  ))
                : "Open a CricketData match to follow its teams."}
            </div>
          )}
          {!data && !matches.length ? (
            <div className="skeleton" aria-label="Loading scores" />
          ) : data?.error && !matches.length ? (
            <div className="panel">{data.error}</div>
          ) : (
            <div key={kind}>
              {live.length > 0 && (
                <>
                  <h3>
                    In play <span>{live.length}</span>
                  </h3>
                  {cards(live)}
                </>
              )}
              {!live.length && (
                <p className="quiet">
                  {data?.stale
                    ? "The last known scores are shown below."
                    : kind === "Pinned" && !rows.length
                      ? "Use the star on a match to pin it here."
                      : query || kind !== "All"
                        ? "No live matches for this filter."
                        : "No matches are marked live at the moment."}
                </p>
              )}
              {rest.length > 0 && (
                <>
                  <h3>
                    <Clock3 />
                    {data?.stale ? "Last reported" : "More matches"}{" "}
                    <span>{rest.length}</span>
                  </h3>
                  {cards(rest)}
                </>
              )}
            </div>
          )}
          <div className="between">
            <h3>Recent results</h3>
            <button onClick={() => go("International")}>
              All results <ChevronRight />
            </button>
          </div>
          <div className="arena-grid">
            {[0, 1, 3].map((i) => (
              <ResultTile
                key={i}
                game={results[i]}
                open={() => go("International", i)}
              />
            ))}
          </div>
        </div>
      )}
      {!id && (
        <details
          className="panel"
          onToggle={(e) => setShowHistory(e.currentTarget.open)}
        >
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>
            Compare teams · Form &amp; head to head
          </summary>
          {showHistory && <TeamHistory />}
        </details>
      )}
      {!id&&<details className="panel"><summary style={{cursor:"pointer",fontWeight:700}}>Weather, players &amp; venues</summary><Ground/></details>}<footer>
        Public totals via ESPNcricinfo · CricketData scores and player figures
        refresh separately. Scores may be delayed.
      </footer>
    </div>
  );
}
