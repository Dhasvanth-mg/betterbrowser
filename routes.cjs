const channels = [
  "Conversation",
  "Storytelling",
  "Sermon",
  "Market",
  "Traveler",
  "Merchant",
  "Soldier",
  "Pilgrim",
  "Letter",
  "Manuscript",
  "Public announcement",
  "School",
  "Newspaper",
  "Book",
  "Pamphlet",
  "Telegraph",
  "Radio",
  "Cinema",
  "Television",
  "Internet",
  "Social media",
  "Direct observation",
];
const written = new Set([
  "Letter",
  "Manuscript",
  "Newspaper",
  "Book",
  "Pamphlet",
]);
const floor = {
  Telegraph: 1700,
  Radio: 1800,
  Cinema: 1800,
  Television: 1800,
  Internet: 1900,
  "Social media": 1900,
};
const grades = [
  "Documented",
  "Strongly supported",
  "Reasonably inferred",
  "Speculative",
  "Disputed",
  "Unknown",
];
const adjustments = {
  Density: "Population density and gathering opportunities",
  Economy: "Affordability and economic access",
  Culture: "Cultural relevance to this audience",
  Religion: "Access through religious communities",
  Politics: "Political access restrictions",
  Migration: "Contact through migration",
  Transport: "Transport infrastructure and seasonal access",
  Popularity: "Contemporary circulation or popularity",
  Oral: "Access through spoken transmission",
  Censorship: "Survival of the message under suppression",
  Reliability: "Reliability of documentation",
  Representativeness: "How well records cover the selected audience",
  Survival: "Resilience to archival survival bias",
  Availability: "Amount of supporting evidence",
};
const evidenceKeys = [
  "Reliability",
  "Representativeness",
  "Survival",
  "Availability",
];
const ratings = ["Belief", "Credibility", "Quality", "Confidence"];
const text = (s, n = 2000) =>
  String(s || "")
    .trim()
    .slice(0, n);
function cleanRoute(input, year) {
  const start = Number(input.start),
    end = Number(input.end);
  const channel = text(input.channel),
    grade = text(input.grade);
  if (!channels.includes(channel) || !grades.includes(grade))
    throw Error("Choose a channel and evidence assessment");
  if (
    ![start, end].every((n) => Number.isInteger(n) && n !== 0) ||
    start < year ||
    end < start ||
    end > new Date().getFullYear() ||
    start < (floor[channel] || -1e6)
  )
    throw Error(
      "Check circulation dates against the event, channel and present year",
    );
  const url = new URL(input.url);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw Error("Use a public web citation");
  const stops = input.stops.map((s) => ({
    name: text(s.name, 120),
    days: Number(s.days),
  }));
  if (
    !stops.length ||
    stops.length > 32 ||
    stops.some(
      (s) =>
        !s.name || !Number.isFinite(s.days) || s.days < 0 || s.days > 365000,
    )
  )
    throw Error("Provide up to 32 named stops with nonnegative journey days");
  const r = { start, end, channel, grade, url: url.href, stops };
  for (const key of [
    "citation",
    "claim",
    "limitations",
    "audience",
    "language",
    "conflict",
    "classification",
    "published",
    "sourcePlace",
  ])
    r[key] = text(input[key]);
  if (
    !r.claim ||
    !r.citation ||
    !r.limitations ||
    !r.published ||
    !r.sourcePlace
  )
    throw Error(
      "Provide a claim, author or source, date, place and limitations",
    );
  r.assessments = {};
  for (const key of [...Object.keys(adjustments), ...ratings]) {
    const v = input.assessments?.[key];
    if (!v) continue;
    const score = Number(v.score),
      reason = text(v.reason);
    if (!reason || !Number.isFinite(score) || score < 0 || score > 100)
      throw Error(
        "Provide a rationale and a score from 0 through 100 for " + key,
      );
    r.assessments[key] = { score, reason };
  }
  return r;
}
function routeScore(route, p, weights, year) {
  const { start, end, channel, stops } = route;
  const days = stops.reduce((sum, s) => sum + s.days, 0);
  const gap = year - start - (year > 0 && start < 0 ? 1 : 0);
  const read = written.has(channel);
  const block =
    gap < 0 || Math.floor(days / 365.25) > gap
      ? "Not yet available by this year"
      : year > end
        ? "Outside supported circulation"
        : read && p.literacy === "None"
          ? "Direct reading excluded"
          : "";
  const tokens = (s) =>
    String(s || "")
      .toLowerCase()
      .split(/[,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);
  const match = (a, b) =>
    !a || !b ? 1 : tokens(a).some((t) => tokens(b).includes(t)) ? 1 : 0.45;
  const values = {
    Transmission: 0.8 ** (stops.length - 1),
    Social: match(route.audience, p.occupation),
    Literacy: read && p.literacy === "Limited" ? 0.6 : 1,
    Language: match(route.language, read ? p.written : p.spoken),
    Network: channel === "Merchant" && p.trade === "Low" ? 0.4 : 1,
    Institution:
      ["School", "Sermon"].includes(channel) && p.access === "Low" ? 0.5 : 1,
  };
  const assessments = route.assessments || {};
  const modifiers = [];
  for (const [key, a] of Object.entries(assessments)) {
    if (ratings.includes(key)) continue;
    if (evidenceKeys.includes(key))
      modifiers.push(
        (a.score / 100) ** Math.max(0, Math.min(3, weights[key] ?? 1)),
      );
    else values[key] = a.score / 100;
  }
  const confidence = assessments.Confidence
    ? Math.round(
        assessments.Confidence.score * modifiers.reduce((n, v) => n * v, 1),
      )
    : null;
  const parts = Object.entries(values).map(([key, v]) => [
    key,
    v ** Math.max(0, Math.min(3, weights[key] ?? 1)),
  ]);
  const score = block
    ? 0
    : Math.round(100 * parts.reduce((a, [, v]) => a * v, 1));
  return { days, parts, score, block, confidence };
}
module.exports = {
  adjustments,
  ratings,
  cleanRoute,
  routeScore,
  channels,
  grades,
};
