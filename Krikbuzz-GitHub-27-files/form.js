export function compare(rows, a, b, gender, format) {
  const pool = rows.filter(
    (r) => r[2] === gender && (format === "All" || r[1] === format),
  );
  const has = (r, t) => r[3] === t || r[4] === t;
  const meetings = pool.filter((r) => has(r, a) && has(r, b));
  const teams = [a, b].map((team) => ({
    team,
    wins: meetings.filter((r) => r[5] === team).length,
    recent: pool
      .filter((r) => has(r, team))
      .slice(0, 5)
      .map((r) => ({
        opponent: r[3] === team ? r[4] : r[3],
        date: r[0],
        format: r[1],
        outcome:
          { draw: "D", tie: "T", "no result": "NR" }[r[5]] ||
          (r[5] === team ? "W" : "L"),
      })),
  }));
  return {
    teams,
    meetings,
    other: meetings.length - teams[0].wins - teams[1].wins,
  };
}
export function change(latest, previous) {
  if (!previous || !latest) return [];
  return latest.teams.flatMap((t) => {
    const read = (s) => /^(\d+)\/(\d+)(?:\s*\([^)]*\))?$/.exec(s);
    const now = read(t.score),
      before = read(previous.teams.find((x) => x.name === t.name)?.score);
    if (!now || !before) return [];
    const runs = now[1] - before[1],
      wickets = now[2] - before[2];
    if (runs < 0 || wickets < 0 || (!runs && !wickets)) return [];
    return [
      t.name +
        " · +" +
        runs +
        " runs · " +
        wickets +
        " wicket" +
        (wickets === 1 ? "" : "s"),
    ];
  });
}
