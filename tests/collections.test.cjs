const assert = require("node:assert/strict"),
  test = require("node:test");
const {
  readCollection,
  selectRecords,
  distance,
} = require("../collections.cjs");
const { snapshot } = require("../borders.cjs");
const { cleanRoute, routeScore } = require("../routes.cjs");
const row = {
  id: "Q1",
  year: -10,
  kind: "Inception",
  place: "Test",
  title: "Market",
  lat: 0,
  lon: 179.9,
  types: ["Building"],
  url: "file:///invalid",
};
const raw = JSON.stringify({
  rows: [row, { ...row, id: "Q2", year: 2 }],
  from: -50,
  to: 10,
  lat: 0,
  lon: -179.9,
  radius: 100,
});
const route = {
  start: -9,
  end: 5,
  channel: "Manuscript",
  language: "Tamil",
  citation: "Test",
  url: "https://example.org/",
  published: "unknown",
  sourcePlace: "Test",
  limitations: "Test",
  grade: "Disputed",
  claim: "Test",
  stops: [
    { name: "First", days: 30 },
    { name: "Second", days: 20 },
  ],
};
test("choose earlier map, never interpolate across changes", () => {
  assert.equal(snapshot(1250), 1200);
  assert.equal(snapshot(-250), -300);
  assert.throws(() => snapshot(0));
});
test("collection dates skip year zero and search by type", () => {
  const rows = selectRecords({ collection: raw, to: "1" }, {}, "building");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].age, 10);
  assert.equal(rows[0].exposure, null);
  assert.ok(rows[0].km > 22 && rows[0].km < 23);
  assert.equal(selectRecords({ collection: raw, to: "11" }).length, 0);
  assert.equal(
    selectRecords({ collection: raw }, { Distance: 0, Time: 0 })[0].relevance,
    100,
  );
});
test("import rebuilds item links and checks geographic validity", () => {
  assert.equal(
    readCollection(raw).rows[0].url,
    "https://www.wikidata.org/wiki/Q1",
  );
  assert.throws(() => readCollection(raw.replace("179.9", "260")));
  assert.throws(() => readCollection(raw.replace("Q1", "other")));
});
test("refuse malformed, earlier or anachronistic channel claims", () => {
  for (const v of [
    { channel: "Radio" },
    { start: -12 },
    { stops: [] },
    { url: "file:///bad" },
    { claim: "" },
    { end: 0 },
  ])
    assert.throws(() => cleanRoute({ ...route, ...v }, -10));
});
test("access gates, relays and language compatibility are separate", () => {
  const a = cleanRoute(route, -10);
  assert.equal(
    routeScore(a, { literacy: "None" }, { Literacy: 0 }, 1).score,
    0,
  );
  assert.equal(routeScore(a, { written: "Tamil" }, {}, 1).score, 80);
  assert.equal(routeScore(a, { written: "Greek" }, {}, 1).score, 36);
  assert.equal(routeScore(a, {}, {}, 6).score, 0);
  assert.equal(routeScore(a, {}, {}, -10).score, 0);
  assert.equal(routeScore(a, {}, { Transmission: 0 }, 1).score, 100);
});
test("evidence survives serialization without becoming a belief estimate", () => {
  const c = JSON.parse(raw);
  c.rows[0].route = route;
  const r = selectRecords(
    { collection: JSON.stringify(c), to: "1" },
    {},
    "manuscript",
  )[0];
  assert.equal(r.scenario.days, 50);
  assert.equal(r.belief, null);
});
test("researcher confidence modifiers never alter route access or belief", () => {
  const assessment = (score) => ({ score, reason: "Source discussion" });
  const r = cleanRoute(
    {
      ...route,
      assessments: {
        Confidence: assessment(80),
        Survival: assessment(50),
        Belief: assessment(25),
        Economy: assessment(50),
      },
    },
    -10,
  );
  const s = routeScore(r, {}, {}, 1);
  assert.equal(s.confidence, 40);
  assert.equal(s.score, 40);
  assert.equal(routeScore(r, {}, { Survival: 0 }, 1).confidence, 80);
  assert.equal(routeScore(r, {}, { Survival: 0 }, 1).score, 40);
  assert.equal(r.assessments.Belief.score, 25);
  assert.throws(() =>
    cleanRoute({ ...route, assessments: { Quality: { score: 100 } } }, -10),
  );
});
