export const source = "https://static.cricinfo.com/rss/livescores.xml";
const countries = new Set(
  "australia|bangladesh|england|india|pakistan|new zealand|south africa|west indies|ireland|netherlands|nepal|sri lanka|scotland|afghanistan|zimbabwe|united arab emirates|united states of america|namibia|canada|oman|hong kong|thailand|uganda".split(
    "|",
  ),
);
function field(xml, tag) {
  const raw =
    xml.match(
      new RegExp("<" + tag + ">([\\s\\S]*?)</" + tag + ">", "i"),
    )?.[1] || "";
  return raw
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&apos;|&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}
function side(text) {
  const batting = text.includes("*");
  const clean = text.replaceAll("*", "").trim();
  const parts = clean.match(
    /^(.+?)\s+(\d+(?:\/\d+)?(?:d)?(?:\s*&\s*\d+(?:\/\d+)?d?)?(?:\s*\([^)]*\))?)$/,
  );
  return { name: parts?.[1] || clean, score: parts?.[2] || "", batting };
}
export function parseScores(xml) {
  const at = Date.parse(field(xml, "pubDate"));
  if (!Number.isFinite(at) || !xml.includes("<channel>"))
    throw Error("Invalid score feed");
  const rows = [];
  for (const item of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const id = (field(item[1], "guid") || field(item[1], "link")).match(
      /\/match\/(\d+)\.html/,
    )?.[1];
    const teams = field(item[1], "title")
      .split(/\s+v(?:s\.?)?\s+/i)
      .map(side);
    if (
      !id ||
      teams.length !== 2 ||
      teams.some((t) => !t.name) ||
      rows.some((m) => m.id === id)
    )
      continue;
    const international = teams.every((t) =>
      countries.has(t.name.toLowerCase().replace(/ women$/, "")),
    );
    const phase = teams.some((t) => t.batting && t.score)
      ? "Live"
      : teams.some((t) => t.score)
        ? "Score posted"
        : "Scheduled";
    rows.push({ id, teams, phase, international });
  }
  if (xml.includes("<item>") && !rows.length) throw Error("Unrecognized feed");
  return { rows, at };
}
export function scoreFeed(request = fetch, seed = null) {
  let last = seed,
    next = 0,
    pending;
  return async function get() {
    if (pending) await pending;
    else if (Date.now() >= next) {
      pending = (async () => {
        try {
          const res = await request(source, {
            signal: AbortSignal.timeout(8500),
            headers: { Accept: "application/xml, text/xml" },
          });
          if (!res.ok) throw Error();
          const data = parseScores(await res.text());
          if (!last || data.at >= last.at) last = data;
          next = Date.now() + 120000;
        } catch {
          next = Date.now() + 30000;
        }
      })();
      await pending;
      pending = null;
    }
    if (!last)
      return {
        rows: [],
        error: "The live score feed is unavailable. Retry shortly.",
      };
    const stale = Date.now() - last.at > 600000;
    return {
      ...last,
      stale,
      next,
      rows: stale
        ? last.rows.map((m) => ({ ...m, phase: "Last update" }))
        : last.rows,
    };
  };
}
