import { record } from "./tracking.js";
export async function snapshotStore(db) {
  await db.query(
    "CREATE TABLE IF NOT EXISTS live_history (match_id text primary key, updated bigint not null, changes jsonb not null)",
  );
  let latest = 0,
    queue = Promise.resolve();
  return function save(batch) {
    if (!batch.at || batch.stale || batch.at <= latest) return queue;
    const task = queue.then(async () => {
      if (batch.at <= latest) return;
      for (const match of batch.rows.filter((m) =>
        m.teams.some((t) => t.score),
      )) {
        const old =
          (
            await db.query(
              "SELECT changes FROM live_history WHERE match_id=$1",
              [match.id],
            )
          ).rows[0]?.changes || [];
        const changes = record(old, { teams: match.teams, at: batch.at });
        if (changes !== old)
          await db.query(
            "INSERT INTO live_history VALUES ($1,$2,$3) ON CONFLICT (match_id) DO UPDATE SET updated=excluded.updated, changes=excluded.changes WHERE live_history.updated < excluded.updated",
            [match.id, batch.at, JSON.stringify(changes)],
          );
      }
      latest = batch.at;
    });
    queue = task.catch(() => {});
    return task;
  };
}
