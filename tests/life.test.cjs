const test = require("node:test"),
  assert = require("node:assert/strict");
const { profile, assemble, elapsed } = require("../life.cjs");
const { classify } = require("../media.cjs");
test("rate limits pause one service while other sources remain available", async (t) => {
  const { publicFetch } = require("../world.cjs");
  const send = t.mock.method(global, "fetch", async (url) =>
    url.includes("limited.test")
      ? new Response("", { status: 429, headers: { "Retry-After": "90" } })
      : new Response("available"),
  );
  await assert.rejects(publicFetch("https://limited.test/one"), /rate limited/);
  await assert.rejects(publicFetch("https://limited.test/two"), /rate limited/);
  assert.equal((await publicFetch("https://other.test/")).status, 200);
  assert.equal(send.mock.callCount(), 2);
});
const school = {
  role: "School",
  name: "University of Chicago",
  place: "Chicago",
  start: 1971,
  years: 4,
  subjects: "labor",
};
const chicago = (life) => assemble({ location: "Chicago", year: "1973", life });
test("Chicago sources span all four paths without requiring a live service", () => {
  const { items } = chicago({});
  assert.equal(items.length, 13);
  assert.equal(new Set(items.map((r) => r.channel)).size, 4);
  assert.ok(
    items.every(
      (r) =>
        r.year === 1973 &&
        r.fact &&
        r.limit &&
        new URL(r.url).protocol === "https:",
    ),
  );
  assert.equal(assemble({ location: "Chicago", year: "1974" }).items.length, 0);
  assert.equal(assemble({ location: "Paris", year: "1973" }).items.length, 0);
});
test("campus overlap raises relevant items, years outside attendance do not", () => {
  const schoolItems = chicago({ events: [school] }).items;
  assert.equal(schoolItems[0].institution, school.name);
  assert.match(schoolItems[0].reasons.join(" "), /year 3/);
  for (const start of [1950, 1974])
    assert.ok(
      chicago({ events: [{ ...school, start }] }).items.every(
        (r) => !r.via.length,
      ),
    );
  assert.ok(
    chicago({ events: [{ ...school, place: "Toronto" }] }).items.every(
      (r) => !r.via.length,
    ),
  );
});
test("historical residence preserves earlier encounters across moves without assuming future ones", () => {
  const past = { ...school, role: "Residence", start: 1968, years: 4 };
  const { items } = assemble({
    location: "London",
    year: "1973",
    life: { events: [past] },
  });
  assert.deepEqual(items.map((r) => r.year).sort(), [1968, 1970]);
  assert.ok(items.every((r) => r.prior));
  assert.equal(
    assemble({ location: "London", year: "1965", life: { events: [past] } })
      .items.length,
    0,
  );
});
test("direct channel exclusion leaves other channels intact", () => {
  const { items } = chicago({ access: { Radio: "None" } });
  assert.ok(
    items.filter((i) => i.medium === "Radio").every((i) => i.barriers.length),
  );
  assert.ok(items.some((i) => i.medium === "Print" && !i.barriers.length));
  assert.ok(
    chicago({ birth: 1974 }).items.every((r) =>
      r.barriers.includes("Predates birth"),
    ),
  );
});
test("skip year zero and reject impossible histories", () => {
  const p = profile({ events: [{ ...school, start: -1, years: 2 }] });
  assert.equal(p.events[0].end, 1);
  assert.equal(elapsed(-1, 1), 1);
  for (const data of [
    { birth: 1972, events: [school] },
    { events: [{ ...school, years: 0 }] },
    { events: [{ ...school, start: 0 }] },
  ])
    assert.throws(() => profile(data));
});
test("encounters persist across places and dates and require safe citation URLs", () => {
  const record = {
    place: "Kyoto",
    year: 1965,
    channel: "Read",
    title: "Test journal",
    topic: "Botany",
  };
  const life = JSON.stringify(profile({ encounters: [record] }));
  assert.ok(
    chicago(life).items.some((r) => r.personal && r.title === "Test journal"),
  );
  assert.equal(
    assemble({ location: "Kyoto", year: 1964, life }).items.length,
    0,
  );
  assert.throws(() =>
    profile({ encounters: [{ ...record, url: "file:///private" }] }),
  );
});
test("archive matches are leads only and anachronistic recordings are excluded", () => {
  const d = {
    title: "London interview",
    year: 1965,
    mediatype: "audio",
    identifier: "test",
  };
  const item = classify(d, "London, UK", 1965, 1965);
  assert.ok(item.lead);
  assert.equal(item.channel, "Heard");
  assert.equal(classify(d, "Chicago", 1965, 1965), undefined);
  assert.equal(classify({ ...d, year: 1450 }, "London", 1400, 1500), undefined);
});
test("sparse regions stay empty instead of borrowing evidence", () => {
  assert.equal(assemble({ location: "Kyoto", year: "1250" }).items.length, 0);
  assert.equal(
    assemble({ location: "Kaveri delta", year: "1250" }).items.length,
    7,
  );
});
