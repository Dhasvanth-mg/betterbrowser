const { topicOf, validYear } = require("./life.cjs");
const { nearby, publicFetch } = require("./world.cjs");
const jobs = new Map();
const flatten = (v) => (Array.isArray(v) ? v.join(", ") : String(v || ""));
const medium = {
  texts: ["Read", "Print"],
  audio: ["Heard", "Recordings"],
  movies: ["Watched", "Cinema"],
};
const cleanPlace = (s) =>
  String(s)
    .split(",")[0]
    .replace(/[^\p{L}\p{M}\d' .-]+/gu, " ")
    .trim()
    .slice(0, 95);
function classify(d, place, from, to) {
  const year = Number(d.year);
  const format = medium[d.mediatype];
  if (
    !format ||
    !validYear(year) ||
    year < from ||
    year > to ||
    !d.identifier ||
    !d.title
  )
    return;
  if (
    (d.mediatype === "movies" && year < 1888) ||
    (d.mediatype === "audio" && year < 1877)
  )
    return;
  const name = cleanPlace(place).toLowerCase(),
    includes = (s) => flatten(s).toLowerCase().includes(name);
  const match = includes(d.coverage)
    ? "coverage"
    : includes(d.subject)
      ? "subject"
      : includes(d.title)
        ? "title"
        : "";
  if (!match) return;
  const title = flatten(d.title).slice(0, 180);
  const creator = flatten(d.creator).slice(0, 160);
  const institution = creator || "Internet Archive";
  return {
    year,
    place,
    channel: format[0],
    medium: format[1],
    topic: topicOf(title + " " + flatten(d.subject).slice(0, 90)),
    lead: true,
    title,
    institution,
    source: "Internet Archive · " + (creator || "creator unlisted"),
    url: "https://archive.org/details/" + encodeURIComponent(d.identifier),
    fact: [
      { texts: "Text", movies: "Moving image", audio: "Audio" }[d.mediatype],
      flatten(d.date).slice(0, 10) || year,
      flatten(d.language).slice(0, 40),
      creator,
    ]
      .filter(Boolean)
      .join(" · "),
    limit:
      "The city name appears in the " +
      match +
      " field. Verify geography, dating and local circulation. A recording may have been private.",
    match,
  };
}
async function archives(args, type) {
  const { place, from, to } = args,
    city = cleanPlace(place);
  const url = new URL("https://archive.org/advancedsearch.php");
  const q =
    '(coverage:"' +
    city +
    '" OR subject:"' +
    city +
    '" OR title:"' +
    city +
    '") AND year:[' +
    from +
    " TO " +
    to +
    "] AND mediatype:" +
    type;
  url.search = new URLSearchParams({
    output: "json",
    rows: 80,
    "fl[]":
      "identifier,title,creator,date,year,coverage,subject,language,mediatype",
    q,
  });
  const res = await publicFetch(url, {
    headers: {
      "User-Agent":
        "BetterBrowser/0.4 (https://github.com/Dhasvanth-mg/betterbrowser)",
    },
    signal: AbortSignal.timeout(14000),
  });
  if (!res.ok) throw Error("Archive returned " + res.status);
  const result = (await res.json()).response;
  const items = result.docs
    .map((d) => classify(d, place, from, to))
    .filter(Boolean);
  const unique = new Map();
  for (const r of items.sort(
    (a, b) =>
      ["coverage", "subject", "title"].indexOf(a.match) -
      ["coverage", "subject", "title"].indexOf(b.match),
  )) {
    const key = r.title.toLowerCase().replace(/\d+/g, "").slice(0, 50);
    if (!unique.has(key)) unique.set(key, r);
  }
  return {
    items: [...unique.values()].slice(0, 25),
    total: result.numFound,
    url: "https://archive.org/search?query=" + encodeURIComponent(q),
  };
}
async function localWorks({ place, lat, lon, from, to, radius }, layer) {
  const result = await nearby({ lat, lon, from, to, radius, layer });
  const items = result.rows
    .filter((r) => !/^Q\d+$/.test(r.title))
    .slice(0, 35)
    .map((r) => {
      const types = r.types.join(", "),
        video = /film|television|movie/i.test(types),
        audio = /recording|album|song|podcast/i.test(types);
      return {
        lead: true,
        place,
        year: r.year,
        channel: video
          ? "Watched"
          : audio
            ? "Heard"
            : layer === "published" ||
                /book|manuscript|text|paper|poem/i.test(types)
              ? "Read"
              : "Discussed",
        medium: video
          ? "Cinema"
          : audio
            ? "Recordings"
            : layer === "published"
              ? "Print"
              : "Conversation",
        title: r.title,
        url: r.url,
        topic: topicOf(r.title + " " + types),
        source: "Wikidata · " + r.id,
        institution: r.place,
        fact: [r.kind, types, r.place].filter(Boolean).join(" · "),
        limit:
          "The record links this work to a place of " +
          (layer === "published" ? "publication" : "creation") +
          ". Production does not establish who saw it.",
      };
    });
  return { items, url: result.url, total: result.rows.length };
}
async function collect(args) {
  const { place, from, to, lat, lon } = args;
  if (
    !validYear(from) ||
    !validYear(to) ||
    from > to ||
    typeof place !== "string"
  )
    throw Error("Invalid media search");
  const names = [];
  if (to > 0 && /\p{L}/u.test(cleanPlace(place))) {
    names.push("texts");
    if (to >= 1877) names.push("audio");
    if (to >= 1888) names.push("movies");
  }
  if (args.works && Number.isFinite(lat) && Number.isFinite(lon))
    names.push(to < 1500 ? "created" : "published");
  const output = await Promise.all(
    names.map(async (key, i) => {
      await new Promise((r) => setTimeout(r, 350 * i));
      try {
        const data = medium[key]
          ? await archives({ ...args, from: Math.max(1, from) }, key)
          : await localWorks(args, key);
        return { key, ...data };
      } catch (e) {
        return { key, error: e.message, items: [] };
      }
    }),
  );
  return {
    items: output.flatMap((o) => o.items),
    sources: output.map(({ items, ...s }) => ({ ...s, count: items.length })),
  };
}
async function loadMedia(args) {
  const key = JSON.stringify(args);
  const old = jobs.get(key);
  if (old && Date.now() - old.at < 3600000) return old.value;
  if (jobs.size > 20) jobs.delete(jobs.keys().next().value);
  const value = collect(args);
  jobs.set(key, { value, at: Date.now() });
  try {
    const result = await value;
    if (result.sources.some((s) => s.error)) jobs.delete(key);
    return result;
  } catch (e) {
    jobs.delete(key);
    throw e;
  }
}
module.exports = { classify, loadMedia };
