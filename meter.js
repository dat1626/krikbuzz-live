export async function meter(q) {
  await q(
    "create table if not exists cricket_usage (day text primary key, hits int default 0, errors int default 0, last_ok bigint, directory int default 0, cards int default 0, squads int default 0, fixtures int default 0)",
  );
  const budget = Math.max(
    1,
    Math.floor(Number(process.env.CRICKET_DAILY_BUDGET) || 90),
  );
  const caps = { directory: 35, cards: 4, squads: 1, fixtures: 5 };
  const day = () => new Date().toISOString().slice(0, 10);
  return {
    async reserve(endpoint) {
      const col = {
        currentMatches: "directory",
        match_scorecard: "cards",
        match_squad: "squads",
        matches: "fixtures",
      }[endpoint];
      if (!Object.hasOwn(caps, col)) return false;
      const cost = col === "cards" || col === "squads" ? 10 : 1;
      const today = day();
      await q(
        "insert into cricket_usage(day) values($1) on conflict do nothing",
        today,
      );
      return (
        await q(
          "update cricket_usage set hits=hits+$4," +
            col +
            "=" +
            col +
            "+1 where day=$1 and hits+$4<=$2 and " +
            col +
            "<$3 returning day",
          today,
          budget,
          caps[col],
          cost,
        )
      )[0]?.day;
    },
    async finish(date, ok) {
      await q(
        ok
          ? "update cricket_usage set last_ok=$2 where day=$1"
          : "update cricket_usage set errors=errors+1 where day=$1",
        date,
        ...(ok ? [Date.now()] : []),
      );
    },
    async read() {
      const d = day();
      return {
        budget,
        caps,
        hits: 0,
        errors: 0,
        day: d,
        ...(await q("select * from cricket_usage where day=$1", d))[0],
      };
    },
  };
}
