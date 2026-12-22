const test = require("node:test"),
  assert = require("node:assert/strict");
const news = require("../news.cjs");

const item = (title, domain, source = domain, date = new Date().toUTCString()) =>
  `<item><title>${title} - ${source}</title><link>https://news.google.com/rss/articles/${encodeURIComponent(title)}</link><pubDate>${date}</pubDate><source url="https://www.${domain}">${source}</source></item>`;

test("feed items lose the outlet suffix and unsafe links", () => {
  const xml = item("Rates &amp; prices rise", "reuters.com", "Reuters", "Mon, 21 Dec 2026 10:00:00 GMT") +
    `<item><title>Bad</title><link>javascript:alert(1)</link><source url="https://x.org">X</source></item>`;
  assert.deepEqual(news.parseFeed(xml).map((r) => [r.title, r.domain, r.date]), [["Rates & prices rise", "reuters.com", "2026-12-21"]]);
});

test("keywords drop filler and the site name", () => {
  assert.equal(news.keywords("Why the US Senate is voting on a new tariff bill today | Example Times"), "US Senate voting tariff bill");
});

test("outlets are rated, subdomains included, and the reader can change a rating", () => {
  const rate = (domain, over) => news.describe({ domain, outlet: domain }, over);
  assert.equal(rate("radio.foxnews.com").lean, "Right");
  assert.equal(rate("aljazeera.com").funding, "state");
  assert.equal(rate("aljazeera.com").lean, "");
  assert.equal(rate("unknown.example").lean, "");
  assert.equal(rate("cnn.com", { "cnn.com": "Centre" }).lean, "Centre");
  assert.equal(rate("cnn.com", { "cnn.com": "Unrated" }).lean, "");
});

test("coverage is grouped by side and country, and failures are reported", async (t) => {
  t.mock.method(global, "fetch", async (url) => {
    const u = new URL(url);
    if (u.hostname === "api.gdeltproject.org") return new Response("slow down", { status: 500 });
    const q = u.searchParams.get("q");
    let xml = "";
    if (q.includes("site:foxnews.com"))
      xml = [1, 2, 3, 4, 5].map((n) => item("Tariff tax hits families " + n, "foxnews.com", "Fox News")).join("") +
        item("Tariff tax angers voters", "breitbart.com") + item("Tariff tax debate grows", "dailywire.com");
    else if (q.includes("site:nytimes.com"))
      xml = [1, 2, 3].map((n) => item("Tariff protections shield Ohio workers " + n, ["nytimes.com", "cnn.com", "npr.org"][n - 1])).join("");
    else if (q.includes("site:aljazeera.com")) xml = item("Tariff worries spread in Ohio", "dw.com");
    return new Response("<rss>" + xml + "</rss>");
  });
  const r = await news.crossReference({ query: "tariff (site:evil.example)" });
  assert.equal(r.query, "tariff");
  assert.equal(r.groups.Right.filter((i) => i.domain === "foxnews.com").length, 3);
  assert.equal(r.groups["Lean left"].length, 3);
  assert.equal(r.groups.Left.length, 0);
  assert.equal(r.international[0].country, "Germany");
  assert.ok(r.framing.Right.includes("tax"));
  assert.ok(!r.framing["Lean left"].includes("tax"));
  assert.ok(r.related.some((x) => x.term === "Ohio"));
  assert.equal(r.failures.length, 1);
  assert.match(r.failures[0], /GDELT returned 500/);
});

test("stories older than the chosen window are left out", async (t) => {
  t.mock.method(global, "fetch", async (url) =>
    new URL(url).hostname === "news.google.com"
      ? new Response("<rss>" + item("Tariff old story", "vox.com", "Vox", "Sun, 28 Sep 2025 10:00:00 GMT") + item("Tariff new story", "vox.com") + "</rss>")
      : new Response("Please limit requests"),
  );
  const month = await news.crossReference({ query: "tariff quota", window: "30d" });
  assert.deepEqual(month.groups.Left.map((i) => i.title), ["Tariff new story"]);
  assert.match(month.failures[0], /GDELT said: Please limit requests/);
  const all = await news.crossReference({ query: "tariff quota", window: "any" });
  assert.equal(all.groups.Left.length, 2);
});

test("a repeated search does not ask the sources again", async (t) => {
  let calls = 0;
  t.mock.method(global, "fetch", async () => {
    calls++;
    return new Response("<rss></rss>");
  });
  await news.crossReference({ query: "harbour dredging" });
  const first = calls;
  await news.crossReference({ query: "harbour dredging" });
  assert.equal(calls, first);
});

test("an empty search is refused", async () => {
  await assert.rejects(news.crossReference({ query: "  " }), /Enter a few words/);
});
