// Finds how a story is covered elsewhere: by political lean, by country, and
// for its economic and social effects. Works from headlines only.
const { decode } = require("he");
const { publicFetch } = require("./world.cjs");
const outlets = require("./data/outlets.json");

const leans = ["Left", "Lean left", "Centre", "Lean right", "Right"];
const domestic = ["US", "United States"];
// Days searched. Google applies when: loosely, so dates are checked again here.
const windows = { "7d": 7, "30d": 30, any: 0 };
const agent = { "User-Agent": "BetterBrowser/0.4 (personal news reader)" };
const stop = new Set(
  "a an the and or but nor of to in on for with at by from as is are was were be been being has have had will would could should may might must can do does did it its this that these those after before over under into onto about amid between against says say said new how why what who when where which more most than then them they their his her he she we you your our up down out off not no vs via live updates update latest news opinion analysis video watch report reports first one two so if all still just also here there".split(" "),
);
const words = (s) =>
  String(s)
    .replace(/['’]s\b/g, "")
    .match(/[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}'’.-]*/gu)
    ?.map((w) => w.replace(/[.'’-]+$/, "")) || [];
const meaningful = (s) =>
  words(s).filter((w) => !stop.has(w.toLowerCase()) && (w.length > 2 || /^[A-Z]{2}$/.test(w)));

function keywords(headline) {
  // Drop a trailing " | Site name" before choosing words.
  const clean = String(headline).replace(/\s+[|–—-]\s+[^|–—-]{2,40}$/u, "");
  return [...new Set(meaningful(clean))].slice(0, 5).join(" ");
}

const host = (url) => {
  try {
    const u = new URL(url);
    return ["http:", "https:"].includes(u.protocol) ? u.hostname.replace(/^www\./, "") : "";
  } catch {
    return "";
  }
};
const outletFor = (domain) =>
  outlets.find((o) => domain === o.domain || domain.endsWith("." + o.domain));

function parseFeed(xml) {
  const tag = (block, name) =>
    decode((block.match(new RegExp("<" + name + "(?:\\s[^>]*)?>([^]*?)</" + name + ">")) || [])[1] || "").trim();
  const items = [];
  for (const [, block] of String(xml).matchAll(/<item>([^]*?)<\/item>/g)) {
    const outlet = tag(block, "source"),
      domain = host(decode((block.match(/<source url="([^"]+)"/) || [])[1] || "")),
      url = tag(block, "link");
    let title = tag(block, "title");
    if (outlet && title.endsWith(" - " + outlet)) title = title.slice(0, -outlet.length - 3);
    const time = Date.parse(tag(block, "pubDate"));
    if (title && domain && host(url))
      items.push({ title, url, outlet: outlet || domain, domain, date: time ? new Date(time).toISOString().slice(0, 10) : "" });
  }
  return items;
}

function describe(item, overrides = {}) {
  const known = outletFor(item.domain);
  const key = known?.domain || item.domain;
  return {
    ...item,
    key,
    outlet: known?.name || item.outlet,
    lean: (leans.includes(overrides[key]) && overrides[key]) || (overrides[key] === "Unrated" ? "" : known?.lean || ""),
    country: known?.country || item.country || "",
    funding: known?.funding || "",
  };
}

const searchUrl = (q) =>
  "https://news.google.com/rss/search?" + new URLSearchParams({ q, hl: "en-US", gl: "US", ceid: "US:en" });
const topicUrl = (topic) =>
  "https://news.google.com/rss/headlines/section/topic/" + topic + "?hl=en-US&gl=US&ceid=US:en";

async function feed(url) {
  const res = await publicFetch(url, { headers: agent, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw Error("Google News returned " + res.status);
  return parseFeed(await res.text());
}
async function gdelt(query, days) {
  const url =
    "https://api.gdeltproject.org/api/v2/doc/doc?" +
    new URLSearchParams({
      query,
      mode: "artlist",
      format: "json",
      maxrecords: "60",
      sort: "hybridrel",
      timespan: days === 7 ? "1w" : days === 30 ? "1m" : "3m",
    });
  const res = await publicFetch(url, { headers: agent, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw Error("GDELT returned " + res.status);
  // Refusals arrive as plain sentences with a success status.
  const body = await res.text();
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    throw Error("GDELT said: " + body.trim().slice(0, 140));
  }
  return (data.articles || [])
    .filter((a) => a.title && host(a.url))
    .map((a) => ({
      title: String(a.title),
      url: a.url,
      outlet: host(a.url),
      domain: host(a.url),
      country: String(a.sourcecountry || ""),
      language: String(a.language || ""),
      date: /^\d{8}/.test(a.seendate) ? a.seendate.replace(/^(\d{4})(\d\d)(\d\d).*/, "$1-$2-$3") : "",
    }));
}

// Closest headlines first, one copy each, and no outlet more than three times.
function tidy(items, query, limit) {
  const wanted = meaningful(query).map((w) => w.toLowerCase());
  const overlap = (t) => {
    const has = new Set(words(t).map((w) => w.toLowerCase()));
    return wanted.filter((w) => has.has(w)).length;
  };
  const seen = new Set(),
    count = {},
    out = [];
  for (const item of [...items].sort((a, b) => overlap(b.title) - overlap(a.title) || b.date.localeCompare(a.date))) {
    const id = item.title.toLowerCase().replace(/\W+/g, "");
    if (seen.has(id) || (count[item.key] || 0) >= 3) continue;
    seen.add(id);
    count[item.key] = (count[item.key] || 0) + 1;
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}

// Words one side uses in its headlines that the others mostly do not.
function framing(groups, query) {
  const skip = new Set(meaningful(query).map((w) => w.toLowerCase()));
  const counts = (items) => {
    const c = new Map();
    for (const item of items)
      for (const w of new Set(meaningful(item.title).map((x) => x.toLowerCase())))
        if (!skip.has(w)) c.set(w, (c.get(w) || 0) + 1);
    return c;
  };
  return Object.fromEntries(
    leans.map((lean) => {
      const mine = groups[lean] || [];
      const theirs = counts(leans.filter((l) => l !== lean).flatMap((l) => groups[l] || []));
      const found = [...counts(mine)]
        .filter(([w, n]) => n >= 2 && n > (theirs.get(w) || 0))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([w]) => w);
      return [lean, mine.length >= 3 ? found : []];
    }),
  );
}

// Names and subjects that keep appearing beside the story.
function related(items, query) {
  const skip = new Set(meaningful(query).map((w) => w.toLowerCase()));
  const c = new Map();
  for (const item of items) {
    const found = new Map();
    for (const w of meaningful(item.title))
      if (w.length > 3 && /^\p{Lu}/u.test(w) && !skip.has(w.toLowerCase())) found.set(w.toLowerCase(), w);
    for (const [k, w] of found) c.set(k, { term: w, count: (c.get(k)?.count || 0) + 1 });
  }
  return [...c.values()]
    .filter((x) => x.count >= 3)
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);
}

async function inBatches(jobs, size) {
  const out = [];
  for (let i = 0; i < jobs.length; i += size)
    out.push(...(await Promise.all(jobs.slice(i, i + size).map((job) => job()))));
  return out;
}

// Google limits how often this computer may ask, so a repeat within ten
// minutes reuses the answer.
const recent = new Map();
async function crossReference({ query, window = "30d" }, overrides = {}) {
  query = String(query || "").replace(/[()"]/g, " ").replace(/\b(site|when):\S*/gi, " ").trim().slice(0, 160);
  if (!query) throw Error("Enter a few words about the story");
  const key = JSON.stringify([query, window, overrides]);
  const kept = recent.get(key);
  if (kept && Date.now() - kept.at < 600000) return kept.value;
  const days = windows[window] ?? 30;
  const when = days ? " when:" + days + "d" : "";
  const since = days ? new Date(Date.now() - (days + 1) * 86400000).toISOString().slice(0, 10) : "";
  const failures = [];
  const search = (label, q, source = () => feed(searchUrl(q + when))) => async () => {
    try {
      return (await source())
        .filter((item) => !since || !item.date || item.date >= since)
        .map((item) => describe(item, overrides));
    } catch (e) {
      failures.push(label + ": " + e.message);
      return [];
    }
  };
  const sites = (list) => "(" + list.map((o) => "site:" + o.domain).join(" OR ") + ")";
  // Outlets the reader has re-rated are searched on their new side.
  const rated = outlets.map((o) => describe({ domain: o.domain, outlet: o.name }, overrides));
  const domainsFor = (lean) => rated.filter((o) => o.lean === lean).map((o) => ({ domain: o.key }));
  const abroad = outlets.filter((o) => o.country && !o.lean && !domestic.includes(o.country));

  const sides = leans.filter((lean) => domainsFor(lean).length);
  const results = await inBatches(
    [
      ...sides.map((lean) => search(lean, query + " " + sites(domainsFor(lean)))),
      search("International", query + " " + sites(abroad)),
      search("General search", query),
      search("Economic impact", query + " (economy OR markets OR prices OR jobs OR trade)"),
      search("Social impact", query + " (protest OR communities OR health OR education OR rights)"),
      search("Worldwide (GDELT)", query, () => gdelt(query, days)),
    ],
    2,
  );
  const [international, general, economic, social, worldwide] = results.slice(sides.length);
  const everything = [...results.slice(0, sides.length).flat(), ...international, ...general];
  const groups = Object.fromEntries(
    leans.map((lean) => [lean, tidy(everything.filter((i) => i.lean === lean), query, 10)]),
  );
  const home = (i) => !i.country || domestic.includes(i.country);
  const unrated = [...general, ...worldwide].filter((i) => !i.lean && home(i));
  const elsewhere = [...international, ...general, ...worldwide].filter((i) => !i.lean && !home(i));
  const value = {
    query,
    window,
    searched: new Date().toISOString(),
    groups: { ...groups, Unrated: tidy(unrated, query, 12) },
    international: tidy(elsewhere, query, 30),
    economic: tidy(economic, query, 8),
    social: tidy(social, query, 8),
    framing: framing(groups, query),
    related: related([...everything, ...economic, ...social], query),
    failures,
  };
  // Only complete Google answers are kept. GDELT fails often and is optional.
  if (failures.every((f) => f.startsWith("Worldwide"))) {
    if (recent.size >= 20) recent.delete(recent.keys().next().value);
    recent.set(key, { at: Date.now(), value });
  }
  return value;
}

let tape = null;
async function ticker() {
  if (tape && Date.now() - tape.at < 300000) return tape.value;
  const failures = [];
  const lists = await Promise.all(
    ["WORLD", "BUSINESS"].map((topic) =>
      feed(topicUrl(topic)).catch((e) => {
        failures.push(e.message);
        return [];
      }),
    ),
  );
  const items = lists
    .flatMap((list, i) => list.slice(0, 12).map((item) => ({ ...describe(item), section: i ? "Business" : "World" })))
    .filter((item, i, all) => all.findIndex((x) => x.title === item.title) === i);
  const value = { items, failures };
  if (items.length && !failures.length) tape = { at: Date.now(), value };
  return value;
}

module.exports = { crossReference, ticker, parseFeed, keywords, describe, framing, related, leans };
