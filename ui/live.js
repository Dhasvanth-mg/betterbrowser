// A location or year entered in the main lens is a real search.
const currentYear = new Date().getFullYear();
const lookupJobs = new WeakMap();
const editedCollections = new Map();
const choicesByPlace = new Map();
const cleanPlace = (o) => (o.location || o.territory || "Thanjavur").trim();
function dates(o) {
  const to = Number(o.to || o.year || o.from || 1250);
  return { from: Number(o.from || to), to };
}
function inPilot(o) {
  const { from, to } = dates(o);
  return (
    !o.collection &&
    from >= 1200 &&
    to <= 1270 &&
    from <= to &&
    /^(southern india|south india|tamil nadu|tamil region|kaveri( delta)?|thanjavur|tanjavur|india)$/i.test(
      cleanPlace(o),
    ) &&
    (!o.territory ||
      /^(chola|chola empire|chola kingdom|chola heartland)$/i.test(
        o.territory.trim(),
      ))
  );
}
function globalKey(obj) {
  return JSON.stringify([
    cleanPlace(obj),
    dates(obj),
    obj.point || "",
    obj.distance || "15",
  ]);
}
function releaseCollection(obj, changePlace = false) {
  const c = snapshotOf(obj);
  if (c) {
    if (c.rows.some((r) => r.route)) {
      editedCollections.set(globalKey(obj), obj.collection);
      if (
        !config.collections.some((item) => item.collection === obj.collection)
      )
        call("keep", { collection: obj.collection })
          .then(() => call("collections"))
          .then((items) => (config.collections = items));
    }
    if (!changePlace)
      obj.point = JSON.stringify({ lat: c.lat, lon: c.lon, name: c.label });
  }
  delete obj.collection;
  if (changePlace) {
    delete obj.point;
    delete obj.distance;
  }
}
function changeDate(o, key, val) {
  if (o.collection) {
    const c = snapshotOf(o);
    if (key === "year" || c.from === c.to || +val < c.from || +val > c.to)
      releaseCollection(o);
  }
  o[key] = val;
  if (key === "year") o.from = o.to = "";
}
function liveStatus(msg, loading) {
  $("body").innerHTML =
    '<div class="box"><h3>' +
    esc(cleanPlace(p)) +
    " · " +
    era(dates(p).to) +
    '</h3><p role="status">' +
    esc(msg) +
    "</p>" +
    (loading
      ? '<progress aria-label="Looking up records"></progress>'
      : btn("Retry", "retry", "", "accent") +
        btn("Choose coordinates", "page", "World research")) +
    "</div>";
}
function noResultControl(c) {
  return (
    '<p class="note">No dated statements returned for this selection. Change the radius or year, or try another record layer. A gap in this catalogue says nothing about what people knew.</p>' +
    btn("Explore more layers", "page", "World research", "accent")
  );
}
async function findPoint(obj) {
  const name = cleanPlace(obj);
  if (obj.point) {
    const fixed = JSON.parse(obj.point);
    if (Number.isFinite(fixed.lat) && Number.isFinite(fixed.lon)) return fixed;
  }
  const match = name.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (match) return { name, lat: +match[1], lon: +match[2] };
  const parts = name.split(",").map((s) => s.trim());
  const q = /^(kaveri( delta)?|thanjavur|tanjavur)$/i.test(parts[0])
    ? "Thanjavur"
    : parts[0];
  const found = await call("world", { action: "places", name: q });
  if (!found.length)
    throw Error(
      "No matching place. Try a city name or enter latitude, longitude.",
    );
  choicesByPlace.set(name, found);
  const eligible = found.filter((r) =>
    parts
      .slice(1)
      .every(
        (part) =>
          r.name.toLowerCase().includes(part.toLowerCase()) ||
          r.code === part.toUpperCase(),
      ),
  );
  if (!eligible.length)
    throw Error(
      "No exact match for the region. Enter the city alone or use coordinates.",
    );
  return eligible[0];
}
async function fetchLens(obj, key) {
  const range = dates(obj);
  const { from, to } = range;
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from === 0 ||
    to === 0 ||
    from > to ||
    from < -1000000 ||
    to > currentYear
  )
    throw Error(
      "Check the date range. Enter a negative year for BCE and skip year zero.",
    );
  const cached = editedCollections.get(key);
  if (cached) return cached;
  const point = await findPoint(obj);
  if (globalKey(obj) !== key) return null;
  const { lat, lon } = point;
  // Archive searches only need the place name, so they need not wait for the
  // slower catalogue query below.
  if (obj === p && to >= 1500)
    previewMedia({
      place: point.name,
      ...range,
      lat,
      lon,
      radius: Number(obj.distance || 15),
      works: false,
    });
  const params = {
    lat,
    lon,
    ...range,
    radius: Number(obj.distance || 15),
    layer: "sites",
  };
  const data = await call("world", { action: "nearby", ...params });
  const raw = JSON.stringify({
    ...params,
    label: point.name,
    accessed: new Date().toISOString(),
    sources: [{ layer: params.layer, url: data.url }],
    failures: data.capped
      ? ["Result limit reached. More pages are available under World research."]
      : [],
    rows: data.rows,
  });
  return call("validateCollection", { collection: raw });
}
async function ensureLive(obj, n) {
  if (obj.collection || inPilot(obj)) return true;
  const key = globalKey(obj);
  if (obj === p) liveStatus("Looking up place and dated records…", true);
  let job = lookupJobs.get(obj);
  if (job?.key !== key) {
    job = { key, promise: fetchLens(obj, key) };
    lookupJobs.set(obj, job);
  }
  try {
    const raw = await job.promise;
    if (!raw || ticket !== n || globalKey(obj) !== key) return false;
    obj.collection = raw;
    persist();
    return true;
  } catch (e) {
    if (ticket === n && obj === p)
      liveStatus(e.message.replace(/^.*Error: /, ""), false);
    if (ticket === n && obj !== p) toast(e.message);
    return false;
  } finally {
    if (lookupJobs.get(obj) === job) lookupJobs.delete(obj);
  }
}
function liveTools() {
  const c = snapshotOf(p);
  if (!c) return "";
  const points = choicesByPlace.get(cleanPlace(p)) || [];
  const location =
    points.length > 1
      ? '<label>Matching places<select id="pointChoice">' +
        points
          .map(
            (a, i) =>
              '<option value="' +
              i +
              '" ' +
              (a.lat === c.lat && a.lon === c.lon ? "selected" : "") +
              ">" +
              esc(a.name) +
              " · " +
              a.lat +
              ", " +
              a.lon +
              "</option>",
          )
          .join("") +
        "</select></label>"
      : "<strong>" + esc(c.label) + "</strong>";
  return (
    '<div class="liveTools">' +
    location +
    '<label>Radius<select id="liveRadius">' +
    [...new Set([5, 15, 30, 75, 150, 250, c.radius])]
      .sort((a, b) => a - b)
      .map(
        (r) =>
          '<option value="' +
          r +
          '" ' +
          (r === c.radius ? "selected" : "") +
          ">" +
          r +
          " km</option>",
      )
      .join("") +
    "</select></label>" +
    btn("All layers", "page", "World research", "link") +
    btn("3D globe", "globe", c.lat + "," + c.lon, "link") +
    "</div>"
  );
}
function bindLive() {
  if ($("pointChoice"))
    $("pointChoice").onchange = (e) => {
      const point = choicesByPlace.get(cleanPlace(p))[+e.target.value];
      releaseCollection(p, true);
      p.point = JSON.stringify(point);
      persist();
      draw();
    };
  if ($("liveRadius"))
    $("liveRadius").onchange = (e) => {
      releaseCollection(p);
      p.distance = e.target.value;
      persist();
      draw();
    };
}
let delayLens;
function scheduleLens(now = false) {
  clearTimeout(delayLens);
  ++ticket;
  persist();
  configureTimeline();
  delayLens = setTimeout(draw, now ? 0 : 550);
}
document.addEventListener("input", (e) => {
  const { set, key } = e.target.dataset;
  if (set !== "p" || !["year", "location", "from", "to"].includes(key)) return;
  if (key === "location") {
    releaseCollection(p, true);
    p.location = e.target.value;
  } else changeDate(p, key, e.target.value);
  if (key === "year")
    for (const other of ["from", "to"])
      document.querySelector("[data-set=p][data-key=" + other + "]").value = "";
  if (!inPilot(p) && !p.collection)
    liveStatus("Waiting for your place and year…", true);
  scheduleLens();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.dataset.set === "p") {
    e.target.blur();
    scheduleLens(true);
  }
});
