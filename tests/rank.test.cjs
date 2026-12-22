const test = require("node:test"),
  assert = require("node:assert/strict");
const { rank, records, factors } = require("../engine.cjs");
test("records have provenance and bounded scores", () => {
  for (const r of rank()) {
    assert.ok(
      r.limit &&
        r.kind &&
        r.place &&
        r.source &&
        new URL(r.url).protocol === "https:",
    );
    assert.ok(r.start <= r.end);
    for (const k of ["exposure", "confidence", "evidence", "credibility"])
      assert.ok(r[k] >= 0 && r[k] <= 100);
    assert.equal(r.belief, null);
  }
  assert.equal(records.length, 7);
});
test("scope refuses extrapolation", () => {
  for (const p of [
    { year: "1550" },
    { location: "London" },
    { territory: "Pandya" },
    { from: "1210", to: "1200" },
    { year: "abc" },
  ])
    assert.deepEqual(rank(p), []);
});
test("search and differential access", () => {
  const q = "What lies beyond my kingdom?";
  const find = (p) => rank(p, {}, q).find((r) => r.channel === "Merchants");
  assert.ok(
    find({ occupation: "merchant" }).exposure >
      find({ occupation: "farmer" }).exposure,
  );
  assert.equal(rank({}, {}, "television").length, 0);
});
test("reading gate survives zero weights", () => {
  const r = rank(
    { literacy: "None" },
    Object.fromEntries(Object.keys(factors).map((k) => [k, 0])),
  ).find((r) => r.channel === "Inscription");
  assert.equal(r.exposure, 0);
});
test("weight changes do not change evidence or credibility", () => {
  const find = (w) => rank({}, w).find((r) => r.channel === "Merchants");
  const a = find({}),
    b = find({ Distance: 3 });
  assert.ok(a.exposure > b.exposure);
  assert.equal(a.evidence, b.evidence);
  assert.equal(a.credibility, b.credibility);
});
test("later date weakens continuity", () => {
  const score = (year) => rank({ year }).find((r) => r.id === 5).confidence;
  assert.ok(score(1200) > score(1270));
});
test("assistant supports both response formats without sending credentials to Ollama", async (t) => {
  const ask = require("../providers.cjs");
  const fetch = t.mock.method(global, "fetch", async () => ({
    ok: true,
    json: async () => ({ message: { content: "local" } }),
  }));
  assert.equal(await ask({ key: "secret" }), "local");
  assert.equal(
    fetch.mock.calls[0].arguments[1].headers.Authorization,
    undefined,
  );
  fetch.mock.mockImplementation(async () => ({
    ok: true,
    json: async () => ({ choices: [{ message: { content: "remote" } }] }),
  }));
  assert.equal(
    await ask({ endpoint: "https://example.org", key: "test" }),
    "remote",
  );
  await assert.rejects(ask({ endpoint: "http://example.org" }));
});
