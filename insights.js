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
  "rain delay":
    "Umpires stop play when the conditions become unsafe or unreasonable. A short shower may use spare time with no change to the target. If overs are lost in a limited-overs game, officials may reduce the innings and use DLS. A wet outfield can delay the restart even after the rain stops.",
  dls: "Duckworth–Lewis–Stern adjusts a limited-overs target after interruptions. It estimates scoring resources from balls left and wickets in hand. Two teams with 60 balls left have different resources if one has lost one wicket and the other has lost seven. An official target needs the match inputs and DLS calculation, not just the current run rate.",
  "par score":
    "In a DLS chase, par is the score for a tie if play ends at that point and a result is possible. If the official par is 121, 122 wins and 120 loses. Par changes with deliveries and wickets. This example is not a live target.",
  "no result":
    "A match can finish without a result if rain prevents the required minimum play. A standard T20I usually needs five overs of the chase unless a result comes earlier. Tournament rules can require more. A tie means the scores finished level under the applicable rules.",
  "reserve day":
    "Some competitions set aside another day for an interrupted match. Play usually resumes from the point it stopped. A reserve day only applies when the event rules provide one.",
  drs: "The Decision Review System lets a team challenge certain on-field decisions. The batter or fielding captain signals a T within the allowed time. The third umpire checks the legal delivery and relevant evidence, such as an edge or the projected path for LBW. A successful challenge keeps the review. An unsuccessful one generally costs a review, with exceptions such as umpire’s call.",
  "umpire’s call":
    "On a marginal LBW review, the technology may put impact or contact with the stumps inside a defined uncertainty margin. The original decision stands. A team normally keeps its review when umpire’s call is why the decision stands.",
  lbw: "Leg before wicket asks whether a legal delivery would have hit the stumps after striking the batter’s body before the bat. Pitching outside leg rules it out. Impact outside off usually rules it out if the batter made a genuine attempt to play. A full toss can also produce an LBW.",
  "ball tracking":
    "Cameras measure the path of the delivery before impact. A model estimates where it would have gone afterwards. The projected part is why close LBW reviews can depend on umpire’s call.",
  ultraedge:
    "A time-aligned sound trace is compared with slow-motion footage as the ball passes the bat. A spike may indicate contact, but bat on pad or ground can also make a noise. The third umpire checks timing and other angles.",
  "third umpire":
    "The TV umpire studies footage for decisions such as close run-outs, stumpings and boundary catches. An umpire referral differs from a player review and does not itself spend a team review.",
  "dead ball":
    "Once the ball is dead, no further normal play can happen on that delivery. Whether it counts in the over depends on why it became dead. A ball that settles in the keeper’s gloves after play normally counts.",
  "no ball":
    "An illegal delivery, such as a front-foot overstep, usually adds one penalty run and does not count toward the six legal balls. Runs off the bat can also count. A run-out is still possible.",
  wide: "A ball outside the batter’s reach for a normal stroke may be called wide. It adds at least one extra and must be bowled again. A no-ball takes precedence over a wide.",
  "leg bye":
    "Runs after the ball hits the body instead of the bat may count as leg byes if the batter attempted a shot or tried to avoid the ball. They are team extras, not batter runs.",
  byes: "If a legal delivery misses both bat and body and the batters run, those runs are byes. They increase the team total but are not charged to the bowler.",
  powerplay:
    "A fielding restriction period. In a full 20-over T20I the opening six overs normally allow only two fielders outside the circle. Shortened innings can have a different powerplay length.",
  "super over":
    "A tie-break in competitions that use it. Each side gets an over, and losing two wickets ends its turn. If scores are level again, event rules decide whether another Super Over is played.",
  "net run rate":
    "A tournament measure based on a team’s overall scoring rate minus the rate it concedes across qualifying matches. It is not the average of each match’s difference. Being all out early generally uses the full allocation, and rain-adjusted matches have special rules.",
  "maiden over":
    "An over in which the bowler concedes no runs. Byes and leg byes can increase the team score without spoiling a maiden. Wides and no-balls spoil it.",
  "reverse swing":
    "An older ball can move through the air in the opposite direction to conventional swing, often towards its shinier side at high speed.",
  googly:
    "A wrist-spinner’s disguised delivery that turns the opposite way from their stock leg break. From a right-arm leg-spinner it typically turns into a right-handed batter.",
  "carrom ball":
    "A spinner flicks the ball out with a finger, like striking a carrom piece. The grip can disguise the direction of turn.",
  "slower ball":
    "A pace bowler changes grip or release to reduce speed without obviously slowing the arm. The batter may swing too early.",
  "concussion substitute":
    "A player with a suspected concussion can be replaced under the competition protocol. The replacement generally needs approval as a like-for-like player and can participate more fully than an ordinary substitute fielder.",
  "retired hurt":
    "A batter who cannot continue because of injury or illness may leave without being dismissed and can resume under the applicable rules. Their departure itself does not cost a wicket.",
  "follow on":
    "In a two-innings match, a team with a large enough first-innings lead can make the other side bat again straight away. The usual threshold for a five-day Test starting on day one is 200 runs.",
  nightwatchman:
    "Near stumps in a multi-day game, a lower-order batter may come in early to protect a specialist batter from a tricky short spell. It is a tactic, not a rule.",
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
export function topicFor(question) {
  const clean = (s) =>
    s
      .toLowerCase()
      .replace(/[’']/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const query = " " + clean(question) + " ";
  const aliases = {
    "duckworth lewis": "dls",
    rain: "rain delay",
    "rain delay system": "rain delay",
    "rain rule": "rain delay",
    "decision review system": "drs",
    "review system": "drs",
    review: "drs",
    nrr: "net run rate",
    "leg before wicket": "lbw",
    "ultra edge": "ultraedge",
    snicko: "ultraedge",
    "hawk eye": "ball tracking",
    hawkeye: "ball tracking",
    "power play": "powerplay",
    "follow on": "follow on",
    "no balls": "no ball",
    wides: "wide",
    maiden: "maiden over",
    "leg byes": "leg bye",
    "wet outfield": "rain delay",
  };
  const keys = [...Object.keys(lessons), ...Object.keys(aliases)].sort(
    (a, b) => b.length - a.length,
  );
  const hit = keys.find((k) => query.includes(" " + clean(k) + " "));
  return aliases[hit] || hit;
}
