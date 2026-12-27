import Dashboard from "./Dashboard";
import Lab from "./Lab.jsx";
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
function App() {
  const [signup, toggle] = useState(true),
    [message, set] = useState("");
  async function submit(e) {
    e.preventDefault();
    try {
      const r = await fetch("/api/auth/" + (signup ? "signup" : "login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(e.target))),
      });
      if (!r.ok)
        return set(
          r.status === 409
            ? "Email already registered"
            : "Check your details and try again.",
        );
      const data = await r.json();
      sessionStorage.setItem("token", data.token);
      location.reload();
    } catch {
      set("Connection failed. Please retry.");
    }
  }
  return (
    <form onSubmit={submit}>
      <h1>Krikbuzz Live</h1>
      {signup && (
        <label>
          Name
          <input name="name" required />
        </label>
      )}
      <label>
        Email
        <input type="email" name="email" required />
      </label>
      <label>
        Password
        <input type="password" name="password" minLength={8} required />
      </label>
      <button>{signup ? "Create account" : "Sign in"}</button>
      <button
        type="button"
        onClick={() => {
          toggle(!signup);
          set("");
        }}
      >
        {signup ? "Already registered? Sign in" : "Create an account"}
      </button>
      <output>{message}</output>
    </form>
  );
}
import "./style.css";
const token = sessionStorage.getItem("token");
function Centre() {
  const [balls, B] = useState([]),
    [online, O] = useState(false),
    [board, L] = useState([]),
    [chat, C] = useState([]),
    [tab, T] = useState(location.hash === "#demo" ? "Feed" : "Live"),
    [msg, M] = useState(""),
    [past, P] = useState(null);
  React.useEffect(() => {
    let stop = false,
      ws,
      n = 0;
    async function connect() {
      try {
        if (!n) {
          const { matches } = await (await fetch("/api/matches")).json();
          const history = await (
            await fetch(
              "/api/matches/demo/balls?since=" +
                Math.max(0, matches[0].last_seq - 250),
            )
          ).json();
          B(history.balls);
          n = history.balls.at(-1)?.seq || 0;
        }
        ws = new WebSocket(
          location.origin.replace("http", "ws") + "/ws?matchId=demo&since=" + n,
        );
        ws.onopen = () => O(true);
        ws.onclose = () => {
          O(false);
          if (!stop) setTimeout(() => !stop && connect(), 1200);
        };
        ws.onmessage = ({ data }) => {
          const b = JSON.parse(data);
          if (b.type === "ball" && b.seq > n) {
            if (b.seq !== n + 1) return ws.close();
            n = b.seq;
            B((a) => [...a.slice(-499), b]);
          }
          if (b.type === "commentary")
            B((a) =>
              a.map((x) => (x.seq === b.seq ? { ...x, line: b.line } : x)),
            );
          if (b.type === "chat") C(b.rows);
          if (b.type === "board") L(b.rows);
        };
      } catch {
        if (!stop) setTimeout(() => !stop && connect(), 2000);
      }
    }
    connect();
    return () => {
      stop = true;
      ws?.close();
    };
  }, []);
  async function post(path, data) {
    M("Sending…");
    try {
      const r = await fetch("/api/matches/demo/" + path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify(data),
      });
      if (!r.ok)
        return M(
          {
            401: "Please sign in again.",
            409: "Already entered or over locked.",
            422: "Message blocked.",
            429: "Please wait before sending again.",
            503: "AI moderation offline. Chat paused.",
          }[r.status] || "Request failed.",
        );
      const v = await r.json();
      M(
        v.answer
          ? v.answer + " · Through delivery #" + v.seq
          : v.bucket
            ? "Prediction saved · " + v.bucket
            : "Sent",
      );
    } catch {
      M("Connection failed. Retry.");
    }
  }
  const latest = balls.at(-1),
    current = balls.find((b) => b.seq === past) || latest;
  if (!latest) return <p role="status">Connecting to the demo match…</p>;
  return (
    <Dashboard
      {...{ balls, board, chat, online, tab, T, past, P, msg, M, post, token }}
      Login={App}
      preview={false}
    />
  );
}
createRoot(document.getElementById("root")).render(<Centre />);
