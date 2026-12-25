import { choose } from "./ai.js";
import { lessons } from "./insights.js";
const teams = new Set(
  "india|australia|new zealand|pakistan|england|west indies|south africa|sri lanka|bangladesh|afghanistan|ireland|zimbabwe|nepal|netherlands|united states of america|united states|united arab emirates".split(
    "|",
  ),
);
export function normalize(rows) {
  return rows
    .filter(
      (m) =>
        m.teams?.length === 2 &&
        m.teams.every((t) => teams.has(t.toLowerCase().replace(/ women$/, ""))),
    )
    .map((m) => ({
      name: m.teams.join(" vs "),
      status: String(m.status || m.date || ""),
      score: (m.score || [])
        .map((x) => x.inning + " " + x.r + "/" + x.w + " (" + x.o + ")")
        .join(" · "),
    }));
}
export function extras(app) {
  app.post("/api/tutor", async (req, res) => {
    const q = req.body?.question;
    if (typeof q !== "string" || !q.trim() || q.length > 250)
      return res.sendStatus(400);
    const topic =
      Object.keys(lessons).find((k) => q.toLowerCase().includes(k)) ||
      (await choose(
        "Select the cricket concept requested. For match stats or ambiguous requests return unknown.",
        q,
        [...Object.keys(lessons), "unknown"],
      ));
    const lesson = Object.hasOwn(lessons, topic) ? lessons[topic] : null;
    const response =
      lesson &&
      (await choose(
        "Teach this cricket concept in two short sentences based only on the lesson. Never invent match statistics.",
        { lesson },
        null,
        120,
      ));
    res.json({
      text:
        response ||
        lesson ||
        "Try a suggested topic. For live statistics use Ask.",
      source: response ? "AI explanation" : "Local guide",
    });
  });
}
