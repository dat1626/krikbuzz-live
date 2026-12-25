export function probability(weights, r, w, b, target) {
  if (r >= target) return 100;
  if (w >= 10 || b >= 120) return 0;
  const x = [
    1,
    target - r,
    120 - b,
    10 - w,
    ((target - r) * 6) / Math.max(6, 120 - b),
  ];
  return 100 / (1 + Math.exp(-weights.reduce((s, a, i) => s + a * x[i], 0)));
}
export const lessons = {
  yorker:
    "A yorker lands very close to the batter’s feet. It leaves little space to swing under the ball, so a batter often brings the bat straight down to defend.",
  "required rate":
    "Multiply runs still needed by six and divide by legal balls left. To get 24 from 12 balls you need 12 runs per over.",
  "run rate":
    "Divide runs by legal balls and multiply by six. At 50 from 30 legal balls, the rate is 10 per over. The notation 5.3 means 33 balls.",
  "strike rate":
    "Batting strike rate is runs per 100 balls faced. For example, 30 from 20 gives 150.",
  economy:
    "Economy is runs charged to the bowler per over. Conceding 24 in four overs gives an economy of 6.",
  "free hit":
    "In T20 internationals a no-ball gives the batting team a free hit on the next delivery. A catch cannot dismiss the striker on a free hit, but a run-out can.",
  dls: "Duckworth–Lewis–Stern adjusts targets after interruptions in limited-overs cricket using the batting resources remaining, including overs and wickets.",
  swing:
    "Swing is a sideways change in flight before the ball pitches. Seam movement happens when the ball hits the pitch.",
};
// Reproducible simplified continuations using the demo's legal-ball distribution.
export function simulate(r, w, b, target) {
  let wins = 0,
    ties = 0,
    seed = 71;
  const marks = "000000001111111112224446W";
  for (let n = 0; n < 500; n++) {
    let score = r,
      down = w;
    for (let k = b; k < 120 && score < target && down < 10; k++) {
      seed = (seed * 16807) % 2147483647;
      const mark = marks[Math.floor((seed / 2147483647) * marks.length)];
      if (mark === "W") down++;
      else score += Number(mark);
    }
    if (score >= target) wins++;
    else if (score === target - 1) ties++;
  }
  return { wins, ties };
}
