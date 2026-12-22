// Keep public research results in memory while switching between research pages.
let worldRoot, worldScope;
function showWorld() {
  const body = $("body");
  const scope = JSON.stringify([p.location, p.from, p.to, p.year]);
  if (worldRoot && worldScope === scope) {
    body.replaceChildren(worldRoot);
    return;
  }
  worldScope = scope;
  const root = (worldRoot = document.createElement("div"));
  root.id = "world";
  body.replaceChildren(root);
  const local = (id) => root.querySelector("#" + id);
  const year = new Date().getFullYear();
  const field = (k, label, v, type = "text") =>
    `<label>${label}<input type="${type}" id="${k}" value="${esc(v)}"></label>`;
  const pilot = [
    "Kaveri delta",
    "Southern India",
    "South India",
    "Tamil Nadu",
    "Thanjavur",
    "",
  ].includes(p.location || "");
  const current = snapshotOf(p);
  let placeLabel = current?.label || (pilot ? "Thanjavur" : "");
  const lat = current?.lat ?? (pilot ? 10.7852 : ""),
    lon = current?.lon ?? (pilot ? 79.1391 : "");
  root.innerHTML = `<p>Find a place, click the world map or enter latitude and longitude. The collections below use different time scales.</p>
 <div class="row"><input id="placeName" aria-label="Place name" value="${esc(pilot ? "Thanjavur" : p.location)}" placeholder="City, village or region"><button class="accent" id="resolve">Find place</button></div>
 <div id="choices"></div><div class="muted">Modern gazetteer · ${btn("Open-Meteo / GeoNames", "open", "https://open-meteo.com/en/docs/geocoding-api", "link")} · CC BY 4.0</div>
 <div class="grid">${field("lat", "Latitude", lat, "number")}${field("lon", "Longitude", lon, "number")}${field("radius", "Radius in km · 1 to 250", pilot ? 75 : 10, "number")}</div>
 <details ${pilot ? "" : "open"}><summary>Choose coordinates on the world map</summary><svg id="globe" viewBox="0 0 1000 500"><path d="${globe}" fill="var(--land)"/><circle id="pin" r="6" fill="var(--gold)"/></svg><span class="muted">Modern coastline · Natural Earth. Selecting coordinates does not infer national borders.</span></details>
 <div class="row"><button id="historyTab" class="selected">Historical knowledge map</button><button id="trendTab">Search trends</button><button id="printTab">Book trends</button></div><div hidden id="printPanel"></div>
 <div id="historyPanel">
 <div class="grid">${field("fromYear", "From · negative for BCE", p.from || p.year || 1250, "number")}${field("toYear", "Through", p.to || p.year || 1250, "number")}<label>Record layer<select id="layerSelect"><option value="all">Sites, births and deaths</option><option selected value="sites">Dated places & events</option><option value="published">Place of publication</option><option value="created">Place of creation</option><option value="formed">Founding locations</option><option value="event">Events by venue</option><option value="P569">Birthplaces</option><option value="P570">Places of death</option></select></label></div>
 <div class="grid">${field("lang", "Preferred label language · en, fr, ta…", current?.language || "en")}${field("recordPage", "Page per layer · 1 to 11", 1, "number")}</div>
<div class="row"><button id="nearby" class="accent">Map records</button><button id="century">Include previous 100 years</button></div>
 <p class="muted">Wikidata · CC0. Up to 300 dated statements per request. Dates may be approximate. A recorded event or birthplace does not establish who knew about it. For dense cities, try a smaller radius.</p>
 <div id="mapOutput"></div></div>
 <div id="trendPanel" hidden>
 <p>Collect Google Year in Search lists for a country or worldwide. Use a two-letter country code or GLOBAL. A place match fills its modern country, never a village-level estimate.</p>
 <div class="grid">${field("code", "Country code", pilot ? "IN" : "GLOBAL")}${field("first", "First year · 2001 onward", year - 1, "number")}${field("last", "Last year", year - 1, "number")}</div>
 <div class="row"><button id="annual" class="accent">Collect annual rankings</button><button id="stop" disabled>Stop after this year</button></div>
 <p class="muted">Published category ranks, not raw query counts. Coverage and selection methods vary across markets and years. Absence from a list does not indicate zero searches.</p><div id="trendOutput"></div></div>`;
  const value = (id) => local(id).value.trim();
  const num = (id) => (value(id) === "" ? NaN : Number(value(id)));
  const request = (action, args) => call("world", { action, ...args });
  local("layerSelect").value = current?.layer || "sites";
  if (!local("layerSelect").value) local("layerSelect").value = "sites";
  if (current?.radius) local("radius").value = current.radius;
  const pin = () => {
    const x = num("lon"),
      y = num("lat");
    const point = local("pin");
    point.setAttribute("cx", Number.isFinite(x) ? 500 + (x * 1000) / 360 : -20);
    point.setAttribute("cy", Number.isFinite(y) ? 250 - (y * 500) / 180 : -20);
  };
  pin();
  for (const id of ["lat", "lon"])
    local(id).oninput = () => {
      pin();
      placeLabel = "";
      local("code").value = "GLOBAL";
    };
  local("globe").onclick = (e) => {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      local("globe").getScreenCTM().inverse(),
    );
    local("lat").value = ((250 - pt.y) * 0.36).toFixed(4);
    local("lon").value = ((pt.x - 500) * 0.36).toFixed(4);
    local("code").value = "GLOBAL";
    placeLabel = "";
    pin();
  };
  printTrends(root);
  for (const id of ["history", "trend", "print"])
    local(id + "Tab").onclick = () => {
      for (const name of ["history", "trend", "print"]) {
        local(name + "Tab").classList.toggle("selected", id === name);
        local(name + "Panel").hidden = id !== name;
      }
    };
  local("placeName").onkeydown = (e) => {
    if (e.key === "Enter") local("resolve").click();
  };
  local("resolve").onclick = async () => {
    const choices = local("choices");
    choices.textContent = "Looking up place names…";
    try {
      const places = await request("places", { name: value("placeName") });
      choices.textContent = places.length
        ? "Select a match to set the coordinates and country."
        : "No match. Try another spelling or enter coordinates.";
      for (const item of places) {
        const b = document.createElement("button");
        b.className = "wide link";
        b.textContent = item.name + " · " + item.lat + ", " + item.lon;
        b.onclick = () => {
          for (const k of ["lat", "lon", "code"]) local(k).value = item[k];
          placeLabel = item.name;
          choices.textContent = item.name;
          pin();
        };
        choices.append(b);
      }
    } catch (e) {
      choices.textContent = e.message;
    }
  };
  local("century").onclick = () =>
    (local("fromYear").value = num("toYear") - 100);
  local("nearby").onclick = async () => {
    const output = local("mapOutput"),
      button = local("nearby");
    button.disabled = true;
    output.textContent = "Looking up dated statements…";
    const args = {
      from: num("fromYear"),
      to: num("toYear"),
      radius: num("radius"),
      lat: num("lat"),
      lon: num("lon"),
      layer: value("layerSelect"),
      language: value("lang").toLowerCase(),
      offset: (num("recordPage") - 1) * 300,
    };
    try {
      const label = placeLabel || args.lat + ", " + args.lon;
      const layers =
        args.layer === "all" ? ["sites", "P569", "P570"] : [args.layer];
      const rows = [],
        sources = [],
        failures = [];
      for (const layer of layers) {
        output.textContent =
          "Looking up " +
          {
            sites: "sites and events",
            published: "publication places",
            created: "places of creation",
            formed: "founding locations",
            event: "event venues",
            P569: "birthplaces",
            P570: "places of death",
          }[layer] +
          "…";
        try {
          const result = await request("nearby", { ...args, layer });
          if (result.capped)
            failures.push(
              layer +
                " · Result limit reached. Try the next page or a narrower search.",
            );
          rows.push(...result.rows);
          sources.push({ layer, url: result.url });
        } catch (error) {
          failures.push(layer + " · " + error.message);
        }
      }
      rows.sort((a, b) => a.year - b.year);
      const url = sources[0]?.url;
      const fmt = (y) => Math.abs(y) + (y < 0 ? " BCE" : " CE");
      output.innerHTML = `<hr><small>${args.lat}, ${args.lon} · ${args.radius} km · ${fmt(args.from)} to ${fmt(args.to)}</small>
 <h2>${rows.length} dated statements</h2>${sources.map((s) => btn("Inspect query · " + s.layer, "open", s.url, "link")).join(" ")}${failures.map((f) => '<p class="note">' + esc(f) + "</p>").join("")}`;
      if (rows.length) {
        output.insertAdjacentHTML(
          "beforeend",
          '<button id="exportWorld">Export all records</button>',
        );
        output.insertAdjacentHTML(
          "afterbegin",
          '<div class="row"><button class="accent" id="useWorld">Save to Discover</button><button id="compareWorld">Save as second perspective</button></div>',
        );
        let saved;
        for (const id of ["useWorld", "compareWorld"])
          local(id).onclick = async () => {
            saved ??= await archiveRows(
              rows,
              { ...args, failures, sources },
              label,
            );
            useRecords(id === "useWorld" ? p : compare, saved);
          };
        local("exportWorld").onclick = async () => {
          if (
            await call("saveResearch", {
              source: "Wikidata CC0",
              url,
              sources,
              failures,
              args,
              rows,
            })
          )
            toast("Records exported");
        };
      }
      if (!rows.length) {
        output.insertAdjacentHTML(
          "beforeend",
          !sources.length
            ? "<p>The data source did not return results. Retry later.</p>"
            : "<p>No matching records. Expand the dates or radius, or try another layer. Sparse documentation can leave entire areas blank.</p>",
        );
        return;
      }
      const unique = [...new Set(rows.flatMap((r) => r.types))].sort();
      output.insertAdjacentHTML(
        "beforeend",
        `<div class="grid"><label>Filter titles and dates<input id="match"></label><label>Type<select id="type"><option value="">All types</option>${opts(unique)}</select></label><label>Statement<select id="kind"><option value="">All dates</option>${opts([...new Set(rows.map((r) => r.kind))])}</select></label></div><div id="plot"></div><div id="relations"></div><div id="graph"></div><div id="records"></div>`,
      );
      function redraw() {
        const filtered = rows.filter(
          (r) =>
            (!value("type") || r.types.includes(value("type"))) &&
            (!value("kind") || value("kind") === r.kind) &&
            [r.title, r.place, r.year]
              .join(" ")
              .toLowerCase()
              .includes(value("match").toLowerCase()),
        );
        const counts = new Map(),
          points = new Map();
        for (const [i, r] of filtered.entries()) {
          for (const t of r.types) counts.set(t, (counts.get(t) || 0) + 1);
          const key = r.lat + "," + r.lon;
          if (!points.has(key)) points.set(key, []);
          points.get(key).push(i);
        }
        const dots = [...points.values()]
          .map((ids) => {
            const r = filtered[ids[0]];
            const d =
                ((((r.lon - args.lon + 540) % 360) - 180) * Math.PI) / 180,
              a = (args.lat * Math.PI) / 180,
              b = (r.lat * Math.PI) / 180;
            const x =
              400 + (178 * 6371 * Math.cos(b) * Math.sin(d)) / args.radius;
            const y =
              205 -
              (178 *
                6371 *
                (Math.cos(a) * Math.sin(b) -
                  Math.sin(a) * Math.cos(b) * Math.cos(d))) /
                args.radius;
            return `<circle data-ids="${ids.join(",")}" cx="${x}" cy="${y}" r="${Math.min(15, 5 + Math.sqrt(ids.length))}" fill="var(--accent)" stroke="var(--panel)" style="cursor:pointer"><title>${esc(r.title)} · ${ids.length} statements</title></circle>`;
          })
          .join("");
        local("plot").innerHTML =
          `<svg viewBox="0 0 800 410" style="background:var(--wash)"><g stroke="var(--sub)" fill="none" opacity=".55"><circle cx="400" cy="205" r="178"/><circle cx="400" cy="205" r="89"/><path d="M222 205H578M400 27V383"/></g><text x="393" y="20">N</text><text x="20" y="40">${filtered.length} records</text><text x="20" y="66">${points.size} coordinates</text><text x="590" y="210">${args.radius} km</text><circle cx="400" cy="205" r="4" fill="var(--gold)"/>${dots}</svg><p class="muted">North up · distances from selected coordinates. Click a point to isolate its records. Click the background to restore all.</p>`;
        const graph = local("graph");
        local("records").onclick = (e) => {
          if (e.target.dataset.do === "connections") {
            const node = filtered.find((r) => r.id === e.target.dataset.v);
            exploreGraph(graph, node);
          }
        };
        const show = (items) =>
          (local("records").innerHTML = items
            .map(
              (r) =>
                `<article><div class="row"><small>${esc(r.kind)}</small><strong>${fmt(r.year)}</strong></div><h3>${esc(r.title)}</h3><p>${esc(r.types.join(" · "))}</p><span class="muted">${esc(r.place)} · ${r.lat}, ${r.lon}</span> ${btn(r.id, "open", r.url, "link")} ${btn("Map connections", "connections", r.id)}</article>`,
            )
            .join(""));
        local("plot").onclick = (e) => {
          const ids = e.target.dataset.ids;
          show(ids ? ids.split(",").map((i) => filtered[+i]) : filtered);
          if (ids) local("records").scrollIntoView();
        };
        local("relations").innerHTML =
          "<small>RELATED TYPES · STATEMENT COUNTS</small><div>" +
          [...counts]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 18)
            .map(([t, c]) => btn(t + " · " + c, "filterType", t))
            .join("") +
          "</div>";
        local("relations").onclick = (e) => {
          if (e.target.dataset.v) {
            local("type").value = e.target.dataset.v;
            redraw();
          }
        };
        show(filtered);
      }
      for (const id of ["match", "type", "kind"]) local(id).oninput = redraw;
      redraw();
    } catch (e) {
      output.textContent = e.message;
    } finally {
      button.disabled = false;
    }
  };
  let stopped = false;
  local("stop").onclick = () => (stopped = true);
  local("annual").onclick = async () => {
    const output = local("trendOutput"),
      first = num("first"),
      last = num("last"),
      code = value("code").toUpperCase();
    if (
      !Number.isInteger(first) ||
      !Number.isInteger(last) ||
      first < 2001 ||
      last > year ||
      last < first ||
      !/^([A-Z]{2}|GLOBAL)$/.test(code)
    ) {
      output.textContent =
        "Choose a country code or GLOBAL and years from 2001 through " + year;
      return;
    }
    stopped = false;
    local("annual").disabled = true;
    local("stop").disabled = false;
    output.innerHTML =
      '<p id="progress"></p><button id="exportAnnual">Export collected lists</button><label>Find a search term or category<input id="termFilter"></label><div id="trajectory"></div><div id="annualResults"></div>';
    const data = [];
    local("exportAnnual").onclick = async () => {
      if (
        await call("saveResearch", {
          source: "Google Trends · Year in Search",
          code,
          first,
          last,
          data,
        })
      )
        toast("Rankings exported");
    };
    function plot() {
      const q = value("termFilter").toLowerCase();
      const paths = new Map();
      for (const d of data)
        for (const l of d.lists)
          for (const t of l.entries) {
            const key = (t.term + " · " + l.category).toLowerCase();
            if (q && !key.includes(q)) continue;
            if (!paths.has(key))
              paths.set(key, {
                term: t.term,
                category: l.category,
                ranks: new Map(),
              });
            paths.get(key).ranks.set(d.year, t.rank);
          }
      const series = [...paths.values()]
        .filter((s) => q || s.ranks.size > 1)
        .sort((a, b) => b.ranks.size - a.ranks.size)
        .slice(0, 30);
      local("trajectory").innerHTML =
        data.length < 2
          ? ""
          : series.length
            ? '<h3>Rank by year</h3><p class="muted">Up to 30 matching terms, grouped by published category. Blank cells have no listed rank. Filter to include single appearances.</p><div style="overflow:auto"><table><thead><tr><th>Term</th>' +
              data.map((d) => "<th>" + d.year + "</th>").join("") +
              "</tr></thead><tbody>" +
              series
                .map(
                  (s) =>
                    "<tr><td>" +
                    esc(s.term) +
                    '<div class="muted">' +
                    esc(s.category) +
                    "</div></td>" +
                    data
                      .map((d) => {
                        const rank = s.ranks.get(d.year);
                        return rank
                          ? '<td style="background:color-mix(in srgb,var(--accent) ' +
                              Math.max(5, 38 - 3 * rank) +
                              '%,var(--panel))">#' +
                              rank +
                              "</td>"
                          : "<td></td>";
                      })
                      .join("") +
                    "</tr>",
                )
                .join("") +
              "</tbody></table></div>"
            : "<p>No repeated matches in the same category. Search a term to see individual appearances.</p>";
      local("annualResults").innerHTML = data
        .map((d) => {
          const categories = d.lists
            .map((l) => ({
              ...l,
              entries: l.entries.filter((t) =>
                (l.category + " " + t.term).toLowerCase().includes(q),
              ),
            }))
            .filter((l) => l.entries.length);
          return `<article><div class="row"><h2>${code} · ${d.year}</h2>${d.url ? btn("Google Year in Search", "open", d.url, "link") : ""}</div>${esc(d.error || (!d.lists.length ? "No verified list for this market and year." : !categories.length ? "No match on these lists." : ""))}
 ${categories.map((l, i) => `<details ${q || i === 0 ? "open" : ""}><summary>${esc(l.category)}</summary>${l.entries.map((t) => `<div class="rankline"><strong>#${t.rank}</strong> ${esc(t.term)}</div>`).join("")}</details>`).join("")}</article>`;
        })
        .join("");
    }
    local("termFilter").oninput = plot;
    try {
      for (let y = first; y <= last && !stopped; y++) {
        local("progress").textContent = "Reading " + code + " · " + y + "…";
        try {
          data.push(await request("trends", { code, year: y }));
        } catch (e) {
          data.push({ year: y, error: e.message, lists: [] });
          stopped = true;
        }
        plot();
        if (y < last && !stopped) await new Promise((r) => setTimeout(r, 1600));
      }
      local("progress").textContent =
        (stopped ? "Stopped. " : "") +
        data.filter((d) => d.lists.length).length +
        " years with verified lists.";
    } finally {
      local("annual").disabled = false;
      local("stop").disabled = true;
    }
  };
}
