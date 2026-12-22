// Keep catalogue proximity separate from evaluated exposure.
const { cleanRoute, routeScore } = require("./routes.cjs");
function distance(a, b) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) *
      Math.cos(b.lat * rad) *
      Math.sin(((a.lon - b.lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
function readCollection(raw) {
  const c = JSON.parse(raw);
  const check = (v, max) => Number.isFinite(v) && Math.abs(v) <= max;
  if (
    !check(c.lat, 90) ||
    !check(c.lon, 180) ||
    !Number.isInteger(c.from) ||
    !Number.isInteger(c.to) ||
    !c.from ||
    !c.to ||
    c.from > c.to ||
    !Array.isArray(c.rows) ||
    c.rows.length > 1200
  )
    throw Error("Invalid collection");
  const rows = c.rows.map((r, index) => {
    if (
      typeof r.id !== "string" ||
      !/^Q[1-9]\d*$/.test(r.id) ||
      !check(r.lat, 90) ||
      !check(r.lon, 180) ||
      !Number.isInteger(r.year) ||
      r.year < c.from ||
      r.year > c.to ||
      !r.year ||
      !Array.isArray(r.types)
    )
      throw Error("Invalid dated statement");
    return {
      index,
      ...(r.route ? { route: cleanRoute(r.route, r.year) } : {}),
      id: r.id,
      title: String(r.title),
      place: String(r.place || ""),
      types: r.types.map(String),
      kind: String(r.kind),
      layer: String(r.layer || c.layer),
      year: r.year,
      lat: r.lat,
      lon: r.lon,
      url: "https://www.wikidata.org/wiki/" + r.id,
    };
  });
  return {
    rows,
    failures: Array.isArray(c.failures) ? c.failures.map(String) : [],
    lat: c.lat,
    lon: c.lon,
    from: c.from,
    to: c.to,
    label: String(c.label),
    language: String(c.language || "en"),
    offset: Number(c.offset) || 0,
    sources: (Array.isArray(c.sources) ? c.sources : [])
      .filter(
        (s) =>
          typeof s?.url === "string" &&
          s.url.startsWith("https://query.wikidata.org/#"),
      )
      .map((s) => ({ layer: String(s.layer), url: s.url })),
    layer: String(c.layer),
    radius: Number(c.radius),
    accessed: String(c.accessed),
  };
}
function selectRecords(p, weights = {}, query = "") {
  const c = readCollection(p.collection);
  const end = Number(p.to || p.year || c.to),
    start = Number(p.from || c.from);
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    !start ||
    !end ||
    start > end ||
    start < c.from ||
    end > c.to
  )
    return [];
  const terms = query.toLowerCase().match(/[\p{L}\d]+/gu) || [];
  const power = (k) => Math.max(0, Math.min(3, Number(weights[k] ?? 1)));
  return c.rows
    .filter(
      (r) =>
        r.year >= start &&
        r.year <= end &&
        terms.every((t) =>
          [
            r.title,
            r.kind,
            r.place,
            r.year,
            r.id,
            r.route?.claim,
            r.route?.channel,
            ...r.types,
          ]
            .join(" ")
            .toLowerCase()
            .includes(t),
        ),
    )
    .map((r) => {
      const km = distance(c, r),
        age = end - r.year - (end > 0 && r.year < 0 ? 1 : 0);
      const proximity = 1 / (1 + km / 25),
        recency = 1 / (1 + age / 50);
      return {
        ...r,
        ...(r.route ? { scenario: routeScore(r.route, p, weights, end) } : {}),
        km,
        age,
        proximity,
        recency,
        relevance: Math.round(
          100 * proximity ** power("Distance") * recency ** power("Time"),
        ),
        exposure: null,
        belief: null,
        confidence: null,
      };
    })
    .sort((a, b) => b.relevance - a.relevance || a.km - b.km);
}
module.exports = { selectRecords, readCollection, distance };
