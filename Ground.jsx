import React, { useState, useEffect } from "react";
import url from "./ground-data.json?url";
let cached;
const weatherCache = new Map();
async function load(url) {
  const old = weatherCache.get(url);
  if (old?.until > Date.now()) return old.data;
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw Error();
  const data = await response.json();
  weatherCache.set(url, { data, until: Date.now() + 900000 });
  return data;
}
function Weather({ venue }) {
  const [city, C] = useState(
    venue.includes(",") ? venue.split(",").at(-1).trim() : "",
  );
  const [places, P] = useState([]),
    [weather, W] = useState(null),
    [message, M] = useState(""),
    [busy, B] = useState(false);
  async function request(place) {
    B(true);
    M("");
    W(null);
    try {
      if (!place) {
        P([]);
        const d = await load(
          "https://geocoding-api.open-meteo.com/v1/search?count=5&name=" +
            encodeURIComponent(city.trim()),
        );
        P(d.results || []);
        if (!d.results?.length) M("No cities found. Check the spelling.");
      } else {
        const d = await load(
          "https://api.open-meteo.com/v1/forecast?latitude=" +
            place.latitude +
            "&longitude=" +
            place.longitude +
            "&current=temperature_2m,relative_humidity_2m,wind_speed_10m&hourly=precipitation_probability&forecast_hours=6&timezone=auto",
        );
        W({ ...d, place });
      }
    } catch {
      M("Weather service unavailable. Please retry.");
    } finally {
      B(false);
    }
  }
  return (
    <div>
      <h3>City weather</h3>
      <p>
        Choose the nearest city. Forecasts are for today, even for archived
        matches. Official interruptions come from the match feed.
      </p>
      <form
        style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
        onSubmit={(e) => {
          e.preventDefault();
          request();
        }}
      >
        <input
          style={{ flex: "1 1 150px" }}
          aria-label="City"
          placeholder="Mumbai"
          value={city}
          minLength={2}
          required
          disabled={busy}
          onChange={(e) => {
            C(e.target.value);
            P([]);
            W(null);
          }}
        />
        <button disabled={busy}>Find city</button>
      </form>
      <div className="cm-quick">
        {places.map((p) => (
          <button
            key={p.id}
            disabled={busy}
            aria-pressed={p.id === weather?.place.id}
            onClick={() => request(p)}
          >
            {[p.name, p.admin1, p.country].filter(Boolean).join(", ")}
          </button>
        ))}
      </div>
      <div role="status">{busy ? "Checking Open-Meteo…" : message}</div>
      {weather && (
        <>
          <b>
            {weather.place.name} · {weather.current.time.replace("T", " ")} ·{" "}
            {weather.timezone}
          </b>
          <p>
            {weather.current.temperature_2m} °C · Humidity{" "}
            {weather.current.relative_humidity_2m}% · Wind{" "}
            {weather.current.wind_speed_10m} km/h
          </p>
          <h4>Hourly precipitation probability</h4>
          {weather.hourly.time.map((t, i) => {
            const v = weather.hourly.precipitation_probability[i];
            return (
              <div key={t} className="cm-bar">
                <span>{t.slice(-5)}</span>
                <progress aria-label={t} value={v ?? 0} max={100} />
                <b>{v == null ? "—" : v + "%"}</b>
              </div>
            );
          })}
        </>
      )}
      <small>
        Weather by{" "}
        <a style={{ color: "inherit" }} href="https://open-meteo.com/">
          Open-Meteo
        </a>{" "}
        · City search based on GeoNames · 15-minute cache
      </small>
    </div>
  );
}
export default function Ground({ venue = "" }) {
  const [mode, S] = useState("Weather"),
    [q, Q] = useState(""),
    [data, D] = useState(cached),
    [choice, A] = useState(null),
    [retry, R] = useState(0);
  useEffect(() => {
    if (mode === "Weather" || cached) return;
    let active = true;
    fetch(url)
      .then((r) => r.json())
      .then((d) => {
        cached = d;
        if (active) D(d);
      })
      .catch(() => {
        if (active) D(false);
      });
    return () => {
      active = false;
    };
  }, [mode, retry]);
  const rows =
    data &&
    Object.entries(mode === "Players" ? data.players : data.venues)
      .filter(([, p]) =>
        p.names.some((n) => n.toLowerCase().includes(q.toLowerCase().trim())),
      )
      .slice(0, 15);
  return (
    <div className="cm">
      <nav>
        {["Weather", "Players", "Venues"].map((k) => (
          <button
            key={k}
            aria-pressed={mode === k}
            onClick={() => {
              S(k);
              A(null);
              Q(k === "Venues" ? venue.split(",")[0] : "");
            }}
          >
            {k}
          </button>
        ))}
      </nav>
      {mode === "Weather" ? (
        <Weather venue={venue} />
      ) : data === false ? (
        <button onClick={() => R(retry + 1)}>Retry archive</button>
      ) : !data ? (
        <p>Loading archive…</p>
      ) : (
        <>
          <input
            aria-label={"Search " + mode}
            value={q}
            onChange={(e) => {
              Q(e.target.value);
              A(null);
            }}
            placeholder={mode === "Players" ? "Virat Kohli" : "Wankhede"}
          />
          <p>Search by full or alternative name. Showing up to 15 matches.</p>
          <div className="cm-quick">
            {rows.map(([id, p]) => (
              <button
                key={id}
                aria-pressed={choice?.[0] === id}
                onClick={() => A([id, p])}
              >
                {p.names[0]}
              </button>
            ))}
            {!rows.length && "No matching record. Try a shorter name."}
          </div>
          {choice && (
            <>
              <h3>{choice[1].names[0]}</h3>
              <small>
                {choice[0].startsWith("unlinked:")
                  ? "Unmatched venue name"
                  : "Cricsheet ID · " + choice[0]}
              </small>
              {Object.entries(choice[1].stats).map(([fmt, v]) => (
                <article key={fmt}>
                  <strong>{fmt}</strong>
                  <p>
                    {mode === "Players"
                      ? v[0] +
                        " appearances · " +
                        v[1] +
                        " runs · " +
                        v[2] +
                        " fours · " +
                        v[3] +
                        " sixes · " +
                        v[4] +
                        " wickets"
                      : v[0] +
                        " matches · First innings mean " +
                        (v[2] ? (v[1] / v[2]).toFixed(1) : "—") +
                        " · Highest " +
                        v[3]}
                  </p>
                </article>
              ))}
            </>
          )}
          <small>
            Derived from{" "}
            <a style={{ color: "inherit" }} href="https://cricsheet.org/">
              Cricsheet and its Register
            </a>{" "}
            · ODC-By · {data.count} international matches through {data.last}.
            Partial coverage, excludes Super Overs. Venue averages include
            shortened innings.
          </small>
        </>
      )}
    </div>
  );
}
