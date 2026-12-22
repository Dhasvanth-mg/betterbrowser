const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { createStore } = require("../cases.cjs");

const page = (body = "<p>claim</p>") => ({
  getURL: () => "https://example.org/a",
  getTitle: () => "A page",
  capturePage: async () => ({ isEmpty: () => false, toPNG: () => Buffer.from("png") }),
  savePage: async (file) => fs.writeFileSync(file, body),
});
function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bb-cases-"));
  const db = new DatabaseSync(":memory:");
  db.exec(fs.readFileSync(path.join(__dirname, "../migrations/001.sql"), "utf8"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return { store: createStore(db, dir), dir };
}

test("a capture records hashes and reports later changes", async (t) => {
  const { store, dir } = setup(t);
  const c = await store.capture(page());
  assert.equal(c.url, "https://example.org/a");
  assert.match(c.files["page.mhtml"], /^[0-9a-f]{64}$/);
  assert.match(c.at, /Z$/);
  assert.deepEqual(store.verify(c.id), { "page.mhtml": "unchanged", "screenshot.png": "unchanged" });
  fs.appendFileSync(path.join(dir, c.id, "page.mhtml"), "edited");
  fs.rmSync(path.join(dir, c.id, "screenshot.png"));
  assert.deepEqual(store.verify(c.id), { "page.mhtml": "changed", "screenshot.png": "missing" });
});

test("a failed capture leaves nothing behind", async (t) => {
  const { store, dir } = setup(t);
  const broken = { ...page(), savePage: async () => { throw Error("disk"); } };
  await assert.rejects(store.capture(broken), /disk/);
  assert.equal(fs.readdirSync(dir).length, 0);
  assert.equal(store.all().captures.length, 0);
});

test("links need two entities and captured evidence", async (t) => {
  const { store } = setup(t);
  const made = store.saveCase({ name: "Trial" });
  const cap = await store.capture(page(), { caseId: made.id });
  const entities = [
    { id: "a", type: "Person", label: "Ana" },
    { id: "b", type: "Place", label: "Pier", lat: "13.1", lon: "80.3", date: "2024-03-01" },
  ];
  const link = { from: "a", to: "b", label: "seen at", reliability: "B", credibility: "2", captures: [cap.id] };
  const saved = store.saveCase({ ...made, entities, links: [link] });
  assert.equal(saved.entities[1].lat, 13.1);
  assert.equal(store.all().cases[0].links[0].credibility, 2);
  for (const bad of [{ captures: [] }, { captures: ["nope"] }, { to: "zz" }, { reliability: "Z" }])
    assert.throws(() => store.saveCase({ ...saved, links: [{ ...link, ...bad }] }));
  assert.throws(() => store.saveCase({ ...saved, entities: [{ ...entities[0], date: "2024-02-31" }] }));
  assert.throws(() => store.saveCase({ ...saved, entities: [{ ...entities[0], lat: "95", lon: "0" }] }));
  assert.throws(() => store.removeCapture(cap.id), /cite/);
  store.deleteCase(made.id);
  assert.equal(store.all().captures[0].caseId, "");
  store.removeCapture(cap.id);
  assert.equal(store.all().captures.length, 0);
});
