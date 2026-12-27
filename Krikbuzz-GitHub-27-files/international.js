import { phase, cleanName, question } from "./cricket.js";
import { meter } from "./meter.js";
import { choose } from "./ai.js";
import { normalize } from "./extras.js";
import archive from "./archive.json" with { type: "json" };
export function listings(rows) {
  return rows.flatMap((m) => {
    if (
      !m ||
      !Array.isArray(m.teams) ||
      m.teams.length !== 2 ||
      !m.teams.every((t) => typeof t === "string" && t.trim()) ||
      !/^[-\w]{1,80}$/.test(m.id || "")
    )
      return [];
    const score = (Array.isArray(m.score) ? m.score : []).filter(
      (x) =>
        x &&
        typeof x.inning === "string" &&
        x.inning.trim() &&
        [x.r, x.w, x.o].every(
          (v) => typeof v === "number" && Number.isFinite(v) && v >= 0,
        ),
    );
    const innings = score.map(({ inning, r, w, o }) => ({
      inning: cleanName(inning, m.teams),
      r,
      w,
      o,
    }));
    const item = normalize([{ ...m, score: innings }])[0];
    return [
      {
        name: m.teams.join(" vs "),
        international: !!item,
        status: String(m.status || ""),
        innings,
        score: innings
          .map((x) => x.inning + " " + x.r + "/" + x.w + " (" + x.o + ")")
          .join(" · "),
        id: "intl-" + m.id,
        teams: m.teams,
        format: String(m.matchType || "").toUpperCase(),
        venue: String(m.venue || ""),
        date: String(m.dateTimeGMT || m.date || ""),
        phase: phase(m),
        details: m.fantasyEnabled !== false,
      },
    ];
  });
}
export function detail(kind, d) {
  if (kind === "match_squad")
    return d.map((t) => ({
      name: t.teamName,
      players: t.players.map((p) => [p.name, p.role]),
    }));
  return d.scorecard.map((i) => ({
    name: i.inning,
    bat: (i.batting || []).map((p) => [
      p.batsman.name,
      p.r,
      p.b,
      p["4s"],
      p["6s"],
      p.sr,
    ]),
    bowl: (i.bowling || []).map((p) => [p.bowler.name, p.o, p.m, p.r, p.w]),
  }));
}
export function provider(key, request = fetch, usage = null) {
  key = key?.trim();
  const cached = new Map(),
    waiting = new Map();
  let day = "",
    hits = 0;
  async function get(endpoint, id = "", offset = 0) {
    const k = [endpoint, id, offset].join("/");
    const old = cached.get(k);
    if (!key) return { missing: true, rows: [] };
    if (old?.until > Date.now()) return old;
    if (waiting.has(k)) return waiting.get(k);
    const today = new Date().toISOString().slice(0, 10);
    if (today !== day) {
      day = today;
      hits = 0;
    }
    if (!usage && ++hits > Number(process.env.CRICKET_DAILY_BUDGET || 90))
      return {
        ...old,
        error: "Daily request budget reached",
        rows: old?.rows || [],
      };
    let failure =
      "CricketData unavailable. Check connectivity or provider coverage.";
    const task = (async () => {
      const reserved = usage ? await usage.reserve(endpoint) : null;
      if (usage && !reserved)
        return {
          ...old,
          rows: old?.rows || [],
          error: "Daily request budget reached for this category.",
        };
      try {
        const url = new URL("https://api.cricapi.com/v1/" + endpoint);
        url.search = new URLSearchParams({
          apikey: key,
          offset,
          ...(id ? { id } : {}),
        });
        const response = await request(url, {
          signal: AbortSignal.timeout(9000),
          redirect: "error",
        });
        const j = await response.json().catch(() => null);
        if (!response.ok || j?.status !== "success") {
          // Provider errors may echo the key. Only expose fixed descriptions.
          const reason = String(j?.reason || "");
          if (response.status === 429 || /quota|limit|credits/i.test(reason))
            failure = "CricketData request limit reached. Check your quota.";
          else if (
            response.status === 401 ||
            /invalid.*key|key.*invalid|key.*expired/i.test(reason)
          )
            failure =
              "CricketData rejected the key. Check CRICKET_API_KEY and restart the server.";
          else if (response.status === 403)
            failure =
              "CricketData denied access. Check your key and plan coverage.";
          throw Error();
        }
        const all = id ? detail(endpoint, j.data) : listings(j.data);
        const rows = id ? all : all.filter((m) => m.international);
        const at = Date.now();
        const value = {
          rows,
          ...(!id
            ? {
                all,
                total: Number(j.info?.totalRows) || 0,
                count: j.data.length,
              }
            : {}),
          at,
          until:
            at +
            (endpoint === "currentMatches"
              ? Math.max(
                  60,
                  Number(process.env.CRICKET_REFRESH_SECONDS) || 1200,
                )
              : endpoint === "match_scorecard"
                ? 600
                : 3600) *
              1000,
        };
        if (usage) await usage.finish(reserved, !value.error);
        cached.set(k, value);
        return value;
      } catch {
        const value = {
          ...old,
          rows: old?.rows || [],
          error: failure,
          until: Date.now() + 120000,
        };
        if (usage) await usage.finish(reserved, !value.error);
        cached.set(k, value);
        return value;
      }
    })();
    waiting.set(k, task);
    try {
      return await task;
    } finally {
      waiting.delete(k);
    }
  }
  get.inspect = () =>
    [...cached.values()].filter((x) => x.until > Date.now() && !x.error).length;
  return get;
}
export const classics = archive.games.map(
  ([date, a, b, target, events, gender], i) => ({
    id: "classic-" + i,
    name: a + " vs " + b,
    teams: [a, b],
    date,
    gender,
    target,
    phase: "Replay",
    format: "T20I",
    events,
  }),
);
export function replay(g, index) {
  const [r, w, b, batter, runs, out, legal] = g.events[index];
  return {
    type: "ball",
    matchId: g.id,
    seq: index + 1,
    batter,
    runs,
    out,
    legal,
    over: Math.floor(b / 6) + 1,
    innings: 2,
    score: {
      runs: r + runs,
      wickets: w + out,
      legal: b + legal,
      target: g.target,
    },
    end: index + 1 === g.events.length,
  };
}
export async function international(app, q, emit, send) {
  const usage = await meter(q);
  const get = provider(process.env.CRICKET_API_KEY, fetch, usage),
    known = new Map(),
    active = new Map();
  await q(
    "create table if not exists intl_events(room text,seq int,event jsonb,primary key(room,seq))",
  );
  await q(
    "create table if not exists replay_picks(room text,uid int,ov int,bucket text,points int,primary key(room,uid,ov))",
  );
  const history = async (id, n) =>
    (
      await q(
        "select event from intl_events where room=$1 and seq>$2 order by seq",
        id,
        n,
      )
    ).map((r) => r.event);
  const latest = async (id) =>
    (
      await q(
        "select event from intl_events where room=$1 order by seq desc limit 1",
        id,
      )
    )[0]?.event;
  const board = (id) =>
    q(
      "select name,sum(points)::int points from replay_picks join users on uid=users.id where room=$1 and points is not null group by name,uid order by points desc,uid limit 50",
      id,
    );
  const locks = new Map();
  function serial(id, fn) {
    const task = (locks.get(id) || Promise.resolve()).then(fn);
    locks.set(
      id,
      task.catch(() => {}),
    );
    return task;
  }
  const save = async (e) => {
    await q(
      "insert into intl_events values($1,$2,$3)",
      e.matchId,
      e.seq,
      JSON.stringify(e),
    );
    emit(e, e.matchId);
  };
  async function catalog(endpoint = "currentMatches", offset = 0) {
    const result = await get(endpoint, "", offset);
    for (const m of result.all || result.rows)
      await serial(m.id, async () => {
        if (endpoint === "matches" && known.has(m.id)) return;
        if ((known.get(m.id)?.at || 0) >= result.at) return;
        m.at = result.at;
        known.set(m.id, m);
        const prev = await latest(m.id);
        if (
          !prev ||
          !prev.match.innings ||
          prev.match.score !== m.score ||
          prev.match.status !== m.status ||
          prev.match.phase !== m.phase
        )
          await save({
            type: "snapshot",
            matchId: m.id,
            seq: (prev?.seq || 0) + 1,
            match: m,
            at: result.at,
          });
      });
    return result;
  }
  app.get("/api/international", async (req, res) => {
    const offset = Number(req.query.offset || 0);
    if (![0, 25, 50, 75].includes(offset)) return res.sendStatus(400);
    const list = await catalog(
      req.query.fixtures === "1" ? "matches" : "currentMatches",
      offset,
    );
    res.json({
      rows: list.rows,
      at: list.at,
      until: list.until,
      error: list.error,
      missing: list.missing,
      connection: list.missing
        ? "missing"
        : list.error
          ? list.at
            ? "stale"
            : "error"
          : "connected",
      classics: classics.map(({ events, ...m }) => m),
    });
  });

  app.get("/api/desk", async (req, res) => {
    const first = await catalog();
    const pages = [first];
    if (!first.error && !first.missing) {
      for (let offset = 25; offset < 100; offset += 25) {
        if (first.total ? offset >= first.total : pages.at(-1).count < 25)
          break;
        const next = await catalog("currentMatches", offset);
        pages.push(next);
        if (next.error) break;
      }
    }
    const rows = [
      ...new Map(
        pages.flatMap((p) =>
          (p.all || []).map((m) => [
            m.id,
            p.error ? { ...m, phase: "Last update" } : m,
          ]),
        ),
      ).values(),
    ];
    res.json({
      rows,
      at: first.at,
      until: first.until,
      missing: first.missing,
      error: pages.find((p) => p.error)?.error,
      pages: pages.length,
    });
  });
  app.get("/api/desk/usage", async (req, res) =>
    res.json({ ...(await usage.read()), cached: get.inspect() }),
  );
  async function ask(req, res) {
    const m = known.get(req.params.id),
      text = req.body?.question;
    if (!m) return res.sendStatus(404);
    if (typeof text !== "string" || !text.trim() || text.length > 250)
      return res.sendStatus(400);
    const card =
      m.details && m.score && !/venue|status|toss/i.test(text)
        ? await get("match_scorecard", m.id.slice(5))
        : { rows: [] };
    const intent = await choose(
      "Classify only direct questions about the selected match or leaders across available innings. For unsupported requests choose unknown.",
      { text },
      ["bat", "bowl", "venue", "status", "boundary", "score", "unknown"],
    );
    res.json({
      answer: question(text, m, card.rows, intent),
      ai: !!intent,
      at: card.at,
      error: card.error,
    });
  }
  app.post("/api/international/:id/ask", ask);
  app.get("/api/international/:id/:kind", async (req, res) => {
    const { id, kind } = req.params;
    if (!known.has(id) || !["scorecard", "squad"].includes(kind))
      return res.sendStatus(404);
    const data = await get("match_" + kind, id.slice(5));
    res.json(
      kind === "squad"
        ? data
        : {
            ...data,
            rows: data.rows.map((i, index) => ({
              ...i,
              name:
                cleanName(i.name, known.get(id).teams) ||
                "Innings " + (index + 1),
            })),
          },
    );
  });
  const find = (id) => classics.find((g) => g.id === id) || known.get(id);
  const root = "/api/matches/:id";
  app.get(root + "/balls", async (req, res, next) => {
    const id = req.params.id;
    if (!find(id)) return next();
    const n = Number(req.query.since || 0);
    if (!Number.isSafeInteger(n) || n < 0) return res.sendStatus(400);
    const events = await history(id, n);
    res.json({
      balls: events.filter((e) => e.type === "ball"),
      snapshots: events.filter((e) => e.type === "snapshot"),
    });
  });
  app.get(root + "/leaderboard", async (req, res, next) =>
    find(req.params.id)
      ? res.json({ leaderboard: await board(req.params.id) })
      : next(),
  );
  async function advance(g) {
    const prev = await latest(g.id);
    if (prev?.end) return;
    const e = replay(g, prev?.seq || 0);
    if (e.legal && e.score.legal % 6 === 0) {
      const first = g.events.find((x) => Math.floor(x[2] / 6) + 1 === e.over);
      const runs = e.score.runs - first[0],
        i = runs <= 5 ? 0 : runs <= 10 ? 1 : 2;
      await q(
        "update replay_picks set points=case abs((case bucket when '0-5' then 0 when '6-10' then 1 else 2 end)-$1::int) when 0 then 10 when 1 then 3 else 0 end where room=$2 and ov=$3 and points is null",
        i,
        g.id,
        e.over,
      );
      emit({ type: "board", rows: await board(g.id) }, g.id);
    }
    await save(e);
  }
  setInterval(() => {
    for (const g of classics)
      if (active.get(g.id)) serial(g.id, () => advance(g)).catch(console.error);
  }, 2800);
  setInterval(() => {
    if ([...active].some(([id, n]) => n && known.has(id)))
      catalog().catch(console.error);
  }, 60000);
  return {
    find,
    ask,
    history,
    board,
    all: () => [...known.values(), ...classics.map(({ events, ...m }) => m)],
    watch(ws, id) {
      active.set(id, (active.get(id) || 0) + 1);
      ws.once("close", () => active.set(id, active.get(id) - 1));
    },
    predict(id, req, res) {
      return serial(id, async () => {
        const e = await latest(id),
          { innings, over, bucket } = req.body || {};
        if (
          !find(id)?.events ||
          !["0-5", "6-10", "11+"].includes(bucket) ||
          innings !== 2
        )
          return res.sendStatus(400);
        if (e?.end || over !== (e?.over || 0) + 1 || over > 20)
          return res.sendStatus(409);
        const saved = await q(
          "insert into replay_picks(room,uid,ov,bucket) values($1,$2,$3,$4) on conflict do nothing returning bucket",
          id,
          req.uid,
          over,
          bucket,
        );
        return saved.length ? res.json({ bucket }) : res.sendStatus(409);
      });
    },
  };
}
