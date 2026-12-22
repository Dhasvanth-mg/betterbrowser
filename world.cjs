const { decode } = require("he");
const now = () => new Date().getFullYear();
const headers = {
  "User-Agent":
    "BetterBrowser/0.2 (https://github.com/Dhasvanth-mg/betterbrowser)",
};
const cache = new Map();
const cooldowns = new Map();
let requests = 0;
async function publicFetch(url, options) {
  const host = new URL(url).hostname;
  const until = cooldowns.get(host);
  if (until > Date.now())
    throw Error(host + " is rate limited. Try again after " + new Date(until).toLocaleTimeString());
  const response = await fetch(url, options);
  if (response.status === 429) {
    const hint = response.headers.get("Retry-After") || "";
    const at = /^\d+$/.test(hint) ? Date.now() + Number(hint) * 1000 : Date.parse(hint);
    const retry = Math.max(cooldowns.get(host) || 0, at > Date.now() ? at : Date.now() + 60000);
    cooldowns.set(host, retry);
    throw Error(host + " is rate limited. Try again after " + new Date(retry).toLocaleTimeString());
  }
  return response;
}
async function retrieve(url) {
  const old = cache.get(url);
  if (old && Date.now() - old.time < 3600000) return old.text;
  const response = await publicFetch(url, {
    headers,
    signal: AbortSignal.timeout(40000),
  });
  if (!response.ok)
    throw Error(
      "Source returned " +
        response.status +
        ". Retry later or narrow the search.",
    );
  if (response.url !== url && url.includes("/year-in-search/")) return "";
  const text = await response.text();
  if (cache.size >= 32) cache.delete(cache.keys().next().value);
  cache.set(url, { time: Date.now(), text });
  return text;
}
const check = (v, min, max) => {
  if (!Number.isFinite(v) || v < min || v > max)
    throw Error("Expected a number between " + min + " and " + max);
  return v;
};
function parseAnnual(html, code) {
  const lists = [];
  for (const m of html.matchAll(
    /data-locale="([A-Z]+)"\s+data-topic="([^"]+)"\s*>\s*<svg[^]*?<\/button>[^]{0,1500}?<ol class="list-container"[^>]*>([^]*?)<\/ol>/g,
  )) {
    if (m[1] !== code) continue;
    const entries = [];
    for (const item of m[3].matchAll(
      /data-list-index="(\d+)"[^]*?<h4[^>]*>([^]*?)<\/h4>/g,
    )) {
      const term = decode(item[2].replace(/<[^>]*>/g, "").trim());
      if (term) entries.push({ rank: +item[1], term });
    }
    if (entries.length) lists.push({ category: decode(m[2]), entries });
  }
  return lists;
}
async function trends({ year, code }) {
  check(year, 2001, now());
  if (!Number.isInteger(year) || !/^([A-Z]{2}|GLOBAL)$/.test(code))
    throw Error("Use a country code or GLOBAL");
  const url =
    "https://trends.withgoogle.com/year-in-search/" +
    year +
    "/" +
    (code === "GLOBAL" ? "" : code.toLowerCase() + "/");
  const html = await retrieve(url);
  return {
    url,
    code,
    year,
    lists: html.includes('rel="canonical" href="' + url + '"')
      ? parseAnnual(html, code)
      : [],
  };
}
async function places({ name }) {
  const data = JSON.parse(
    await retrieve(
      "https://geocoding-api.open-meteo.com/v1/search?count=12&name=" +
        encodeURIComponent(name.trim().slice(0, 120)),
    ),
  );
  return (data.results || []).map((r) => ({
    name: [r.name, r.admin1, r.country].filter(Boolean).join(", "),
    lat: r.latitude,
    lon: r.longitude,
    code: r.country_code || "GLOBAL",
  }));
}
const properties = {
  P571: "Inception",
  P585: "Point in time",
  P1619: "Opened",
  P580: "Start",
  P576: "Dissolved",
  P575: "Discovery",
  P577: "Published",
  P3999: "Closing",
  P1249: "First written record",
  P569: "Birth",
  P570: "Death",
};
async function nearby({
  lat,
  lon,
  from,
  to,
  radius,
  layer,
  language = "en",
  offset = 0,
}) {
  if (
    !/^[a-z]{2,3}(-[a-z]{2,8})?$/.test(language) ||
    !Number.isInteger(offset) ||
    offset < 0 ||
    offset > 3000
  )
    throw Error("Check language code and page");
  check(lat, -90, 90);
  check(lon, -180, 180);
  check(radius, 1, 250);
  check(from, -1000000, now());
  check(to, from, now());
  if (!Number.isInteger(from) || !Number.isInteger(to) || !from || !to)
    throw Error("Use whole years. There is no year zero.");
  const layers = new Map([
    ["P569", ["P19", ["P569"]]],
    ["P570", ["P20", ["P570"]]],
    ["published", ["P291", ["P577"]]],
    ["created", ["P1071", ["P571", "P585"]]],
    ["formed", ["P740", ["P571", "P580"]]],
    ["event", ["P276", ["P585", "P580"]]],
  ]);
  const [placeProp, props] = layers.get(layer) || [
    null,
    Object.keys(properties).slice(0, -2),
  ];
  const query = `SELECT ?item ?itemLabel ?loc ?date ?prop ?type ?typeLabel ?siteLabel WHERE {
 { SELECT DISTINCT ?item ?loc ?date ?prop ?site WHERE {
 SERVICE wikibase:around { ?site wdt:P625 ?loc . bd:serviceParam wikibase:center "Point(${lon} ${lat})"^^geo:wktLiteral; wikibase:radius "${radius}". }
 ${placeProp ? "?item wdt:" + placeProp + " ?site ." : "BIND(?site AS ?item)"}
 VALUES ?prop { ${props.map((p) => "wdt:" + p).join(" ")} }
 ?item ?prop ?date .
 FILTER(YEAR(?date)>=${from} && YEAR(?date)<=${to})
 } ORDER BY ?date ?item ?prop ?loc LIMIT 300 OFFSET ${offset} }
 OPTIONAL { ?item wdt:P31 ?type }
 SERVICE wikibase:label { bd:serviceParam wikibase:language "${language === "en" ? "en,mul" : language + ",en,mul"}". }
 } LIMIT 1200`;
  const url =
    "https://query.wikidata.org/sparql?format=json&query=" +
    encodeURIComponent(query);
  const results = JSON.parse(await retrieve(url)).results.bindings;
  const rows = new Map();
  for (const r of results) {
    const point = r.loc.value.match(/Point\(([-.\d]+) ([-.\d]+)\)/);
    if (!point) continue;
    const id = r.item.value.split("/").pop(),
      prop = r.prop.value.split("/").pop(),
      year = parseInt(r.date.value, 10);
    if (
      !/^Q\d+$/.test(id) ||
      !Number.isFinite(year) ||
      year < from ||
      year > to
    )
      continue;
    const key = [id, prop, year, point[0]].join("|");
    if (!rows.has(key))
      rows.set(key, {
        id,
        title: r.itemLabel?.value || id,
        year,
        kind: properties[prop],
        layer: layer || "sites",
        place: r.siteLabel?.value,
        lat: +point[2],
        lon: +point[1],
        types: [],
        url: "https://www.wikidata.org/wiki/" + id,
      });
    const type = r.typeLabel?.value;
    if (type && !rows.get(key).types.includes(type))
      rows.get(key).types.push(type);
  }
  return {
    capped: rows.size >= 300 || results.length >= 1200,
    rows: [...rows.values()].sort((a, b) => a.year - b.year),
    url: "https://query.wikidata.org/#" + encodeURIComponent(query),
  };
}
const waiting = [];
async function world(a) {
  // Four requests run at once. The newest waiting search goes first, because
  // it is the one still on screen.
  if (requests < 4) requests++;
  else await new Promise((resolve) => waiting.push(resolve));
  try {
    if (a.action === "books")
      return await require("./ngrams.cjs").books(a, retrieve);
    if (a.action === "inspect")
      return await require("./inspect.cjs").inspect(a, properties, retrieve);
    if (a.action === "related")
      return await require("./relations.cjs")(a, retrieve);
    const fn = { places, nearby, trends }[a.action];
    if (![places, nearby, trends].includes(fn)) throw Error("Unknown source");
    return await fn(a);
  } finally {
    const next = waiting.pop();
    if (next) next();
    else requests--;
  }
}
module.exports = { world, parseAnnual, nearby, trends, places, publicFetch };
