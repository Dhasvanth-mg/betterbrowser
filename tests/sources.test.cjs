const test = require("node:test"),
  assert = require("node:assert/strict");
const { books } = require("../ngrams.cjs");
const { extract } = require("../inspect.cjs");
const { nearby } = require("../world.cjs");
test("print series require complete annual observations", async () => {
  const input = {
    terms: "railway, telegraph",
    from: 1899,
    to: 1901,
    corpus: "en",
  };
  const fetch = async (url) => {
    assert.ok(url.includes("smoothing=0"));
    return JSON.stringify([{ ngram: "railway", timeseries: [1e-7, 2e-7, 0] }]);
  };
  assert.equal((await books(input, fetch)).series[0].timeseries.length, 3);
  await assert.rejects(books({ ...input, to: 1910 }, fetch));
  await assert.rejects(books({ ...input, corpus: "unknown" }, fetch));
  await assert.rejects(books({ ...input, terms: "term*" }, fetch));
});
test("source inspection preserves multiple dates, uncertainty and reference URLs", () => {
  const statement = (time, precision) => ({
    rank: "normal",
    mainsnak: { datavalue: { value: { time, precision } } },
  });
  const a = statement("-0700-00-00T00:00:00Z", 7),
    b = statement("-0660-00-00T00:00:00Z", 9);
  b.references = [
    {
      snaks: {
        P854: [
          { property: "P854", datavalue: { value: "https://example.org/" } },
        ],
      },
    },
  ];
  const rows = extract({ lastrevid: 123, claims: { P1249: [a, b] } }, "P1249");
  assert.equal(rows[0].precision, "century");
  assert.equal(rows[0].year, -700);
  assert.equal(rows[0].references.length, 0);
  assert.equal(rows[1].references[0][0].url, "https://example.org/");
  assert.ok(rows[1].url.endsWith("/123#P1249"));
});
test("advanced layers use only validated query parameters", async (t) => {
  const args = {
    layer: "published",
    lat: 45,
    lon: 2,
    from: 1700,
    to: 1750,
    radius: 10,
    offset: 300,
    language: "fr",
  };
  const fetch = t.mock.method(global, "fetch", async () => ({
    ok: true,
    text: async () => '{"results":{"bindings":[]}}',
  }));
  await assert.rejects(nearby({ ...args, language: "something invalid" }));
  await assert.rejects(nearby({ ...args, offset: 3001 }));
  assert.equal(fetch.mock.calls.length, 0);
  await nearby(args);
  const query = new URL(fetch.mock.calls[0].arguments[0]).searchParams.get(
    "query",
  );
  assert.ok(
    query.includes("wdt:P291") &&
      query.includes("wdt:P577") &&
      query.includes("OFFSET 300") &&
      query.includes("fr,en,mul"),
  );
});
