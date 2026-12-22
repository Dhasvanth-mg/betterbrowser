const test = require("node:test"),
  assert = require("node:assert/strict");
const { parseAnnual, trends, nearby } = require("../world.cjs");
test("annual lists preserve source ranks and market, decode text", () => {
  const html =
    '<button data-locale="FR" data-topic="Arts &amp; music"><svg></svg></button><ol class="list-container"><li data-list-index="3"><h4>R&amp;B</h4></li></ol>';
  assert.deepEqual(parseAnnual(html, "FR"), [
    { category: "Arts & music", entries: [{ rank: 3, term: "R&B" }] },
  ]);
  assert.deepEqual(parseAnnual(html, "IN"), []);
});
test("do not report redirected global results as local", async (t) => {
  t.mock.method(global, "fetch", async () => ({
    ok: true,
    url: "https://trends.withgoogle.com/year-in-search/2005/",
    text: async () => {
      throw Error("wrong market");
    },
  }));
  assert.deepEqual((await trends({ year: 2005, code: "FR" })).lists, []);
});
test("reject invalid markets, dates, radii and coordinates", async () => {
  await assert.rejects(trends({ year: 1250, code: "IN" }));
  await assert.rejects(trends({ year: 2024, code: "../" }));
  const args = { lat: 0, lon: 0, radius: 20, from: -500, to: 1200 };
  for (const overrides of [
    { lat: 91 },
    { lon: -182 },
    { radius: 251 },
    { to: -505 },
    { from: 0 },
    { from: NaN },
  ])
    await assert.rejects(nearby({ ...args, ...overrides }));
});
test("merge types on one dated item and preserve BCE year", async (t) => {
  const row = {
    item: { value: "https://www.wikidata.org/entity/Q1" },
    loc: { value: "Point(12.4 41.9)" },
    date: { value: "-0044-03-15T00:00:00Z" },
    prop: { value: "http://www.wikidata.org/prop/direct/P585" },
  };
  t.mock.method(global, "fetch", async () => ({
    ok: true,
    text: async () =>
      JSON.stringify({
        results: {
          bindings: ["a", "b"].map((value) => ({
            ...row,
            typeLabel: { value },
          })),
        },
      }),
  }));
  const result = await nearby({
    lat: 41.9,
    lon: 12.4,
    radius: 15,
    from: -55,
    to: -30,
  });
  assert.deepEqual(result.rows[0].types, ["a", "b"]);
  assert.equal(result.rows[0].year, -44);
});
