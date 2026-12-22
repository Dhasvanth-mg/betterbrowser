const $ = (s) => document.getElementById(s),
  call = bb.call;
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const opts = (values, v) =>
  values
    .map(
      (x) =>
        "<option " + (v === x ? "selected" : "") + ">" + esc(x) + "</option>",
    )
    .join("");
const btn = (text, action, value = "", cls = "") =>
  `<button class="${cls}" data-do="${action}" data-v="${esc(value)}">${esc(text)}</button>`;
const pages = [
  "Discover",
  "Profile",
  "Knowledge map",
  "Local records",
  "World research",
  "Daily life",
  "Atlas",
  "Compare",
  "Weights",
  "Archives",
  "Assistant",
  "Workspaces",
  "Library",
  "Cases",
  "Cross-reference",
  "God's Eye",
];
const fields = {
  year: "Year · negative for BCE",
  location: "Location",
  occupation: "Occupation",
  setting: ["Environment", "Rural", "Urban"],
  trade: ["Trade access", "High", "Low"],
  literacy: ["Literacy", "None", "Limited", "Fluent"],
  written: "Written languages",
  travel: ["Travel", "Frequent", "Limited"],
  access: ["Institutional access", "High", "Low"],
  from: "Range start",
  to: "Range end",
  territory: "Territory",
  age: "Age",
  status: "Social and economic class",
  education: "Education",
  spoken: "Spoken languages",
  religion: "Religion",
  culture: "Culture",
  politics: "Political affiliations",
  networks: "Communication networks",
};
const modes = [
  "Contemporary perspective",
  "Modern historical perspective",
  "Comparative perspective",
  "Primary sources only",
  "Popular beliefs",
  "Academic consensus",
  "Historical misconceptions",
  "Alternative social perspectives",
];
let page = "Discover",
  p = {
    year: "1250",
    location: "Kaveri delta",
    occupation: "Merchant",
    trade: "High",
    spoken: "Tamil",
  },
  compare = {
    year: "1250",
    location: "Kaveri delta",
    occupation: "Farmer",
    setting: "Rural",
    trade: "Low",
  },
  pins = [],
  weights = {},
  notes = "",
  state = { tabs: [] },
  config,
  kind = "Bookmarks",
  ticket = 0,
  timer,
  layer = "Accessibility",
  zoom = 1,
  cx = 500,
  cy = 250;
const session = () => ({
  pins,
  p,
  weights,
  compare,
  notes,
  query: $("query").value,
  links: state.tabs.filter((t) => !t.priv).map((t) => t.url),
});
function toast(msg) {
  $("toast").hidden = false;
  $("toast").textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").hidden = true), 4500);
}
window.onunhandledrejection = (e) => toast(e.reason.message);
function ask(label, value = "") {
  $("prompt").textContent = label;
  $("answer").value = value;
  const d = document.querySelector("dialog");
  d.returnValue = "";
  d.showModal();
  $("answer").select();
  return new Promise(
    (resolve) =>
      (d.onclose = () =>
        resolve(d.returnValue === "ok" ? $("answer").value.trim() : null)),
  );
}
$("cancel").onclick = () => document.querySelector("dialog").close("cancel");
bb.listen((s) => {
  if (s.key) {
    if (s.key === "captured") showCaptured(s);
    if (s.key === "address") {
      $("address").focus();
      $("address").select();
    }
    return;
  }
  const t = s.tabs.find((t) => t.id === s.active);
  if (document.activeElement !== $("address") || s.active !== state.active)
    $("address").value = t?.url || "";
  state = s;
  $("origins").hidden = !s.split;
  $("origins").innerHTML = s.split
    ? [s.active, s.split]
        .map((id) => {
          const item = s.tabs.find((t) => t.id === id);
          return btn(
            (item.priv ? "Private · " : "") + new URL(item.url).origin,
            "select",
            id,
          );
        })
        .join("")
    : "";
  $("tabs").innerHTML = [...s.tabs]
    .sort((a, b) => a.group.localeCompare(b.group))
    .map(
      (t) =>
        `<div class="tab ${[s.active, s.split].includes(t.id) ? "selected" : ""}" title="${esc(t.url)}">${btn((t.priv ? "◐ " : "") + (t.group ? t.group + " / " : "") + t.title, "select", t.id)}${btn("×", "close", t.id)}</div>`,
    )
    .join("");
  $("tabs")
    .querySelector(".selected")
    ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  $("split").innerHTML =
    '<option value="0">Split</option>' +
    s.tabs
      .filter((x) => x !== t)
      .map(
        (x) =>
          `<option value="${x.id}" ${s.split === x.id ? "selected" : ""}>${esc(x.title)}</option>`,
      )
      .join("");
  $("split").disabled = !t;
  $("mark").disabled = !t || t.priv;
  $("capture").disabled = !t;
  $("crossref").disabled = !t;
  $("group").disabled = !t;
  $("permissions").disabled = !t || !t.permissionOrigin.startsWith("https://");
});
function url(s) {
  return /^https?:\/\//i.test(s)
    ? s
    : /^(localhost|[^\s/]+\.[^\s/]+)([:/]|$)/.test(s)
      ? "https://" + s
      : "https://www.google.com/search?q=" + encodeURIComponent(s);
}
$("address").onkeydown = (e) => {
  if (e.key === "Enter" && e.target.value.trim()) {
    e.target.blur();
    call("go", { url: url(e.target.value.trim()) });
  }
};
$("home").onclick = () => call("select", { id: 0 });
$("new").onclick = async () => {
  await call("select", { id: 0 });
  $("address").focus();
  $("address").select();
};
$("private").onclick = async () => {
  await call("select", { id: 0 });
  const v = await ask("Private address or search");
  if (v) call("open", { url: url(v), priv: true });
};
for (const k of ["back", "forward", "reload"]) $(k).onclick = () => call(k);
$("split").onchange = (e) => call("split", { id: +e.target.value });
// Native pages sit above the shell. Hide them while a dialog is open.
for (const k of ["mark", "group"])
  $(k).onclick = async () => {
    const id = state.active;
    await call("select", { id: 0 });
    const group = await ask(
      k === "mark" ? "Bookmark collection" : "Group name",
    );
    await call("select", { id });
    if (group !== null) await call(k, { group });
  };
$("permissions").onclick = async () => {
  const t = state.tabs.find((t) => t.id === state.active);
  if (!t) return;
  await call("select", { id: 0 });
  const dialog = document.createElement("dialog");
  dialog.innerHTML =
    '<form method="dialog"><h3>' +
    esc(t.permissionOrigin) +
    "</h3><p>Allow on this tab until the origin changes. Reload after changing settings. Existing streams may continue until reload.</p>" +
    [
      ["media", "Camera and microphone"],
      ["notifications", "Notifications"],
      ["geolocation", "Location"],
    ]
      .map(
        ([id, name]) =>
          '<label><input type="checkbox" style="display:inline;width:auto" value="' +
          id +
          '" ' +
          (t.permissions.includes(id) ? "checked" : "") +
          "> " +
          name +
          "</label>",
      )
      .join("") +
    '<button value="cancel">Cancel</button><button value="ok" class="accent">Apply</button></form>';
  document.body.append(dialog);
  dialog.onclose = async () => {
    try {
      if (dialog.returnValue === "ok")
        await call("permissions", {
          id: t.id,
          origin: t.permissionOrigin,
          permissions: Array.from(
            dialog.querySelectorAll("input:checked"),
            (el) => el.value,
          ),
        });
    } finally {
      dialog.remove();
      call("select", { id: t.id });
    }
  };
  dialog.showModal();
};
$("library").onclick = () => {
  call("select", { id: 0 });
  go("Library");
};
$("capture").onclick = () => call("capture");
$("crossref").onclick = startCrossReference;
$("theme").onclick = () =>
  (localStorage.dark = document.body.classList.toggle("dark"));
document.body.classList.toggle("dark", localStorage.dark === "true");
$("save").onclick = async () => {
  const name = await ask("Name this workspace");
  if (name) {
    await call("save", { ...session(), name });
    go("Workspaces");
  }
};
$("mode").innerHTML = opts(modes);
$("mode").onchange = () => {
  if ($("mode").selectedIndex === 7) {
    $("mode").selectedIndex = 0;
    go("Compare");
  } else draw();
};
$("query").oninput = () => {
  persist();
  draw();
};
$("reset").onclick = () => {
  p = {};
  lens();
  persist();
  draw();
};
function slideYear(y, now = false) {
  const year = y === 0 ? (dates(p).to > 0 ? -1 : 1) : y;
  if (year > currentYear || year < -1000000) return;
  const c = snapshotOf(p);
  if (c && c.from !== c.to && year >= c.from && year <= c.to) {
    p.to = String(year);
    p.year = p.to;
    if (Number(p.from) > year) p.from = String(c.from);
  } else changeDate(p, "year", String(year));
  for (const key of ["year", "from", "to"])
    document.querySelector("[data-set=p][data-key=" + key + "]").value =
      p[key] || "";
  if (!inPilot(p) && !p.collection) liveStatus("Updating dated records…", true);
  scheduleLens(now);
}
$("time").oninput = (e) => slideYear(+e.target.value);
$("earlier").onclick = () => slideYear(dates(p).to - 1, true);
$("later").onclick = () => slideYear(dates(p).to + 1, true);
function persistDelay() {
  clearTimeout(delayLens);
}
function persist() {
  call("draft", session());
}
function controls(obj, which, subset = Object.keys(fields)) {
  return subset
    .map((k) => {
      const f = fields[k],
        attr = `data-set="${which}" data-key="${k}"`;
      return (
        "<label>" +
        (Array.isArray(f)
          ? f[0] +
            "<select " +
            attr +
            '><option value="">Any</option>' +
            opts(f.slice(1), obj[k]) +
            "</select>"
          : f +
            `<input ${attr} value="${esc(obj[k])}" placeholder="${k === "year" ? "1250" : k === "location" ? "Kaveri delta" : "Optional"}">`) +
        "</label>"
      );
    })
    .join("");
}
function lens() {
  const keys = Object.keys(fields);
  $("lens").innerHTML =
    controls(p, "p", ["location", "year"]) +
    '<p class="muted">Updates automatically. Use a negative year for BCE.</p>' +
    picker(p, "p") +
    controls(p, "p", keys.slice(2, 4)) +
    "<details><summary>Access & dates</summary>" +
    controls(p, "p", keys.slice(4, 12)) +
    '</details><details><summary>Context notes</summary><p class="muted">Spoken language can affect sourced oral routes. Other notes are descriptive.</p>' +
    controls(p, "p", keys.slice(12)) +
    "</details>";
}
document.addEventListener("change", (e) => {
  if (e.target.dataset.collection) {
    const obj = e.target.dataset.collection === "p" ? p : compare;
    if (e.target.value !== "")
      return useRecords(obj, config.collections[+e.target.value].collection);
    releaseCollection(obj, true);
    Object.assign(obj, {
      year: "1250",
      location: "Kaveri delta",
      from: "",
      to: "",
      territory: "",
    });
    lens();
    persist();
    draw();
    return;
  }
  const { set, key } = e.target.dataset;
  if (!set) return;
  const obj = { p, compare, weights }[set];
  if (["location", "year", "from", "to"].includes(key)) {
    if (key === "location") {
      if (obj.location !== e.target.value) {
        releaseCollection(obj, true);
        obj.location = e.target.value;
      }
    } else if (obj[key] !== e.target.value)
      changeDate(obj, key, e.target.value);
    scheduleLens(true);
    return;
  }
  obj[key] = set === "weights" ? +e.target.value : e.target.value;

  persist();
  draw();
});
function go(v) {
  page = v;
  document.querySelector("section").scrollTop = 0;
  draw();
}
const missing =
  btn(
    "Search worldwide by date and place",
    "page",
    "World research",
    "accent",
  ) +
  '<p class="note">No matching evidence. Coverage is limited to a Kaveri delta reference point, 1200 to 1270 CE. Try “trade”, “temple” or “water”, or clear the search. Missing evidence does not imply ignorance.</p>';
const source = (r) =>
  btn(r.source, "open", r.url, "link") +
  '<div class="muted">' +
  esc(r.kind) +
  " · " +
  esc(r.place) +
  "</div>";
function card(r, mode = 2) {
  return `<article><div class="row"><span class="tag">${r.category} · ${r.channel}</span><span class="score">Exposure ${r.exposure} / 100</span></div>
 <h2>${r.title}</h2>${mode !== 0 ? "<p>" + r.fact + "</p>" : ""}
 ${mode !== 1 ? "<p>" + (r.blocked ? "Direct access excluded under this lens. " : r.exposure < 30 ? "Weak access under this lens. " : "") + r.inference + "</p>" : ""}
 <p class="muted">${r.limit}</p>${source(r)}
 <details><summary>Inspect evidence & ranking</summary>
 <p>Record #${r.id} · Documented source description</p><p>${r.fact}</p>
 <p>${r.exposure < 30 ? "Speculative" : "Inferred"} encounter · ${r.inference}</p>
 <p>Approximate reference distance ${r.km} km · ${r.relays} assumed relays · ${r.days} days in a simplified travel scenario. ${r.relays ? "Retelling may change the account." : "Direct access assumed."} No measured journey or conflicting testimony is indexed.</p>
 <div class="grid">${[
   ["Credibility of description", r.credibility],
   ["Evidence quality", r.evidence],
   ["Reconstruction confidence", r.confidence],
   ["Belief", "Unknown"],
 ]
   .map(([k, v]) => "<div>" + k + " · " + v + "</div>")
   .join("")}</div>
 <hr><small>WEIGHTED FACTORS</small><div class="grid">${r.parts.map(([k, v]) => `<label>${k} · ${v.toFixed(2)}<meter min="0" max="1" value="${v}"></meter></label>`).join("")}</div>
 <p class="muted">100 × square root of the product. Zero literacy blocks direct reading regardless of weights. Credibility and evidence use editorial source tiers. Confidence discounts older and distant evidence. No score measures actual prevalence.</p>
 ${btn("Adjust weights", "page", "Weights", "accent")}</details></article>`;
}
function atlas(rows) {
  const x = (r) => 500 + (r.x - 89) * 32,
    y = (r) => 250 - (r.y - 8) * 32;
  const a = rows.find((r) => r.place === "Barus");
  const sites = rows.filter(
    (r, i) => rows.findIndex((s) => s.place === r.place) === i,
  );
  return `<div class="row"><select id="layer">${opts(["Accessibility", "Travel time", "Transmission", "Media"], layer)}</select><div>${btn("+", "zoom", "2")}${btn("−", "zoom", ".5")}${btn("Reset", "zoom", "0")}</div></div>
 <svg id="map" viewBox="${cx - 500 / zoom} ${cy - 250 / zoom} ${1000 / zoom} ${500 / zoom}">
 <path fill="var(--land)" d="${land}"/>
 ${a && layer === "Transmission" ? '<path d="M184 161 Q480 380 801 441" fill="none" stroke="var(--gold)" stroke-dasharray="7 6" stroke-width="3"/>' : ""}
 ${sites.map((r, i) => `<g data-do="site" data-v="${r.id}" style="cursor:pointer"><circle cx="${x(r)}" cy="${y(r)}" r="${(layer === "Accessibility" ? 5 + r.exposure / 7 : 6) / Math.sqrt(zoom)}" fill="var(--accent)" opacity=".7"/><text x="${x(r) + 10 / zoom}" y="${y(r) + (r.place === "Barus" ? 0 : (i * 28 - 52) / zoom)}" style="font-size:${16 / zoom}px">${r.place}</text></g>`).join("")}</svg>
 <p class="muted">Click the sea or land to centre. Select a label to inspect. Approximate reference points on modern coastlines from Natural Earth via world-atlas. Dashed arc indicates a hypothesis, not a documented route. Borders unknown.</p>
 ${rows.map((r) => '<div class="row">' + btn(r.title, "site", r.id, "link") + "<span>" + { Accessibility: r.exposure + " / 100", "Travel time": r.days + " scenario days", Transmission: r.channel, Media: r.kind }[layer] + "</span></div>").join("")}<div id="site"></div>`;
}
async function draw() {
  const n = ++ticket;
  $("nav").innerHTML = pages
    .map((v, i) =>
      btn(
        ["⌕", "♙", "⌘", "▧", "⊕", "☼", "◎", "⇄", "≡", "▤", "✧", "▣", "☆", "⚑", "⇋", "◉"][i] +
          "   " +
          v,
        "page",
        v,
        page === v ? "selected" : "",
      ),
    )
    .join("");
  $("title").textContent =
    page === "Discover"
      ? "What could reach you?"
      : page === "Daily life"
        ? "What’s happening around me?"
        : page;
  $("eyebrow").textContent =
    (p.location || "Kaveri delta") +
    "  /  " +
    (p.occupation || "Population") +
    "  ·  PILOT";
  $("time").value = p.to || p.year || 1250;
  $("yearLabel").textContent =
    (p.from ? p.from + " to " : "") + (p.to || p.year || 1250) + " CE";
  $("search").hidden = ![
    "Discover",
    "Local records",
    "Knowledge map",
    "Compare",
    "Daily life",
    "Atlas",
  ].includes(page);
  $("mode").hidden = page !== "Local records";
  configureTimeline();
  if (p.collection || !inPilot(p)) $("mode").hidden = true;
  const globalView = ["World research", "Cases", "Cross-reference", "God's Eye"].includes(page);
  $("timeline").hidden = globalView;
  $("lens").parentElement.querySelectorAll("small")[1].hidden = globalView;
  $("lens").hidden = $("reset").hidden = $("save").hidden = globalView;
  if (page === "Cross-reference") {
    $("eyebrow").textContent = "NEWS · HEADLINES FROM PUBLIC FEEDS";
    document.title = "Better Browser 0.4 · Cross-reference";
    return drawNews(n);
  }
  if (page === "God's Eye") {
    $("eyebrow").textContent = "LIVE · PUBLIC SIGNALS";
    document.title = "Better Browser 0.4 · God's Eye";
    return drawGlobe(n);
  }
  if (page === "Cases") {
    $("eyebrow").textContent = "INVESTIGATION · STORED ON THIS COMPUTER";
    document.title = "Better Browser 0.4 · Cases";
    return drawCases(n);
  }
  if (page === "Profile") {
    $("timeline").hidden = true;
    $("title").textContent = "Life history";
    $("eyebrow").textContent = cleanPlace(p) + " · " + era(dates(p).to);
    document.title = "Better Browser 0.4 · Life history";
    drawPerson();
    return;
  }
  if (
    page === "Knowledge map" ||
    page === "Daily life" ||
    page === "Discover"
  ) {
    $("mode").hidden = true;
    return drawLife(n);
  }
  if (globalView) {
    $("eyebrow").textContent = "WORLDWIDE · PUBLIC SOURCES";
    showWorld();
    return;
  }
  if (
    [
      "Discover",
      "Local records",
      "Atlas",
      "Daily life",
      "Compare",
      "Assistant",
      "Weights",
    ].includes(page)
  ) {
    if (!(await ensureLive(p, n)) || n !== ticket) return;
    configureTimeline();
    if (p.collection) $("mode").hidden = true;
    const pickerElement = document.querySelector("[data-collection=p]");
    if (pickerElement && !pickerElement.matches(":focus"))
      pickerElement.parentElement.outerHTML = picker(p, "p");
  }
  const rows = await call("rank", {
    ...session(),
    query: $("search").hidden ? "" : $("query").value,
  });
  if (n !== ticket) return;
  let html = "";
  if (
    p.collection &&
    ["Local records", "Discover", "Daily life", "Atlas"].includes(page)
  )
    html = researchView(rows);
  else if (page === "Discover" || page === "Local records") {
    const m = $("mode").selectedIndex;
    const filtered = rows.filter((r) =>
      m === 3
        ? r.primary
        : m === 4
          ? r.category === "Common beliefs"
          : ![5, 6].includes(m),
    );
    html =
      `<div class="row"><span class="muted">${filtered.length} records · Relative indices, not probabilities</span>${btn("Why these results?", "page", "Weights", "link")}</div>
 <details class="note"><summary>Coverage & uncertainty</summary>All results use the Thanjavur area as a reference. Broad place names narrow to this case. Ranges use the ending year. Elite monuments, guild records and modern English catalogues leave major gaps. Colonial and Eurocentric selection, translation and unequal preservation can obscure other accounts. No records of individual beliefs are available.</details>` +
      (m === 3
        ? "<p>Physical evidence via modern catalogues or editions. A surviving object does not prove circulation.</p>"
        : "") +
      ([5, 6].includes(m)
        ? '<p class="note">No reviewed ' +
          modes[m].toLowerCase() +
          " records in this collection.</p>"
        : filtered.map((r) => card(r, m)).join("") || missing);
  } else if (page === "Daily life") {
    html =
      "<p>Possible topics of conversation, not dated news. The records do not establish actual conversations, clothing, diets or specific rumors.</p>" +
      [
        "Local events",
        "Regional developments",
        "Distant reports",
        "Popular culture",
        "Community concerns",
        "Common beliefs",
        "Rumors",
      ]
        .map(
          (c) =>
            "<h3>" +
            c +
            "</h3>" +
            (rows
              .filter((r) => r.category === c)
              .map((r) => card(r, 0))
              .join("") || '<p class="muted">No matching accounts.</p>'),
        )
        .join("");
  } else if (page === "Compare") {
    await ensureLive(compare, n);
    if (n !== ticket) return;
    const other = await call("rank", {
      p: compare,
      weights,
      query: $("query").value,
    });
    html =
      "<p>Edit the first lens in the sidebar. Set the second below.</p>" +
      btn("Copy first lens to second", "copyLens", "", "link") +
      btn("Pin second lens", "pinLens", "", "accent") +
      '<div class="grid">' +
      picker(compare, "compare") +
      controls(compare, "compare", Object.keys(fields).slice(0, 12)) +
      "</div>" +
      (pins.length
        ? '<div class="multi">' +
          describe(p, rows) +
          describe(compare, other) +
          (
            await Promise.all(
              pins.map(
                async (obj, i) =>
                  "<div>" +
                  btn("Edit in second lens", "editPin", i, "link") +
                  btn("Unpin", "unpin", i) +
                  describe(
                    obj,
                    await call("rank", {
                      p: obj,
                      weights,
                      query: $("query").value,
                    }),
                  ) +
                  "</div>",
              ),
            )
          ).join("") +
          "</div>"
        : p.collection || compare.collection
          ? '<div class="grid">' +
            describe(p, rows) +
            describe(compare, other) +
            "</div>"
          : rows.length && other.length
            ? rows
                .map((r) => {
                  const b = other.find((o) => o.id === r.id);
                  return (
                    "<article><h3>" +
                    r.title +
                    '</h3><div class="grid">' +
                    [r, b]
                      .map(
                        (v, i) =>
                          "<div>" +
                          esc((i ? compare : p).occupation || "Population") +
                          " · " +
                          v.exposure +
                          '<meter max="100" value="' +
                          v.exposure +
                          '"></meter></div>',
                      )
                      .join("") +
                    "</div><p>" +
                    r.channel +
                    " · " +
                    r.inference +
                    '</p><p class="muted">Different factors: ' +
                    (r.parts
                      .filter(([, v], i) => v !== b.parts[i][1])
                      .map(([k]) => k)
                      .join(", ") || "none") +
                    "</p>" +
                    source(r) +
                    "</article>"
                  );
                })
                .join("")
            : missing);
  } else if (page === "Atlas")
    html = boundaryPanel(null, rows) + (rows.length ? atlas(rows) : missing);
  else if (page === "Weights")
    html =
      "<p>Each slider sets an exponent. Zero removes the penalty, one uses the default, and three strengthens it. These are scenario assumptions, not measured rates. Evidence quality stays separate from access.</p>" +
      btn("Restore defaults", "defaults", "", "accent") +
      '<div class="grid">' +
      Object.entries(
        p.collection
          ? {
              ...config.factors,
              Distance: "Distance from selected coordinates reduces proximity.",
              Time: "Older dates reduce proximity.",
              Language:
                "Compare the route language with the spoken or written language.",
              ...config.adjustments,
            }
          : config.factors,
      )
        .filter(
          ([k]) =>
            !p.collection ||
            ["Distance", "Time"].includes(k) ||
            rows.some(
              (r) =>
                r.scenario?.parts.some(([key]) => key === k) ||
                r.route?.assessments?.[k],
            ),
        )
        .map(
          ([k, d]) =>
            `<div class="box"><label>${k} × ${weights[k] ?? 1}<input type="range" min="0" max="3" step=".1" data-set="weights" data-key="${k}" value="${weights[k] ?? 1}"></label>${d}</div>`,
        )
        .join("") +
      "</div>";
  else if (page === "Archives")
    html =
      '<p>Search public metadata. Results are unreviewed and excluded from scoring. Check rights at the source.</p><select id="connector">' +
      opts(config.connectors) +
      '</select><div class="row"><input id="term" placeholder="Title keywords" value="' +
      esc($("query").value || p.location?.split(",")[0] || "Chola") +
      '">' +
      btn("Search archive", "archive", "", "accent") +
      '</div><div id="output"></div>';
  else if (page === "Assistant")
    html =
      '<p>Use keywords for an offline evidence review or send a question to a configured model. The model receives the first 12 dated results for each lens. Review citations against Discover. Responses may contain errors.</p><label>Chat completions URL · blank for local Ollama<input id="endpoint" placeholder="https://…"></label><label>Model<input id="model" value="llama3.2"></label><label>External key · held only in this form<input id="key" type="password"></label><textarea id="question" placeholder="Compare the evidence for trade and worship"></textarea><p>Sending shares your question, both lenses and ' +
      "up to 24 records with the selected provider. The provider receives any attached transmission notes.</p>" +
      btn("Review keywords offline", "brief", "", "accent") +
      btn("Send question to model", "ask") +
      '<article id="output" style="white-space:pre-wrap"></article>';
  else {
    const work = page === "Workspaces",
      type = work ? "Workspaces" : kind;
    const items = await call("list", { kind: type });
    if (kind === "Downloads" && !work && items.some((i) => i.running))
      setTimeout(() => {
        if (n === ticket) draw();
      }, 800);
    if (work)
      html =
        '<p>Named snapshots include active and pinned lenses, search, weights, notes and public tab URLs. Opening a snapshot adds those URLs to existing tabs.</p><textarea id="notes" placeholder="Research notes">' +
        esc(notes) +
        "</textarea>" +
        btn("Export JSON", "export") +
        btn("Import JSON", "import");
    else
      html = ["Bookmarks", "History", "Downloads", "Collections"]
        .map((k) => btn(k, "kind", k, k === kind ? "selected" : ""))
        .join("");
    html +=
      items
        .map(
          (r) =>
            '<article><div class="row">' +
            btn(
              r.collection
                ? snapshotOf(r).label +
                    " · " +
                    era(snapshotOf(r).from) +
                    " to " +
                    era(snapshotOf(r).to)
                : r.title || r.name,
              r.collection
                ? "collection"
                : work
                  ? "load"
                  : r.url
                    ? "open"
                    : "noop",
              work || r.collection ? r.name : r.url,
              "link",
            ) +
            (r.running
              ? btn(
                  r.paused ? "Resume" : "Pause",
                  r.paused ? "resume" : "pause",
                  r.name,
                ) + btn("Cancel", "cancel", r.name)
              : btn("Remove", "remove", r.name)) +
            '</div><div class="muted">' +
            esc(
              [
                r.group,
                r.url,
                r.status,
                r.path,
                type === "History"
                  ? new Date(parseInt(r.name)).toLocaleString()
                  : "",
              ]
                .filter(Boolean)
                .join(" · "),
            ) +
            "</div></article>",
        )
        .join("") || "<p>No entries yet.</p>";
  }
  if (n !== ticket) return;
  if (
    !p.collection &&
    ["Discover", "Daily life", "Atlas"].includes(page) &&
    !rows.length
  ) {
    html =
      '<div class="box"><h3>Find dated records worldwide</h3><p>Look up ' +
      esc(p.location || "Thanjavur") +
      " and choose the matching location. The search uses the dates from your lens.</p>" +
      btn("Find place", "lookup", "", "accent") +
      "</div>" +
      html;
  }
  document.title =
    "Better Browser 0.4 · " +
    page +
    (p.collection && page === "Discover"
      ? " · " +
        cleanPlace(p) +
        " · " +
        era(dates(p).to) +
        " · " +
        rows.length +
        " records"
      : "");
  $("query").placeholder = p.collection
    ? "Filter by name, subject, event or year"
    : "Search the evidence, e.g. What lies beyond my kingdom?";
  $("body").innerHTML =
    (p.collection && ["Discover", "Atlas", "Daily life"].includes(page)
      ? liveTools()
      : "") + html;
  bindLive();
  mountBorders();
  if ($("notes"))
    $("notes").oninput = (e) => {
      notes = e.target.value;
      persist();
    };
  if ($("layer"))
    $("layer").onchange = (e) => {
      layer = e.target.value;
      draw();
    };
  if ($("map"))
    $("map").onclick = (e) => {
      if (e.target.closest("g")) return;
      const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        $("map").getScreenCTM().inverse(),
      );
      cx = pt.x;
      cy = pt.y;
      draw();
    };
}
function restore(a) {
  ({ p, weights, compare, notes } = a);
  pins = a.pins || [];
  $("query").value = a.query;
  lens();
  go("Discover");
}
document.onclick = async (e) => {
  const el = e.target.closest("[data-do]");
  if (!el) return;
  const { do: k, v } = el.dataset;
  if (k.startsWith("case")) return caseAction(k, v, el);
  if (k.startsWith("news")) return newsAction(k, v);
  if (k === "globe") return openGlobe(v);
  if (k.startsWith("life")) {
    await lifeAction(k, v, el);
    return;
  }
  if (k === "pinLens") {
    if (pins.length === 6) return toast("Six lenses already pinned");
    pins.push({ ...compare });
    persist();
    draw();
    return;
  }
  if (k === "editPin" || k === "unpin") {
    if (k === "editPin") compare = pins[+v];
    pins.splice(+v, 1);
    persist();
    draw();
    return;
  }
  if (k === "copyLens") {
    compare = { ...p };
    persist();
    go("Compare");
    return;
  }
  if (k === "retry") {
    draw();
    return;
  }
  if (k === "lookup") {
    go("World research");
    if ($("resolve") && $("placeName").value) $("resolve").click();
    return;
  }
  if (k === "inspect") return inspectDates(el, v);
  if (k === "brief") return localBrief();
  if (k === "route") {
    const row = snapshotOf(p).rows[+v];
    el.outerHTML = routeForm({ ...row, index: +v }).replace(
      "<details>",
      "<details open>",
    );
    return;
  }
  if (k === "citation") {
    notes += (notes ? "\n" : "") + v;
    persist();
    toast("Citation added to workspace notes");
    return;
  }
  if (k === "links") return linksFor(el, v);
  if (k === "page") {
    if (v === "Discover" || v === "Daily life") {
      lifeFilter = "All";
    }
    if (v === "Knowledge map") mapSelection = "all";
    persistDelay();
    go(v);
  }
  if (k === "kind") {
    kind = v;
    draw();
  }
  if (k === "select" || k === "close") call(k, { id: +v });
  if (k === "open") call(k, { url: v });
  if (k === "defaults") {
    weights = {};
    persist();
    draw();
  }
  if (["cancel", "pause", "resume"].includes(k)) {
    await call("transfer", { name: v, command: k });
    draw();
  }
  if (k === "collection") {
    useRecords(p, config.collections.find((r) => r.name === v).collection);
    return;
  }
  if (k === "remove") {
    await call("delete", { kind: page === "Library" ? kind : page, name: v });
    config.collections = await call("collections");
    lens();
    draw();
  }
  if (k === "zoom") {
    zoom = +v ? Math.max(1, Math.min(32, zoom * +v)) : 1;
    if (zoom === 1) {
      cx = 500;
      cy = 250;
    }
    draw();
  }
  if (k === "site") {
    const r = (await call("rank", { p, weights })).find((x) => x.id === +v);
    $("site").innerHTML = card(r);
    $("site").scrollIntoView();
  }
  if (k === "export" && (await call("export", session()))) toast("Exported");
  if (k === "load" || k === "import") {
    const a =
      k === "load"
        ? (await call("list", { kind: "Workspaces" })).find((r) => r.name === v)
        : await call("import");
    if (a) {
      restore(a);
      persist();
      if (
        a.links.length &&
        confirm("Open " + a.links.length + " saved public URLs?")
      )
        for (const url of a.links) await call("open", { url });
    }
  }
  if (k === "archive" || k === "ask") {
    const output = $("output");
    output.textContent = "Working…";
    el.disabled = true;
    try {
      if (k === "archive") {
        const results = await call("archive", {
          name: $("connector").value,
          term: $("term").value,
        });
        output.innerHTML =
          results
            .map(
              (r) =>
                "<article>" +
                btn(r.title, "open", r.url, "link") +
                "<p>" +
                esc(r.source) +
                "</p>" +
                (r.image
                  ? '<details><summary>View public domain artwork</summary><img loading="lazy" referrerpolicy="no-referrer" style="width:100%" src="' +
                    esc(r.image) +
                    '" alt="' +
                    esc(r.title) +
                    '"></details>'
                  : "") +
                btn(
                  "Add citation to notes",
                  "citation",
                  [r.title, r.source, r.url].join(" · "),
                  "link",
                ) +
                (r.entity ? btn("Connections", "links", r.entity) : "") +
                "</article>",
            )
            .join("") || "No results";
      } else {
        const args = Object.fromEntries(
          ["endpoint", "model", "key", "question"].map((k) => [k, $(k).value]),
        );
        output.textContent = await call("ask", {
          ...args,
          context: {
            p: { ...p, collection: undefined, life: undefined },
            compare: { ...compare, collection: undefined, life: undefined },
            records: (await call("rank", { p, weights })).slice(0, 12),
            comparison: (await call("rank", { p: compare, weights })).slice(
              0,
              12,
            ),
          },
        });
      }
    } catch (err) {
      output.textContent = err.message;
    } finally {
      el.disabled = false;
    }
  }
};
call("init").then((c) => {
  config = c;
  if (c.draft) restore(c.draft);
  else {
    lens();
    draw();
  }
});
