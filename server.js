import { snapshotStore } from "./snapshots.js";
import { scoreFeed } from "./feed.js";
import { extras } from "./extras.js";
import express from "express";
import pg from "pg";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
const secret = process.env.JWT_SECRET || randomBytes(32).toString("hex");
const db = process.env.DATABASE_URL
  ? new pg.Pool({ connectionString: process.env.DATABASE_URL })
  : new PGlite("./data");
for (const sql of [
  "CREATE TABLE IF NOT EXISTS users(id serial primary key,email text unique not null,name text not null,password_hash text not null,role text default 'fan' check(role in ('admin','fan')))",
  "CREATE TABLE IF NOT EXISTS matches(id text primary key,last_seq integer default 0)",
  "INSERT INTO matches(id) values('demo') on conflict do nothing",
])
  await db.query(sql);
const app = express();
const latestScores = scoreFeed();
const saveScores = await snapshotStore(db);
app.get("/api/live", async (req, res) => {
  const batch = await latestScores();
  try {
    await saveScores(batch);
  } catch {
    console.warn("Live history write failed");
  }
  res.set("Cache-Control", "no-store").json(batch);
});
app.get("/api/live/:id/history", async (req, res) => {
  if (!/^\d{1,20}$/.test(req.params.id)) return res.sendStatus(400);
  const rows = (
    await db.query("SELECT changes FROM live_history WHERE match_id=$1", [
      req.params.id,
    ])
  ).rows;
  res.json({ changes: rows[0]?.changes || [] });
});
app.use(express.json({ limit: "8kb" }));
extras(app);
app.get("/api/health", (req, res) => res.json({ status: "ok" }));
for (const action of ["signup", "login"])
  app.post("/api/auth/" + action, async (req, res) => {
    const { email, password, name } = req.body || {};
    if (
      typeof email !== "string" ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    )
      return res.sendStatus(400);
    const key = email.toLowerCase();
    let row;
    if (action === "signup") {
      if (typeof name !== "string" || !name.trim() || name.length > 80)
        return res.sendStatus(400);
      row = (
        await db.query(
          "INSERT INTO users(email,name,password_hash) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING *",
          [key, name.trim(), await bcrypt.hash(password, 10)],
        )
      ).rows[0];
      if (!row) return res.sendStatus(409);
    } else {
      row = (await db.query("SELECT * FROM users WHERE email=$1", [key]))
        .rows[0];
      if (!row || !(await bcrypt.compare(password, row.password_hash)))
        return res.sendStatus(401);
    }
    const { password_hash, ...user } = row;
    res.json({
      user,
      token: jwt.sign({ sub: String(user.id) }, secret, { expiresIn: "12h" }),
    });
  });
import { mount } from "./live.js";
await mount(app, db, secret);
