import { international } from "./international.js";
import { WebSocketServer } from "ws";
import jwt from "jsonwebtoken";
import express from "express";
import { createServer } from "node:http";
import { play } from "./engine.js";
import { answer, comment, choose, configured } from "./ai.js";
export async function mount(app, db, secret) {
  const q = async (sql, ...args) => (await db.query(sql, args)).rows;
  await q("create table if not exists balls(seq int primary key, event jsonb)");
  await q(
    "create table if not exists picks(uid int references users,cycle int,innings int,ov int,bucket text,points int,primary key(uid,cycle,innings,ov))",
  );
  await q(
    "create table if not exists chat(id serial primary key,uid int references users,body text)",
  );
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const bcrypt = (await import("bcryptjs")).default;
    await q(
      "insert into users(email,name,password_hash,role) values($1,'Admin',$2,'admin') on conflict do nothing",
      process.env.ADMIN_EMAIL.toLowerCase(),
      await bcrypt.hash(process.env.ADMIN_PASSWORD, 10),
    );
  }
  let last = (await q("select event from balls order by seq desc limit 1"))[0]
    ?.event;
  const server = createServer(app),
    hub = new WebSocketServer({ server, path: "/ws" });
  function send(ws, v) {
    if (ws.readyState === 1) ws.send(JSON.stringify(v));
  }
  function emit(v, room = "demo") {
    for (const ws of hub.clients)
      if (ws.room !== room) continue;
      else if (ws.pending) ws.pending.push(v);
      else send(ws, v);
  }
  await q("alter table chat add column if not exists room text default 'demo'");
  const intl = await international(app, q, emit, send);
  const history = async (n) =>
    (await q("select event from balls where seq>$1 order by seq", n)).map(
      (x) => x.event,
    );
  const leaders = () =>
    q(
      "select name,sum(points)::int points from picks join users on users.id=uid where cycle=$1 and points is not null group by uid,name order by points desc,uid limit 50",
      last?.score.cycle || 1,
    );
  const messages = async (id = "demo") =>
    (
      await q(
        "select chat.id,name,body as text from chat join users on users.id=uid where room=$1 order by chat.id desc limit 40",
        id,
      )
    ).reverse();
  hub.on("connection", async (ws, req) => {
    const u = new URL(req.url, "http://local").searchParams;
    let n = Number(u.get("since"));
    const id = (ws.room = u.get("matchId"));
    if ((id !== "demo" && !intl.find(id)) || !Number.isSafeInteger(n) || n < 0)
      return ws.close(1008);
    ws.pending = [];
    if (id !== "demo") intl.watch(ws, id);
    try {
      for (const b of await (id === "demo"
        ? history(n)
        : intl.history(id, n))) {
        send(ws, b);
        n = b.seq;
      }
      for (const e of ws.pending)
        if (!e.seq || e.type === "commentary" || e.seq > n) send(ws, e);
      ws.pending = null;
      send(ws, {
        type: "board",
        rows: id === "demo" ? await leaders() : await intl.board(id),
      });
      send(ws, { type: "chat", rows: await messages(id) });
    } catch {
      ws.close(1011);
    }
  });
  let tail = Promise.resolve();
  function serial(fn) {
    const task = tail.then(fn);
    tail = task.catch(console.error);
    return task;
  }
  const buckets = ["0-5", "6-10", "11+"];
  async function tick() {
    const b = play(last?.score, (last?.seq || 0) + 1),
      s = b.score;
    const actual = s.overs.at(-1),
      index = actual <= 5 ? 0 : actual <= 10 ? 1 : 2;
    await q(
      `with inserted as (insert into balls values($1,$2) returning seq)
 update picks set points=case when bucket=$3 then 10 when bucket=$4 or bucket=$5 then 3 else 0 end
 where cycle=$6 and innings=$7 and ov=$8 and points is null and $9`,
      b.seq,
      JSON.stringify(b),
      buckets[index],
      buckets[index - 1] || "",
      buckets[index + 1] || "",
      s.cycle,
      s.innings,
      b.over,
      b.complete,
    );
    last = b;
    emit(b);
    comment(b)
      .then(async (line) => {
        await q(
          "update balls set event=jsonb_set(event,'{line}',$1::jsonb) where seq=$2",
          JSON.stringify(line),
          b.seq,
        );
        b.line = line;
        emit({ type: "commentary", seq: b.seq, line });
      })
      .catch(console.error);
    if (b.complete || b.end || b.over === 1)
      emit({ type: "board", rows: await leaders() });
    return b;
  }
  app.get("/api/matches", (_, r) =>
    r.json({
      matches: [
        { id: "demo", last_seq: last?.seq || 0, latest: last, configured },
        ...intl.all(),
      ],
    }),
  );
  const root = "/api/matches/demo";
  app.get(root + "/balls", async (req, r) => {
    const n = Number(req.query.since || 0);
    if (!Number.isSafeInteger(n) || n < 0) return r.sendStatus(400);
    r.json({ balls: await history(n) });
  });
  app.get(root + "/leaderboard", async (_, r) =>
    r.json({ leaderboard: await leaders() }),
  );
  app.use("/api/matches/:id", async (req, r, next) => {
    try {
      req.uid = jwt.verify(
        req.headers.authorization?.match(/^Bearer (.+)$/)?.[1],
        secret,
      ).sub;
    } catch {
      return r.sendStatus(401);
    }
    req.room = req.params.id;
    if (req.room !== "demo" && !intl.find(req.room)) return r.sendStatus(404);
    next();
  });
  app.post(root + "/simulate", async (req, r) => {
    if (
      (await q("select role from users where id=$1", req.uid))[0]?.role !==
      "admin"
    )
      return r.sendStatus(403);
    r.json(await serial(tick));
  });
  app.post("/api/matches/:id/predictions", (req, r) =>
    req.room !== "demo"
      ? intl.predict(req.room, req, r)
      : serial(async () => {
          const { innings, over, bucket } = req.body || {},
            s = last?.score;
          if (!buckets.includes(bucket)) return r.sendStatus(400);
          if (
            !s ||
            s.end ||
            s.innings !== innings ||
            over !== last.over + 1 ||
            over > 20
          )
            return r.sendStatus(409);
          const rows = await q(
            "insert into picks(uid,cycle,innings,ov,bucket) values($1,$2,$3,$4,$5) on conflict do nothing returning bucket",
            req.uid,
            s.cycle,
            innings,
            over,
            bucket,
          );
          return rows.length ? r.json(rows[0]) : r.sendStatus(409);
        }),
  );
  const limits = new Map();
  app.post("/api/matches/:id/chat", async (req, r) => {
    const text = req.body?.text;
    if (typeof text !== "string" || !text.trim() || text.length > 300)
      return r.sendStatus(400);
    const now = Date.now(),
      times = (limits.get(req.uid) || []).filter((t) => now - t < 10000);
    if (times.length >= 5) return r.sendStatus(429);
    limits.set(req.uid, [...times, now]);
    const verdict = await choose(
      "Moderate fan chat. Block abuse, threats and harassment.",
      text,
      ["allow", "block"],
    );
    if (verdict !== "allow") return r.sendStatus(verdict ? 422 : 503);
    await q(
      "insert into chat(uid,body,room) values($1,$2,$3)",
      req.uid,
      text,
      req.room,
    );
    emit({ type: "chat", rows: await messages(req.room) }, req.room);
    r.json({ ok: true });
  });
  app.post(root + "/ask", async (req, r) => {
    if (req.room.startsWith("intl-")) return intl.ask(req, r);
    if (req.room !== "demo")
      return r.json({
        answer:
          "Use Ask AI in the match centre for international match statistics.",
      });
    const question = req.body?.question;
    if (
      typeof question !== "string" ||
      !question.trim() ||
      question.length > 300
    )
      return r.sendStatus(400);
    const b = last;
    r.json({ answer: await answer(question.trim(), b?.score), seq: b?.seq });
  });
  app.use(express.static("dist"));
  app.use((err, req, r, next) => {
    console.error(err.message);
    r.sendStatus(500);
  });
  await serial(tick);
  setInterval(() => serial(tick), 2800);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    hub.once("error", reject);
    server.listen(Number(process.env.PORT || 5000), process.env.KB_BIND, () => {
      console.log("Ready");
      resolve();
    });
  });
}
