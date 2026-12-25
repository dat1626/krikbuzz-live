export function fresh(cycle = 1, innings = 1, target = 0) {
  const team = innings === 1 ? "Nagpur" : "Pune";
  return {
    cycle,
    innings,
    target,
    team,
    runs: 0,
    wickets: 0,
    legal: 0,
    overRuns: 0,
    a: 0,
    b: 1,
    players: (innings === 1
      ? "Aryan Dev Rohan Om Yash Ishan Kabir Jay Avi Rahul Neel"
      : "Ravi Aman Kunal Amanjit Vishal Saket Manav Adi Arjun Nikhil Harsh"
    )
      .split(" ")
      .map((name) => ({ name, r: 0, b: 0 })),
    recent: [],
    overs: [],
    free: false,
  };
}
export function play(state, seq, outcome) {
  let s = structuredClone(state || fresh());
  if (s.end)
    s = s.innings === 1 ? fresh(s.cycle, 2, s.runs + 1) : fresh(s.cycle + 1);
  const over = Math.floor(s.legal / 6) + 1,
    p = s.players[s.a];
  let mark =
    outcome ??
    "000000001111111112224446W".split("")[Math.floor(Math.random() * 25)];
  if (!outcome && Math.random() < 0.04)
    mark = Math.random() < 0.5 ? "wd" : "nb";
  const valid = !["wd", "nb"].includes(mark);
  if (mark === "W" && s.free) mark = "0";
  const runs = valid ? Number(mark) || 0 : 1;
  s.runs += runs;
  s.overRuns += runs;
  if (valid) {
    s.free = false;
    s.legal++;
    p.b++;
    p.r += runs;
    if (mark === "W") {
      p.out = true;
      s.a = ++s.wickets + 1;
    }
    if (runs % 2) [s.a, s.b] = [s.b, s.a];
  } else if (mark === "nb") s.free = true;
  s.recent = [...s.recent, mark].slice(-8);
  const complete = valid && s.legal % 6 === 0;
  if (complete) {
    s.overs.push(s.overRuns);
    s.overRuns = 0;
    [s.a, s.b] = [s.b, s.a];
  }
  s.end =
    s.legal === 120 || s.wickets === 10 || !!(s.target && s.runs >= s.target);
  s.rate = s.legal ? ((6 * s.runs) / s.legal).toFixed(2) : "—";
  s.display = Math.floor(s.legal / 6) + "." + (s.legal % 6);
  return {
    type: "ball",
    matchId: "demo",
    seq,
    over,
    innings: s.innings,
    batter: p.name,
    mark,
    runs,
    complete,
    score: s,
    ts: Date.now(),
  };
}
