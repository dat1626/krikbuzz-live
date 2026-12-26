// The public feed has totals, not deliveries. Keep only observed changes.
export function record(history, update) {
  const previous = history[0];
  if (
    !update ||
    !update.teams.some((t) => t.score) ||
    (previous && update.at <= previous.at)
  )
    return history;
  if (
    previous &&
    previous.teams.every(
      (t, i) =>
        t.name === update.teams[i]?.name &&
        t.score === update.teams[i]?.score &&
        t.batting === update.teams[i]?.batting,
    )
  )
    return history;
  return [update, ...history].slice(0, 60);
}
export function matchCoverage(game, rows) {
  if (!game || game.phase !== "Live") return null;
  const key = (names) =>
    names
      .map((s) => s.toLowerCase().trim())
      .sort()
      .join("|");
  const found = rows.filter(
    (m) =>
      m.phase === "Live" && key(m.teams) === key(game.teams.map((t) => t.name)),
  );
  return found.length === 1 ? found[0] : null;
}
