const chicago = require("./data/chicago.json");
const { distance } = require("./collections.cjs");
const { rank } = require("./engine.cjs");

const media = [
  "Print",
  "Radio",
  "Television",
  "Conversation",
  "Cinema",
  "Recordings",
];
const roles = ["Residence", "School", "Work", "Community", "Travel", "Family"];
const ordinal = (y) => (y < 0 ? y + 1 : y);
const civil = (n) => (n <= 0 ? n - 1 : n);
const elapsed = (a, b) => ordinal(b) - ordinal(a);
const normalize = (x) =>
  String(x ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .trim();
const short = (x) =>
  String(x ?? "")
    .trim()
    .slice(0, 220);
const validYear = (y) =>
  Number.isInteger(y) &&
  y !== 0 &&
  y >= -1000000 &&
  y <= new Date().getFullYear();
function profile(raw) {
  const obj = typeof raw === "string" ? JSON.parse(raw || "{}") : raw || {};
  const birth = obj.birth ? Number(obj.birth) : null;
  if (birth !== null && !validYear(birth))
    throw Error("Enter a valid birth year. Skip year zero.");
  const events = (Array.isArray(obj.events) ? obj.events : []).map((s, i) => {
    const start = Number(s.start),
      years = Number(s.years);
    if (
      !validYear(start) ||
      !Number.isInteger(years) ||
      years < 1 ||
      years > 150 ||
      !roles.includes(s.role) ||
      !short(s.place)
    )
      throw Error("Check place, start year and duration in entry " + (i + 1));
    if (birth && start < birth)
      throw Error("Entry " + (i + 1) + " starts before birth");
    return {
      role: s.role,
      name: short(s.name),
      place: short(s.place),
      start,
      years,
      end: civil(ordinal(start) + years - 1),
      subjects: short(s.subjects),
    };
  });
  const encounters = (Array.isArray(obj.encounters) ? obj.encounters : []).map(
    (e) => {
      const year = Number(e.year);
      if (
        !validYear(year) ||
        !short(e.title) ||
        !short(e.place) ||
        !["Read", "Heard", "Watched", "Discussed"].includes(e.channel)
      )
        throw Error("Check encounter, year and place");
      if (birth && year < birth)
        throw Error("A personal encounter predates birth");
      let url = "";
      if (e.url) {
        const parsed = new URL(e.url);
        if (!["http:", "https:"].includes(parsed.protocol))
          throw Error("Citation must be a web address");
        url = parsed.href;
      }
      return {
        year,
        title: short(e.title),
        channel: e.channel,
        topic: short(e.topic) || "Personal history",
        place: short(e.place),
        url,
        note: short(e.note),
      };
    },
  );
  return {
    encounters,
    name: short(obj.name),
    birth,
    interests: short(obj.interests),
    events,
    access: Object.fromEntries(
      media.map((k) => [
        k,
        ["Often", "Sometimes", "None"].includes(obj.access?.[k])
          ? obj.access[k]
          : "Unknown",
      ]),
    ),
  };
}
function area(s) {
  return normalize(s).split(",")[0].trim();
}
function localMatch(place, other) {
  const a = normalize(place)
      .split(",")
      .map((s) => s.trim()),
    b = normalize(other)
      .split(",")
      .map((s) => s.trim());
  return (
    !!a[0] && a[0] === b[0] && (a.length < 2 || b.length < 2 || a[1] === b[1])
  );
}
function makeContext(p) {
  const c = p.collection ? JSON.parse(p.collection) : null;
  const to = Number(p.to || p.year || p.from || 1250),
    from = Number(p.from || to);
  if (!validYear(to) || !validYear(from) || from > to)
    throw Error("Check lens dates");
  const place = c?.label || p.location || "Kaveri delta";
  const pilot = !c && rank(p).length > 0;
  return {
    place,
    to,
    from,
    c,
    pilot,
    chi: c
      ? distance(c, { lat: 41.878, lon: -87.63 }) < 32
      : localMatch("Chicago, Illinois", place),
  };
}
const topicOf = (s) =>
  [
    [
      "Education",
      /school|university|college|teacher|education|student|library/,
    ],
    ["Music", /music|concert|recording|song|jazz|symphony|radio/],
    ["Religion", /church|shrine|temple|cathedral|mosque|monastery|synagogue/],
    ["Sports", /football|hockey|stadium|sport|baseball|cricket|basketball/],
    ["Transport", /railway|airport|train|transit|bridge|tram|road/],
    ["Politics", /government|election|politic|council|war|protest/],
    ["Culture", /art|theatre|museum|theater|cinema|film|festival/],
    ["Housing", /apartment|housing|house|neighborhood/],
  ].find(([, re]) => re.test(normalize(s)))?.[0] || "Local life";
const tokens = (s) =>
  normalize(s)
    .split(/[,;|]+/)
    .map((x) => x.trim())
    .filter((x) => x.length > 1);
function assess(r, p, person, ctx) {
  const year = r.year;
  const reasons = [],
    barriers = [],
    via = [];
  let weight = r.lead ? 0 : r.inferred ? 2 : 5;
  const interest = normalize(
    [r.title, r.topic, r.fact, r.institution].join(" "),
  );
  const relates = (s) => tokens(s).some((t) => interest.includes(t));
  const age = person.birth ? elapsed(person.birth, year) : null;
  if (age !== null && age < 0) barriers.push("Predates birth");
  const actual = person.events.filter((e) => e.start <= year && e.end >= year);
  const residence = actual.filter((e) => e.role === "Residence");
  const nearby = actual.filter((e) => localMatch(e.place, r.place));
  const prior = year < ctx.from || !localMatch(r.place, ctx.place);
  if (prior && !nearby.length && !r.personal) return null;
  if (residence.length && !nearby.length)
    barriers.push("Residence recorded elsewhere");
  for (const event of nearby) {
    const years = elapsed(event.start, year) + 1;
    const label = event.name || event.place;
    const exact =
      event.name &&
      normalize(event.name).length >= 3 &&
      normalize(event.name) === normalize(r.institution);
    const related = relates(event.subjects);
    const school = event.role === "School" && r.topic === "Education";
    if (
      event.role === "Residence" ||
      exact ||
      related ||
      school ||
      event.role === "Travel" ||
      r.personal
    ) {
      const detail = event.role + " · " + label + " · year " + years;
      reasons.push(
        detail +
          (exact
            ? " · institution matches"
            : related
              ? " · subject matches"
              : school
                ? " · education connection"
                : ""),
      );
      via.push(person.events.indexOf(event));
      weight +=
        Math.min(3, years * 0.5) + (exact ? 6 : related ? 4 : school ? 2 : 0);
    }
  }
  if (!nearby.length && !residence.length)
    reasons.push("Local presence assumed for the selected date");
  if (relates(person.interests)) {
    weight += 3;
    reasons.push("Matches an interest");
  }
  if (relates(p.occupation)) {
    weight += 2;
    reasons.push("Occupation mentioned in this record");
  }
  const access = person.access[r.medium];
  if (access === "None")
    barriers.push("No access to " + r.medium.toLowerCase());
  else if (access === "Often" || access === "Sometimes") {
    reasons.push(r.medium + " · " + access.toLowerCase());
    weight += access === "Often" ? 4 : 1;
  } else reasons.push(r.medium + " access unknown");
  if (r.medium === "Print" && p.literacy === "None")
    barriers.push("Direct reading excluded");
  if (r.medium === "Print" && p.literacy === "Limited") {
    weight -= 2;
    reasons.push("Limited literacy may restrict reading");
  }
  if (
    !r.lead &&
    r.place.startsWith("Chicago") &&
    ["Print", "Radio", "Television"].includes(r.medium)
  ) {
    const langs = r.medium === "Print" ? p.written : p.spoken;
    if (langs && !/english|\ben\b/i.test(langs)) {
      reasons.push("English access unconfirmed");
      weight -= 2;
    }
  }
  if (r.personal) {
    reasons.unshift("Entered as part of the profile");
    weight += 15;
    barriers.length = 0;
  }
  return {
    ...r,
    via,
    reasons,
    barriers,
    age,
    prior,
    weight: barriers.length ? -1 : weight,
  };
}
function assemble(p, extra = []) {
  const ctx = makeContext(p),
    person = profile(p.life);
  let items = person.encounters.map((e) => ({
    ...e,
    personal: true,
    medium: "Personal",
    fact: e.note || "Added by the researcher.",
    source: e.url ? "Personal citation" : "Profile entry",
    limit:
      "This encounter comes from your profile. The application has not independently verified it.",
  }));
  if (
    ctx.chi ||
    person.events.some((e) => localMatch(e.place, "Chicago, Illinois"))
  ) {
    for (const r of chicago)
      if (r.year <= ctx.to) {
        if (ctx.chi && r.year >= ctx.from)
          items.push({ ...r, place: ctx.place });
        else if (
          person.events.some(
            (e) =>
              localMatch(e.place, "Chicago, Illinois") &&
              e.start <= r.year &&
              e.end >= r.year,
          )
        )
          items.push(r);
      }
  }
  if (ctx.pilot) {
    for (const r of rank(p)) {
      const read = r.channel === "Inscription";
      items.push({
        place: ctx.place,
        year: ctx.to,
        channel: read
          ? "Read"
          : r.channel === "Procession" || r.channel === "Visit"
            ? "Watched"
            : "Heard",
        medium: read ? "Print" : "Conversation",
        title: r.title,
        fact: r.fact,
        limit: r.inference + " " + r.limit,
        source: r.source + " · " + r.kind,
        url: r.url,
        topic: topicOf(r.tags),
        inferred: true,
      });
    }
  }
  const seen = new Set();
  for (const row of ctx.c?.rows || []) {
    if (
      row.year < ctx.from ||
      row.year > ctx.to ||
      seen.has(row.id) ||
      /^Q\d+$/.test(row.title)
    )
      continue;
    const subject = topicOf([row.title, ...row.types].join(" "));
    const route = row.route;
    const published = row.layer === "published";
    if (ctx.chi && row.year === 1973 && /willis tower/i.test(row.title))
      continue;
    seen.add(row.id);
    const medium = route
      ? {
          Manuscript: "Print",
          Book: "Print",
          Newspaper: "Print",
          Letter: "Print",
          Radio: "Radio",
          Television: "Television",
          Cinema: "Cinema",
        }[route.channel] || "Conversation"
      : published
        ? "Print"
        : "Conversation";
    items.push({
      place: ctx.place,
      year: row.year,
      title: row.title,
      channel:
        medium === "Print"
          ? "Read"
          : medium === "Radio"
            ? "Heard"
            : ["Television", "Cinema"].includes(medium)
              ? "Watched"
              : "Discussed",
      medium,
      topic: subject,
      fact:
        route?.claim ||
        [row.kind, row.types.slice(0, 2).join(", "), row.place]
          .filter(Boolean)
          .join(" · "),
      source: route?.citation || "Wikidata · " + row.id,
      url: route?.url || row.url,
      limit:
        route?.limitations ||
        (published
          ? "Publication location only. Readership unknown."
          : "A possible local subject inferred from a catalogue date. No conversation is documented. The name may be modern."),
      inferred: true,
    });
  }
  items.push(...extra);
  const assessed = items
    .filter((r) => r.year <= ctx.to)
    .map((r) => assess(r, p, person, ctx))
    .filter(Boolean);
  return {
    person,
    place: ctx.place,
    year: ctx.to,
    items: assessed.sort((a, b) => b.weight - a.weight || b.year - a.year),
  };
}
module.exports = {
  profile,
  assemble,
  media,
  roles,
  makeContext,
  topicOf,
  elapsed,
  localMatch,
  validYear,
};
