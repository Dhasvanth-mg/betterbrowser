function era(y) {
  return Math.abs(y) + (y < 0 ? " BCE" : " CE");
}
const snapshotOf = (obj) =>
  obj.collection ? JSON.parse(obj.collection) : null;
function useRecords(obj, raw) {
  const c = JSON.parse(raw);
  Object.assign(obj, {
    point: "",
    distance: "",
    collection: raw,
    location: c.label,
    from: String(c.from),
    to: String(c.to),
    year: String(c.to),
    territory: "",
  });
  $("query").value = "";
  $("mode").selectedIndex = 0;
  lens();
  persist();
  go(obj === p ? "Local records" : "Compare");
}
async function archiveRows(rows, args, label) {
  const collection = JSON.stringify({
    ...args,
    rows,
    label,
    accessed: new Date().toISOString(),
  });
  const name = await call("keep", { collection });
  config.collections = await call("collections");
  return config.collections.find((x) => x.name === name).collection;
}
function picker(obj, target) {
  return (
    '<label>Evidence collection<select data-collection="' +
    target +
    '"><option value="">Kaveri delta · 1250</option>' +
    config.collections
      .map((item, i) => {
        const c = snapshotOf(item);
        return (
          '<option value="' +
          i +
          '" ' +
          (item.collection === obj.collection ? "selected" : "") +
          ">" +
          esc(c.label) +
          " · " +
          era(c.from) +
          " to " +
          era(c.to) +
          " · " +
          esc(c.layer) +
          " · p." +
          (1 + c.offset / 300) +
          "</option>"
        );
      })
      .join("") +
    (obj.collection &&
    !config.collections.some((i) => i.collection === obj.collection)
      ? "<option disabled selected>Current location</option>"
      : "") +
    "</select></label>"
  );
}
function configureTimeline() {
  const c = snapshotOf(p),
    t = $("time");
  const { from, to } = dates(p);
  t.min = Math.min(-3000, Number.isFinite(from) ? from : 0);
  t.max = currentYear;
  t.value = Number.isFinite(to) ? to : 1250;
  t.disabled = false;
  t.nextElementSibling.textContent = era(currentYear);
  $("later").disabled = to >= currentYear;
  $("yearLabel").textContent =
    !Number.isFinite(to) || !to
      ? "Check year"
      : (from !== to ? era(from) + " to " : "") + era(to);
  if (!inPilot(p) && !c) {
    $("eyebrow").textContent = cleanPlace(p) + " · WORLDWIDE";
    if (page === "Discover") $("title").textContent = "Records near this place";
  }
  if (c) {
    $("eyebrow").textContent = c.label + " · WIKIDATA";
    if (page === "Discover")
      $("title").textContent = c.label.split(",")[0] + " · " + era(to);
  }
}
function collectionCard(r, editable = false) {
  return `<article><div class="row"><small>${esc(r.kind)} · ${era(r.year)} · catalogue value</small><strong>${r.km.toFixed(1)} km</strong></div>
 <h3>${esc(r.title)}</h3><p>${esc(r.types.join(" · "))}</p><div class="muted">${esc(r.place)} · ${r.lat}, ${r.lon}</div>
 ${btn("Inspect " + r.id, "open", r.url, "link")} ${btn("Connections", "links", r.id)} ${btn("Dates & references", "inspect", JSON.stringify([r.id, r.kind]))}
 <details><summary>Why this result? · ${r.relevance}/100</summary>
 <p>Distance factor ${r.proximity.toFixed(3)} · time factor ${r.recency.toFixed(3)} · ${r.age} years before the selected endpoint. Multiply the factors raised to their respective weights, then scale to 100. The default scales are 25 km and 50 years.</p>
 <p>Exposure, belief and transmission are unknown. Check the linked statement for references, date precision and conflicting claims.</p></details>${routeDetails(r)}${editable ? btn(r.route ? "Edit transmission evidence" : "Add transmission evidence", "route", r.index, "link") : ""}</article>`;
}
function describe(obj, rows) {
  const c = snapshotOf(obj);
  return (
    "<div><h3>" +
    esc(obj.location || "Kaveri delta") +
    "</h3><p>" +
    esc(obj.occupation || "Population") +
    " · " +
    era(obj.to || obj.year || 1250) +
    " · " +
    rows.length +
    " records</p>" +
    (c
      ? '<p class="muted">Dated catalogue records. Individual access unknown.</p>'
      : '<p class="muted">Curated pilot scenarios</p>') +
    (rows.map((r) => (c ? collectionCard(r) : card(r, 2))).join("") ||
      "<p>No matching evidence in this collection.</p>") +
    "</div>"
  );
}
function researchView(rows) {
  const c = snapshotOf(p);
  const note =
    (c.failures?.length
      ? '<p class="note">Partial collection. ' +
        esc(c.failures.join(" · ")) +
        "</p>"
      : "") +
    '<p class="note">Wikidata · ' +
    esc(c.label) +
    " · " +
    c.radius +
    " km · " +
    esc(c.layer) +
    " · page " +
    (1 + (c.offset || 0) / 300) +
    " · retrieved " +
    esc(c.accessed.slice(0, 10)) +
    ". These are catalogue statements ranked by distance and date. Proximity alone cannot establish personal access. Years may represent entire centuries. Inspect dates and references before relying on a match. Creation and publication do not prove circulation.</p>";
  if (page === "Atlas") return boundaryPanel(c, rows);
  if (!rows.length && !c.rows.length) return note + noResultControl(c);
  if (!rows.length)
    return (
      note +
      "<p>No matching records in the saved interval " +
      era(c.from) +
      " to " +
      era(c.to) +
      ". Check dates and keywords or expand your search.</p>" +
      btn("Find more evidence", "page", "World research", "accent")
    );
  if (page === "Daily life") {
    const groups = new Map();
    for (const r of rows) {
      const key = r.types[0] || r.kind;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r);
    }
    return (
      note +
      "<p>Local context by subject. Daily practices and conversations are unverified.</p>" +
      [...groups]
        .map(
          ([k, items]) =>
            "<details><summary>" +
            esc(k) +
            " · " +
            items.length +
            "</summary>" +
            items.map((r) => collectionCard(r)).join("") +
            "</details>",
        )
        .join("")
    );
  }
  return (
    note +
    '<div class="row">' +
    rows.length +
    " dated statements" +
    (c.sources || [])
      .map((s) => btn("Query · " + s.layer, "open", s.url, "link"))
      .join(" ") +
    btn("Adjust proximity weights", "page", "Weights", "link") +
    "</div>" +
    rows.map((r) => collectionCard(r, true)).join("")
  );
}
function boundaryPanel(c, rows) {
  const center = c || { lat: 10.78, lon: 79.13 };
  const points = rows.map((r) => ({
    x: r.lon ?? r.x,
    y: r.lat ?? r.y,
    title: r.title,
    url: r.url,
  }));
  const markers = points
    .map(
      (r) =>
        `<circle data-do="open" data-v="${esc(r.url)}" cx="${((r.x + 180) * 1000) / 360}" cy="${((90 - r.y) * 500) / 180}" r="0.25" fill="var(--gold)" stroke="white" stroke-width=".08"><title>${esc(r.title)}</title></circle>`,
    )
    .join("");
  return `<div class="box"><div class="row"><h3>Political geography</h3><button id="loadBorders" class="accent">Load boundaries</button></div>
 <div class="row"><button id="focusMap">Centre on location</button><button id="resetMap">Whole world</button><button id="plusMap">Zoom in</button><button id="minusMap">Zoom out</button></div>
 <p id="borderStatus" class="muted">Modern coastline. Load the most recent available historical snapshot at or before ${era(p.to || p.year || 1250)}.</p>
 <svg id="pastMap" viewBox="0 0 1000 500" data-lon="${center.lon}" data-lat="${center.lat}"><path d="${globe}" fill="var(--land)"/><g id="territories"></g><g id="mapPoints">${markers}</g><circle id="centreMark" fill="none" stroke="var(--ink)" stroke-width="1.5" r="5" cx="${((center.lon + 180) * 1000) / 360}" cy="${((90 - center.lat) * 500) / 180}"/></svg>
 <div id="territoryName" class="score">Click an area to centre and inspect. Gold markers open records.</div>
 <p class="muted">André Ourednik and contributors · ${btn("Historical basemaps", "open", "https://github.com/aourednik/historical-basemaps", "link")} · GPL 3. Regional estimates only. A snapshot cannot resolve village boundaries or changes between dates.</p></div>`;
}
let boundariesEnabled = false;
function mountBorders() {
  const map = $("pastMap");
  if (!map) return;
  const el = (id) => map.parentElement.querySelector("#" + id);
  let x = 500,
    y = 250,
    z = 1;
  const update = () => {
    z = Math.max(1, Math.min(512, z));
    map.setAttribute(
      "viewBox",
      [x - 500 / z, y - 250 / z, 1000 / z, 500 / z].join(" "),
    );
    el("centreMark").setAttribute("r", 6 / z);
    el("centreMark").setAttribute("stroke-width", 1 / z);
    for (const marker of el("mapPoints").children) {
      marker.setAttribute("r", 4 / z);
      marker.setAttribute("stroke-width", 0.6 / z);
    }
  };
  el("focusMap").onclick = () => {
    x = ((+map.dataset.lon + 180) * 1000) / 360;
    y = ((90 - map.dataset.lat) * 500) / 180;
    z = 15;
    update();
  };
  el("resetMap").onclick = () => {
    x = 500;
    y = 250;
    z = 1;
    update();
  };
  el("plusMap").onclick = () => {
    z *= 2;
    update();
  };
  el("minusMap").onclick = () => {
    z /= 2;
    update();
  };
  map.onclick = (e) => {
    if (e.target.dataset.do) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      map.getScreenCTM().inverse(),
    );
    x = pt.x;
    y = pt.y;
    el("territoryName").textContent =
      e.target.dataset.name || "No territory selected";
    update();
  };
  const button = el("loadBorders");
  button.onclick = async () => {
    const year = Number(p.to || p.year || 1250);
    const status = el("borderStatus");
    button.disabled = true;
    status.textContent = "Fetching historical polygons…";
    try {
      const data = await call("borders", { year });
      if (!map.isConnected) return;
      boundariesEnabled = true;
      status.innerHTML =
        btn(era(data.date) + " snapshot", "open", data.url, "link") +
        " · " +
        data.shapes.length +
        " regions · " +
        (year === data.date
          ? "matches selected year"
          : "earlier than " + era(year) + ". No interpolation.");
      el("territories").innerHTML = data.shapes
        .map(
          (s, i) =>
            `<path d="${esc(s.path)}" fill="hsl(${(i * 137) % 360} 32% 63%)" fill-opacity=".78" fill-rule="evenodd" stroke="var(--ink)" stroke-dasharray="3 1" stroke-width=".55" vector-effect="non-scaling-stroke" data-name="${esc(s.name)}"><title>${esc(s.name)}</title></path>`,
        )
        .join("");
    } catch (e) {
      status.textContent = e.message;
    } finally {
      button.disabled = false;
    }
  };
  el("focusMap").click();
  if (boundariesEnabled) button.click();
}
async function linksFor(button, id) {
  const root = document.createElement("div");
  const title =
    button.closest("article")?.querySelector("h3,.link")?.textContent || id;
  button.after(root);
  button.disabled = true;
  await exploreGraph(root, { id, title });
  button.disabled = false;
}
