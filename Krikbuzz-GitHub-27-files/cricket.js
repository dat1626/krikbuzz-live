export function phase(m) {
  const s = m.status || "";
  if (
    m.matchEnded ||
    /won by|abandoned|tied|no result|drawn|match drawn|cancelled/i.test(s)
  )
    return "Result";
  if (/stumps/i.test(s)) return "Stumps";
  if (/rain|wet outfield/i.test(s)) return "Rain delay";
  if (/lunch|tea break|\btea\b|break|delayed|bad light|suspended/i.test(s))
    return "Break";
  if (!m.score?.length && /opt|elect|toss/i.test(s)) return "Toss";
  if (/not started|scheduled/i.test(s)) return "Upcoming";
  return m.matchStarted ? "Live" : "Current";
}
export function cleanName(inn, teams) {
  const label = String(inn || "")
    .split(",")
    .at(-1)
    .trim();
  const t = teams.find(
    (t) =>
      label.toLowerCase() === t.toLowerCase() ||
      label.toLowerCase().startsWith(t.toLowerCase() + " inning"),
  );
  return t ? t + label.slice(t.length) : label;
}
export function overs(o) {
  const n = Number(o),
    whole = Math.floor(n),
    end = Math.round((n - whole) * 10);
  return n >= 0 && end < 6 && Math.abs(n * 10 - whole * 10 - end) < 0.001
    ? whole * 6 + end
    : 0;
}
export function rate(r, o) {
  return overs(o) && r != null ? ((r * 6) / overs(o)).toFixed(2) : "—";
}
export function figures(i) {
  const bat = i.bat
    .filter((p) => Number.isFinite(p[1]))
    .sort((a, b) => b[1] - a[1]);
  const bowl = i.bowl
    .filter((p) => Number.isFinite(p[4]))
    .sort((a, b) => b[4] - a[4] || a[3] - b[3]);
  const sum = (k) => bat.reduce((n, p) => n + (Number(p[k]) || 0), 0);
  const fours = sum(3),
    sixes = sum(4);
  return { bat, bowl, fours, sixes, boundaries: fours * 4 + sixes * 6 };
}
export function asGame(m) {
  return {
    ...m,
    provider: m,
    teams: m.teams.map((name) => ({
      name,
      score: (m.innings || [])
        .filter(
          (x) =>
            x.inning === name ||
            x.inning.startsWith(name + " Inning") ||
            x.inning.startsWith(name + " inning"),
        )
        .map((x) => x.r + "/" + x.w + " (" + x.o + ")")
        .join(" & "),
    })),
  };
}
export function combine(feed, desk, publicTime = 0) {
  const key = (teams) =>
    teams
      .map((t) => t.name.trim().toLowerCase())
      .sort()
      .join("|");
  const all = desk.map(asGame);
  const kept = new Set();
  const out = feed.map((f) => {
    const found = all.filter(
      (g) =>
        !["Result", "Upcoming", "Last update"].includes(g.phase) &&
        key(g.teams) === key(f.teams),
    );
    if (
      found.length !== 1 ||
      feed.filter((x) => key(x.teams) === key(f.teams)).length !== 1
    )
      return f;
    const g = found[0];
    kept.add(g.id);
    const newer =
      f.phase === "Live" &&
      ["Live", "Current", "Toss"].includes(g.phase) &&
      publicTime > g.at;

    return {
      ...g,
      ...(newer ? { teams: f.teams, fromFeed: true, at: publicTime } : {}),
      publicId: f.id,
      publicMatch: f,
      phase: newer
        ? "Live"
        : g.phase === "Current" && f.phase === "Live"
          ? "Live"
          : g.phase,
    };
  });
  return [...out, ...all.filter((g) => !kept.has(g.id))];
}
export function question(q, m, cards, intent) {
  const title = m.name + " · ";
  const facts = { status: m.status, venue: m.venue, score: m.score };
  for (const [k, re] of Object.entries({
    venue: /venue|stadium|where.*play/i,
    status: /match status|stumps|toss|who won/i,
    score: /^score\??$|current score|team totals/i,
  }))
    if (re.test(q)) intent = k;
  if (/top scor|most runs|highest scor|leading batter/i.test(q)) intent = "bat";
  if (/top bowl|best bowl|most wickets|leading wicket/i.test(q))
    intent = "bowl";
  if (/how many (?:4s|6s|boundaries|fours|sixes)|boundary runs/i.test(q))
    intent = "boundary";
  if (facts[intent] && Object.hasOwn(facts, intent))
    return title + facts[intent];
  const lines = cards
    .map((i) => {
      const { bat, bowl, fours, sixes, boundaries } = figures(i);
      if (intent === "bat" && bat.length)
        return (
          i.name +
          " · " +
          bat
            .filter((p) => p[1] === bat[0][1])
            .map((p) => p[0] + " " + p[1] + " runs")
            .join(", ")
        );
      if (intent === "bowl" && bowl.length)
        return (
          i.name +
          " · " +
          bowl
            .filter((p) => p[4] === bowl[0][4])
            .map((p) => p[0] + " " + p[4] + " wickets")
            .join(", ")
        );
      if (intent === "boundary" && bat.length)
        return (
          i.name +
          " · " +
          fours +
          " fours, " +
          sixes +
          " sixes, " +
          boundaries +
          " runs from boundaries"
        );
    })
    .filter(Boolean);
  return (
    lines.join(" / ") || "I can’t verify that from the available scorecard."
  );
}
