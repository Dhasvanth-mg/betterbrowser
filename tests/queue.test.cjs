const test = require("node:test"),
  assert = require("node:assert/strict");
const { world } = require("../world.cjs");

test("a busy lookup queue delays searches instead of failing, newest first", async (t) => {
  const open = [],
    started = [];
  t.mock.method(global, "fetch", (url) => {
    started.push(new URL(url).searchParams.get("name"));
    return new Promise((resolve) =>
      open.push(() => resolve(Response.json({ results: [] }))),
    );
  });
  const jobs = ["a", "b", "c", "d", "e", "f"].map((name) =>
    world({ action: "places", name }),
  );
  const settled = Promise.all(jobs);
  const tick = () => new Promise((r) => setImmediate(r));
  await tick();
  assert.deepEqual(started, ["a", "b", "c", "d"]);
  open.shift()();
  for (let i = 0; i < 5; i++) await tick();
  assert.equal(started[4], "f");
  while (open.length) {
    open.shift()();
    for (let i = 0; i < 5; i++) await tick();
  }
  assert.equal((await settled).length, 6);
});
