let lifeFilter = "All",
  mapSelection = "all",
  profileVersion = 0;
const liveMedia = new Map();
const currentPerson = () =>
  p.life
    ? JSON.parse(p.life)
    : { name: "", events: [], access: {}, birth: null, interests: "" };
const localTown = () => snapshotOf(p)?.label || cleanPlace(p);
const stripTown = (s) => s.split(",")[0];
const shiftYear = (y, n) => {
  const x = (y < 0 ? y + 1 : y) + n;
  return x <= 0 ? x - 1 : x;
};
const ageAt = (birth, y) => y - birth - (birth < 0 && y > 0 ? 1 : 0);
function lifeField(k, label, v = "", hint = "", type = "text") {
  return (
    "<label>" +
    label +
    '<input type="' +
    type +
    '" data-person="' +
    k +
    '" value="' +
    esc(v) +
    '" placeholder="' +
    esc(hint) +
    '"></label>'
  );
}
function eventForm(item) {
  return `<div class="eventRow"><div class="row"><strong class="duration"></strong>${btn("Remove", "lifeRemove", "", "link")}</div>
 <div class="grid"><label>Experience<select data-person="role">${opts(config.roles, item.role)}</select></label>${lifeField("name", "Institution or connection", item.name, "Name or description")}${lifeField("place", "Place", item.place, "City or village")}</div>
 <div class="grid">${lifeField("start", "First year", item.start, "Year", "number")}${lifeField("years", "Years spent", item.years, "Duration", "number")}${lifeField("subjects", "Subjects or activities", item.subjects, "Music, history, sports")}</div></div>`;
}
function readForm() {
  const form = $("personForm");
  const data = {
    events: [],
    access: {},
    encounters: currentPerson().encounters || [],
  };
  for (const input of form.querySelectorAll("[data-person]")) {
    const parent = input.closest(".eventRow");
    if (parent) continue;
    data[input.dataset.person] = input.value;
  }
  for (const input of form.querySelectorAll("[data-medium]"))
    data.access[input.dataset.medium] = input.value;
  for (const row of form.querySelectorAll(".eventRow")) {
    const step = Object.fromEntries(
      [...row.querySelectorAll("[data-person]")].map((el) => [
        el.dataset.person,
        el.value,
      ]),
    );
    const y = +step.start,
      end = shiftYear(y, +step.years - 1);
    row.querySelector(".duration").textContent =
      step.role +
      " · " +
      (y && +step.years > 0
        ? era(y) +
          " to " +
          era(end) +
          (y > dates(p).to
            ? " · future"
            : end > dates(p).to
              ? " · ongoing"
              : "")
        : "enter years");
    data.events.push(step);
  }
  return data;
}
async function applyPerson(save = false) {
  const version = ++profileVersion,
    person = readForm();
  try {
    const validated = await call("profile", { person, save });
    if (version !== profileVersion) return false;
    p.life = JSON.stringify(validated);
    persist();
    if ($("personStatus"))
      $("personStatus").textContent = save
        ? "Named profile saved"
        : "Draft saved on this computer";
    if (save) config.profiles = await call("list", { kind: "People" });
    return true;
  } catch (e) {
    if ($("personStatus")) $("personStatus").textContent = e.message;
    return false;
  }
}
function addEvent(role) {
  const year = dates(p).to;
  $("events").insertAdjacentHTML(
    "beforeend",
    eventForm({
      role,
      name: "",
      place: localTown(),
      start: year,
      years: 1,
      subjects: "",
    }),
  );
  readForm();
  const last = $("events").lastElementChild;
  last.scrollIntoView({ block: "nearest" });
  last.querySelector("[data-person=name]").focus();
  applyPerson();
}
function drawPerson() {
  const person = currentPerson();
  const events = person.events.length
    ? person.events
    : [
        {
          role: "Residence",
          place: localTown(),
          start: dates(p).to,
          years: 1,
          name: "",
          subjects: "",
        },
      ];
  $("body").innerHTML =
    `<div class="personTop"><div><h3>Who is this lens for?</h3><p class="muted">Start with a resident of ${esc(localTown())}. Only the selected year is assumed. Change the dates to reflect a longer stay.</p></div><select aria-label="Load saved profile" id="people"><option value="">Saved profiles</option>${config.profiles.map((r, i) => '<option value="' + i + '">' + esc(r.name) + "</option>").join("")}</select></div>
 <form id="personForm">
 <div class="grid">${lifeField("name", "Profile name", person.name, "e.g. South Side student")}${lifeField("birth", "Birth year", person.birth || "", "Optional", "number")}${lifeField("interests", "Interests", person.interests, "Education, jazz, baseball")}</div>
 <h3>Everyday access</h3><div class="accessGrid">${config.media.map((k) => "<label>" + k + '<select data-medium="' + k + '">' + opts(["Unknown", "Often", "Sometimes", "None"], person.access[k]) + "</select></label>").join("")}</div>
 <div class="row"><h3>Life history</h3><span class="muted">Use negative years for BCE. Dates are inclusive.</span></div>
 <div id="events">${events.map(eventForm).join("")}</div></form>
 <div class="eventBar">${config.roles.map((role) => btn("+ " + role, "lifeAdd", role)).join("")}</div>
 <p class="muted">Add the school, subjects and years here. The map shows possible connections. No attendance, lessons or memories are inferred from a school name alone. Profile details stay local unless exported.</p>
 <details class="journal"><summary>Personal encounters · ${person.encounters?.length || 0}</summary><p>Record a specific book, lesson, conversation, program or performance. These are your own profile assumptions and stay separate from archive findings.</p>
 ${(person.encounters || []).map((r, i) => '<div class="row"><span>' + era(r.year) + " · " + esc(r.channel) + " · " + esc(r.title) + "</span>" + btn("Remove", "lifeForget", i) + "</div>").join("")}
 <div class="grid"><label>Encounter<select id="memoryChannel">${opts(channelsLife)}</select></label><label>Year<input type="number" id="memoryYear" value="${dates(p).to}"></label><label>Place<input id="memoryPlace" value="${esc(localTown())}"></label>
 <label>Title or lesson<input id="memoryTitle"></label><label>Topic<input id="memoryTopic"></label><label>Source URL, if available<input id="memoryUrl"></label></div><label>Details<input id="memoryNote"></label>${btn("Add to profile", "lifeMemory", "", "accent")}</details>
 <div class="personActions"><div id="personStatus" role="status"></div>${btn("New", "lifeNew")}${btn("Save profile", "lifeSave")}${btn("See feed", "lifeFeed")}${btn("View knowledge map", "lifeMap", "", "accent")}</div>`;
  readForm();
  $("personForm").onsubmit = (e) => {
    e.preventDefault();
    applyPerson();
  };
  $("personForm").oninput = () => applyPerson();
  $("people").onchange = (e) => {
    if (e.target.value === "") return;
    ++profileVersion;
    p.life = JSON.stringify(config.profiles[+e.target.value].person);
    persist();
    drawPerson();
  };
}
function story(r, i) {
  const tag = r.personal
    ? "Profile entry"
    : r.barriers.length
      ? "Access limited"
      : r.lead
        ? "Archive lead"
        : r.inferred
          ? "Possible topic"
          : r.prior
            ? "Earlier context"
            : "Source note";
  return `<article class="story" data-channel="${r.channel}">
 <div class="row"><small>${esc(r.channel)} · ${esc(r.topic)}</small><span class="muted">${esc(stripTown(r.place))} · ${era(r.year)}</span></div>
 <h3>${esc(r.title)}</h3><p>${esc(r.fact)}</p>
 ${r.barriers.length ? '<p class="note">' + esc(r.barriers.join(" · ")) + "</p>" : ""}
 <div class="row">${r.url ? btn(r.source, "open", r.url, "link") : esc(r.source)}<span class="tag">${tag}</span></div>
 <details><summary>How could this have reached them?</summary><p>${esc(r.limit)}</p><p>${esc(r.reasons.join(" · "))}${r.age !== null && r.age >= 0 ? " · age about " + r.age : ""}</p>
 ${btn("Save citation", "citation", [r.title, r.source, r.url].join(" · "), "link")} ${!r.personal ? btn("Record as an encounter", "lifeRecord", displayedLife.items.indexOf(r), "link") : ""}</details>
 </article>`;
}
function summaryCard(model) {
  const person = model.person,
    age = person.birth ? ageAt(person.birth, model.year) : null;
  const summary = [
    age === null ? "" : age < 0 ? "Before birth" : "Age about " + age,
    p.occupation,
    p.setting,
    ...person.events
      .filter((e) => e.start <= model.year && e.end >= model.year)
      .map(
        (e) =>
          (e.name || e.role) + " · year " + (ageAt(e.start, model.year) + 1),
      ),
  ].filter(Boolean);
  return `<div class="personTop"><div><small>ACTIVE PROFILE</small><h3>${esc(person.name || stripTown(model.place) + " resident")}</h3><div class="muted">${esc(summary.join(" · ") || "Residence assumed for this year. Add schools, work and media access.")}</div></div><div>${btn("Edit profile", "page", "Profile", "profileButton")}${btn(page === "Knowledge map" ? "View feed" : "Knowledge map", "page", page === "Knowledge map" ? "Discover" : "Knowledge map", "link")}</div></div>`;
}
const channelsLife = ["Read", "Heard", "Watched", "Discussed"];
function mix(items) {
  const grouped = channelsLife.map((k) => items.filter((x) => x.channel === k));
  const result = [];
  while (grouped.some((g) => g.length)) {
    const pass = grouped.filter((g) => g.length).map((g) => g.shift());
    result.push(...pass.sort((a, b) => b.weight - a.weight));
  }
  return result;
}
function mapView(model, items) {
  const steps = model.person.events;
  const subjects = new Map();
  const fold = (s) => s.normalize("NFKC").trim().toLowerCase();
  steps.forEach((e, i) => {
    if (e.start > model.year) return;
    for (const s of e.subjects.split(/[,;|]+/)) {
      const key = "subject:" + fold(s);
      if (!s.trim()) continue;
      if (!subjects.has(key))
        subjects.set(key, { id: key, title: s.trim(), events: new Set() });
      subjects.get(key).events.add(i);
    }
  });
  const subject = subjects.get(mapSelection);
  const path = [
    { id: "all", title: "All connections", subtitle: model.place },
    ...steps.map((e, i) => ({
      id: "event" + i,
      title: e.name || e.role,
      subtitle: e.place + " · " + era(e.start) + " to " + era(e.end),
    })),
    ...channelsLife.map((k) => ({ id: k, title: k, subtitle: "Channel" })),
  ];
  if (
    !subject &&
    !path.some((x) => x.id === mapSelection) &&
    !mapSelection.startsWith("topic:")
  )
    mapSelection = "all";
  const subset = items.filter(
    (r) =>
      mapSelection === "all" ||
      (subject && fold([r.topic, r.title, r.fact, r.institution].join(" ")).includes(fold(subject.title))) ||
      mapSelection === "topic:" + r.topic ||
      r.channel === mapSelection ||
      r.via.some((i) => mapSelection === "event" + i),
  );
  const linked = subset.filter((r) => !r.barriers.length);
  const topics = new Map();
  for (const r of linked) {
    if (!topics.has(r.topic)) topics.set(r.topic, []);
    topics.get(r.topic).push(r);
  }
  const active = subject || path.find((e) => e.id === mapSelection);
  const learning = steps.filter(
    (e, i) =>
      e.start <= model.year &&
      (mapSelection === "all" || mapSelection === "event" + i || subject?.events.has(i)) &&
      e.subjects,
  );
  const subjectNodes = [...subjects.values()].filter((s) =>
    !subject && (mapSelection === "all" || [...s.events].some((i) => mapSelection === "event" + i)),
  );
  const highlights = [...topics].sort((a, b) => b[1].length - a[1].length);
  const height = Math.max((highlights.length + subjectNodes.length) * 62 + 24, 135),
    mid = height / 2;
  const label = active?.title || mapSelection.slice(6);
  const diagram = subjectNodes.map((s, i) => {
    const y = i * 62 + 42;
    return `<path d="M244 ${mid} C340 ${mid},322 ${y},422 ${y}" stroke="var(--accent)" stroke-dasharray="5 4" fill="none"/>
 <g tabindex="0" role="button" data-do="lifePath" data-v="${esc(s.id)}"><title>${esc(s.title)} · entered in profile</title><rect x="422" y="${y - 23}" width="285" height="46" rx="8" fill="var(--panel)" stroke="var(--accent)" stroke-dasharray="5 4"/><text x="438" y="${y + 6}">${esc(s.title.slice(0, 19))}</text><text x="688" y="${y + 6}" text-anchor="end" style="font-size:12px">Profile</text></g>`;
  }).join("") + highlights
    .map(([topic, list], i) => {
      const y = (subjectNodes.length + i) * 62 + 42;
      return `<path d="M244 ${mid} C340 ${mid},322 ${y},422 ${y}" stroke="var(--accent)" opacity=".55" fill="none" stroke-width="${Math.min(6, Math.sqrt(list.length) + 1)}"/>
 <g tabindex="0" role="button" data-do="lifePath" data-v="topic:${esc(topic)}"><rect x="422" y="${y - 23}" width="285" height="46" rx="8" fill="var(--panel)" stroke="var(--rule)"/><text x="438" y="${y + 6}">${esc(topic.slice(0, 24))}</text><text x="684" y="${y + 6}" text-anchor="end">${list.length}</text></g>`;
    })
    .join("");
  const selected = steps.find((_, i) => mapSelection === "event" + i);
  return `<p>Follow an experience or channel to a topic. Dashed lines show subjects you entered. Counts include possible links and unreviewed leads. A connection does not prove personal knowledge.</p>
 ${subject ? "<h3>" + esc(subject.title) + "</h3><p class=\"muted\">Profile history and records mentioning this subject. Mentions alone cannot confirm what was taught.</p>" : ""}
 ${learning.length ? '<div class="learning">' + learning.map((e) => "<div><strong>" + esc(e.name || e.role) + "</strong> · " + era(e.start) + " to " + era(Math.min(model.year, e.end)) + "<p>" + esc(e.subjects) + "</p></div>").join("") + '<div class="muted">Activities entered in the profile. They are not independently verified.</div></div>' : ""}
 <div class="mapChoices">${path.map((e) => '<button class="' + (e.id === mapSelection ? "selected" : "") + '" data-do="lifePath" data-v="' + e.id + '">' + esc(e.title) + '<div class="muted">' + esc(e.subtitle) + "</div></button>").join("")}</div>
 ${selected ? '<p class="muted">' + esc(selected.subjects || "No activities entered") + "</p>" + (selected.start <= model.year ? btn("Find archives for this period", "lifePast", steps.indexOf(selected), "link") + '<p class="muted">Sends the place and years to Internet Archive. School and profile names stay local.</p>' : "<p>After the selected year.</p>") : ""}
 ${diagram ? `<svg class="topicNet" viewBox="0 0 730 ${height}">${diagram}<rect x="16" y="${mid - 31}" width="228" height="62" rx="9" fill="var(--accent)"/><text x="130" y="${mid - 4}" text-anchor="middle" style="fill:var(--panel)">${esc(label.slice(0, 23))}</text><text x="130" y="${mid + 17}" text-anchor="middle" style="fill:var(--panel);font-size:13px">${linked.length} links</text></svg>` : '<p class="note">No matching evidence with an open route. A life event alone cannot establish what someone learned.</p>'}
 <div class="row"><h3>${esc(label)}</h3>${btn("Export map", "lifeExport", "", "link")}</div><div class="stories">${subset.map(story).join("")}</div>`;
}
let displayedLife;
const extrasFor = (e) => JSON.stringify([e.place, e.start, e.end]);
const pastSources = new Map();
function lifeGroups(selected, empty) {
  const notes = selected.filter((r) => !r.personal && !r.lead && !r.inferred);
  const entries = selected.filter((r) => r.personal);
  const topics = selected.filter((r) => r.inferred && !r.personal);
  const leads = selected.filter((r) => r.lead);
  const group = (rows) =>
    '<div class="stories">' + mix(rows).map(story).join("") + "</div>";
  if (!selected.length) return empty;
  const counts = [
    [notes.length, "source note"],
    [entries.length, "profile entry", "profile entries"],
    [topics.length, "possible topic"],
    [leads.length, "unreviewed archive lead"],
  ]
    .filter(([n]) => n)
    .map(([n, text, plural]) => n + " " + (n === 1 ? text : plural || text + "s"))
    .join(" · ");
  const heading = '<p class="lifeCounts">' + counts + "</p>";
  if (page === "Daily life") {
    const byTopic = new Map();
    for (const item of [...entries, ...notes, ...topics, ...leads]) {
      if (!byTopic.has(item.topic)) byTopic.set(item.topic, []);
      byTopic.get(item.topic).push(item);
    }
    return heading + [...byTopic].map(([topic, rows], i) => {
      const channels = channelsLife.filter((k) => rows.some((r) => r.channel === k));
      return '<details class="dailyTopic"' + (i === 0 ? " open" : "") +
        '><summary><strong>' + esc(topic) + " · " + rows.length +
        '</strong> <span class="muted">' + channels.join(" / ") + "</span></summary>" +
        group(rows.filter((r) => !r.lead)) +
        (rows.some((r) => r.lead) ? '<h4>Unreviewed archive leads</h4>' + group(rows.filter((r) => r.lead)) : "") +
        "</details>";
    }).join("");
  }
  return heading +
    (entries.length ? group(entries) : "") +
    (notes.length ? group(notes) : "") +
    (leads.length
      ? '<details class="dailyTopic" data-section="archive"' + (entries.length || notes.length ? "" : " open") +
        '><summary>Archive leads · ' + leads.length +
        '</summary><p class="muted">A name or production location matched. Check the original dates, location and distribution.</p>' +
        group(leads) + "</details>" : "") +
    (topics.length
      ? '<h3>Possible topics · ' + topics.length +
        '</h3><p class="muted">These sources suggest subjects that could have come up. Individual conversations are unknown.</p>' +
        group(topics) : "");
}
function lifeLayout(model, sourceState) {
  displayedLife = model;
  const query = $("query").value.trim().toLowerCase();
  const items = model.items.filter((r) =>
    [
      r.fact,
      r.title,
      r.topic,
      r.institution,
      r.source,
      r.place,
      r.channel,
      r.year,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query),
  );
  const intro = summaryCard(model);
  const status =
    '<div class="lifeStatus">' +
    sourceState +
    "</div>" +
    (snapshotOf(p)
      ? '<details class="locationDetail"><summary>Location & radius · ' +
        esc(model.place) +
        " · " +
        snapshotOf(p).radius +
        " km</summary>" +
        liveTools() +
        "</details>"
      : "");
  if (page === "Knowledge map") return intro + status + mapView(model, items);
  const filters = ["All", ...channelsLife, "Earlier", "Personal", "Limited"];
  const matches = (item, filter) =>
    filter === "Limited"
      ? item.barriers.length
      : !item.barriers.length &&
        (filter === "All" ||
          (filter === "Personal" && item.personal) ||
          (filter === "Earlier" ? item.prior : item.channel === filter));
  const selected = items.filter((r) => matches(r, lifeFilter));
  const controls =
    '<div class="feedFilters">' +
    filters
      .map((k) =>
        btn(
          k + "  " + items.filter((r) => matches(r, k)).length,
          "lifeFilter",
          k,
          lifeFilter === k ? "selected" : "",
        ),
      )
      .join("") +
    "</div>";
  const none = sourceState.includes("Searching")
    ? "<p>Searching dated collections…</p>"
    : '<p class="note">No matching evidence for this filter. Try another year, medium or profile. The archive may have gaps.</p>';
  return (
    intro +
    controls +
    '<p class="muted">' +
    (page === "Daily life" ? "Explore local life by subject. " : "Explore what this resident could have encountered. ") +
    'A source can document a work or event without confirming personal access.</p>' +
    status +
    lifeGroups(selected, none)
  );
}
function modelExtras(person, media) {
  const items = [...media.items];
  for (const event of person.events || [])
    items.push(...(pastSources.get(extrasFor(event)) || []));
  return [...new Map(items.map((r) => [r.url, r])).values()];
}
function showLife(html) {
  const opened = [...$("body").querySelectorAll(".story details[open]")].map(
    (d) => d.closest("article").querySelector("h3").textContent,
  );
  $("body").innerHTML = html;
  bindLive();
  for (const story of $("body").querySelectorAll(".story"))
    if (opened.includes(story.querySelector("h3").textContent))
      story.querySelector("details").open = true;
  $("body")
    .querySelectorAll(".topicNet g")
    .forEach(
      (node) =>
        (node.onkeydown = (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            node.dispatchEvent(new MouseEvent("click", { bubbles: true }));
          }
        }),
    );
}
function liveArgs() {
  const c = snapshotOf(p);
  return {
    place: localTown(),
    ...dates(p),
    lat: c?.lat,
    lon: c?.lon,
    radius: c?.radius,
    works: dates(p).to < 1500,
  };
}
function startMedia(args) {
  const key = JSON.stringify(args);
  if (!liveMedia.has(key)) {
    const launch = (
      inPilot(p)
        ? Promise.resolve({ items: [], sources: [] })
        : call("media", args)
    ).catch((e) => ({
      items: [],
      sources: [{ key: "archive", error: e.message }],
    }));
    liveMedia.set(key, { launch });
    if (liveMedia.size > 14) liveMedia.delete(liveMedia.keys().next().value);
  }
  return liveMedia.get(key);
}
async function previewMedia(args) {
  const n = ticket;
  const { launch } = startMedia(args);
  const media = await launch;
  const stale = () =>
    ticket !== n ||
    !!p.collection ||
    !["Discover", "Daily life", "Knowledge map"].includes(page);
  if (stale() || !media.items.length) return;
  const model = await call("life", {
    p,
    extra: modelExtras(currentPerson(), media),
  });
  if (stale()) return;
  showLife(
    lifeLayout(
      model,
      "Archive results are in. Still looking up local records…",
    ),
  );
}
async function drawLife(n) {
  const isMap = page === "Knowledge map";
  const request = ensureLive(p, n);
  if (
    !inPilot(p) &&
    !p.collection &&
    Number.isInteger(dates(p).to) &&
    dates(p).to !== 0 &&
    dates(p).to <= currentYear &&
    Number.isInteger(dates(p).from) &&
    dates(p).from !== 0 &&
    dates(p).from >= -1000000 &&
    dates(p).from <= dates(p).to
  ) {
    const quick = await call("life", { p, extra: [] });
    if (ticket !== n) return;
    if (quick.items.length) {
      $("title").textContent = isMap
        ? "Knowledge map"
        : stripTown(quick.place) + " · " + era(quick.year);
      showLife(
        lifeLayout(quick, "Searching local records and public collections…"),
      );
    }
  }
  const ready = await request;
  if (ticket !== n) return;
  const lookupMessage = !ready && $("body").querySelector('[role="status"]')?.textContent;
  if (!ready && !inPilot(p) && !p.collection) {
    if (
      !Number.isInteger(dates(p).to) ||
      dates(p).to === 0 ||
      dates(p).to > currentYear ||
      !Number.isInteger(dates(p).from) ||
      dates(p).from > dates(p).to ||
      dates(p).from === 0 ||
      dates(p).from < -1000000
    )
      return;
    if (!p.location) return;
  }
  const args = liveArgs();
  const resident = currentPerson();
  const key = JSON.stringify(args);
  const current = () => ticket === n;
  async function paint(media, status) {
    const model = await call("life", {
      p,
      extra: modelExtras(resident, media),
    });
    if (!current()) return;
    configureTimeline();
    $("title").textContent = isMap
      ? "Knowledge map"
      : stripTown(model.place) + " · " + era(model.year);
    $("eyebrow").textContent = isMap
      ? "EXPERIENCES & SOURCES"
      : "EVERYDAY LIFE";
    document.title =
      "Better Browser 0.4 · " +
      $("title").textContent +
      " · " +
      (isMap ? "Knowledge map" : "Everyday life");
    $("query").placeholder = "Search topics, stations, schools and sources";
    const total = snapshotOf(p)?.rows.length;
    const header =
      (inPilot(p)
        ? btn("Inspect pilot records", "page", "Local records", "link")
        : "") +
      (ready ? "" : esc(lookupMessage || "Local catalogue unavailable.") + " " + btn("Retry local records", "retry", "", "link") + " · ") +
      (total !== undefined
        ? btn(
            total + " local catalogue statements",
            "page",
            "Local records",
            "link",
          ) + " · "
        : "") +
      status;
    showLife(lifeLayout(model, header));
  }
  const entry = startMedia(args);
  if (!entry.result) {
    await paint({ items: [] }, "Searching public collections…");
    entry.result = await entry.launch;
  }
  if (!current()) return;
  const result = entry.result;
  const description = result.sources
    .map((s) =>
      s.error
        ? esc(s.key) + " unavailable"
        : btn(s.key + " · " + s.count, "open", s.url, "link"),
    )
    .join(" · ");
  const status =
    description +
    (result.sources.some((s) => s.error)
      ? btn("Retry", "lifeRetry", "", "link")
      : "") +
    (!args.works && args.lat !== undefined
      ? btn("Find publications", "lifeWorks", "", "link")
      : "");
  await paint(result, status);
}
async function lifeAction(k, v, el) {
  if (["lifeRecord", "lifeMemory", "lifeForget"].includes(k)) {
    const obj = k === "lifeRecord" ? currentPerson() : readForm();
    obj.encounters ??= [];
    if (k === "lifeForget") obj.encounters.splice(+v, 1);
    else {
      const record = k === "lifeRecord" ? displayedLife.items[+v] : null;
      const item = record
        ? { ...record, note: "Selected by the researcher." }
        : Object.fromEntries(
            ["Channel", "Title", "Year", "Place", "Topic", "Note", "Url"].map(
              (k) => [k.toLowerCase(), $("memory" + k).value],
            ),
          );
      if (
        obj.encounters.some(
          (x) => x.title === item.title && x.year === +item.year,
        )
      )
        return toast("Already in this profile");
      obj.encounters.push(item);
    }
    ++profileVersion;
    p.life = JSON.stringify(await call("profile", { person: obj }));
    persist();
    if (page === "Profile") drawPerson();
    else draw();
    toast(
      k === "lifeForget" ? "Encounter removed" : "Saved in the current profile",
    );
    return;
  }
  if (k === "lifeAdd") addEvent(v);
  if (k === "lifeRemove") {
    el.closest(".eventRow").remove();
    await applyPerson();
  }
  if (k === "lifeNew") {
    ++profileVersion;
    delete p.life;
    persist();
    drawPerson();
  }
  if (k === "lifeSave" && (await applyPerson(true))) {
    drawPerson();
    toast("Saved. Use Saved profiles to reload this person.");
  }
  if ((k === "lifeMap" || k === "lifeFeed") && (await applyPerson())) {
    mapSelection = "all";
    lifeFilter = "All";
    $("query").value = "";
    go(k === "lifeMap" ? "Knowledge map" : "Discover");
  }
  if (k === "lifeFilter") {
    lifeFilter = v;
    draw();
  }
  if (k === "lifePath") {
    mapSelection = v;
    draw();
  }
  if (k === "lifeRetry") {
    liveMedia.delete(JSON.stringify(liveArgs()));
    draw();
  }
  if (
    k === "lifeExport" &&
    (await call("saveResearch", {
      source: "Knowledge map · possible connections",
      ...displayedLife,
    }))
  )
    toast("Map exported");
  if (k === "lifePast" || k === "lifeWorks") {
    const evt = k === "lifePast" ? currentPerson().events[+v] : null;
    const args = liveArgs();
    const key = JSON.stringify(args);
    el.disabled = true;
    el.textContent = "Searching…";
    try {
      const data = await call(
        "media",
        evt
          ? {
              place: evt.place,
              from: evt.start,
              to: Math.min(evt.end, dates(p).to),
            }
          : { ...args, works: true },
      );
      if (evt) pastSources.set(extrasFor(evt), data.items);
      else if (liveMedia.has(key)) liveMedia.get(key).result = data;
      toast(
        data.items.length +
          " archive leads" +
          (data.sources.some((s) => s.error)
            ? " · some sources unavailable"
            : ""),
      );
      if (["Discover", "Daily life", "Knowledge map"].includes(page)) draw();
    } finally {
      el.disabled = false;
    }
  }
}
