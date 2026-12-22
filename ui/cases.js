// The Cases page: captured evidence, entities, graded links, timeline and map.
const entityTypes = ["Person", "Organisation", "Domain", "Place", "Event", "Other"];
const sourceGrades = {
  A: "Completely reliable", B: "Usually reliable", C: "Fairly reliable",
  D: "Not usually reliable", E: "Unreliable", F: "Cannot be judged",
};
const infoGrades = {
  1: "Confirmed", 2: "Probably true", 3: "Possibly true",
  4: "Doubtful", 5: "Improbable", 6: "Cannot be judged",
};
const captureKeys = navigator.userAgent.includes("Mac OS") ? "⌘⇧S" : "Ctrl+Shift+S";
document.getElementById("capture").title = "Capture evidence (" + captureKeys + ")";
let caseData = { cases: [], captures: [], current: "" },
  captureTimer;
const openCase = () => caseData.cases.find((c) => c.id === caseData.current);
const stamp = (iso) => iso.slice(0, 19).replace("T", " ") + " UTC";
const gradeOptions = (grades, chosen) =>
  Object.entries(grades)
    .map(([k, v]) => `<option value="${k}" ${k === chosen ? "selected" : ""}>${k} · ${v}</option>`)
    .join("");

function showCaptured(s) {
  const button = $("capture");
  button.textContent = s.ok ? "Captured ✓" : "Capture failed";
  button.title = s.message;
  clearTimeout(captureTimer);
  captureTimer = setTimeout(() => {
    button.textContent = "Capture";
    button.title = "Capture evidence (" + captureKeys + ")";
  }, 4000);
  toast(s.message);
  if (page === "Cases") draw();
}

function captureRow(c, current) {
  const mine = current && c.caseId === current.id;
  return `<article class="capture" data-id="${c.id}"><div class="row">${btn(c.title || c.url, "open", c.url, "link")}<span class="muted">${stamp(c.at)}${c.priv ? " · private tab" : ""}</span></div>
 <div class="muted">${esc(c.url)}</div>
 <details><summary>SHA-256</summary>${Object.entries(c.files).map(([f, h]) => `<div class="muted hash">${esc(f)} ${h}</div>`).join("")}</details>
 <div class="eventBar">${btn("Screenshot", "caseImage", c.id)}${btn("Check files", "caseVerify", c.id)}${btn("Show in folder", "caseReveal", c.id)}${current ? btn(mine ? "Remove from case" : "Add to case", "caseAssign", c.id) : ""}${btn("Delete", "caseDrop", c.id)}</div>
 <p class="result" role="status"></p></article>`;
}

function caseTimeline(current) {
  const events = [
    ...current.entities.filter((e) => e.date).map((e) => ({ when: e.date, text: e.type + " · " + e.label })),
    ...caseData.captures.filter((c) => c.caseId === current.id).map((c) => ({ when: c.at.slice(0, 10), text: "Captured · " + (c.title || c.url) })),
  ].sort((a, b) => a.when.localeCompare(b.when));
  return events.length
    ? '<ol class="caseTimeline">' + events.map((e) => `<li><strong>${e.when}</strong> ${esc(e.text)}</li>`).join("") + "</ol>"
    : '<p class="muted">Dated entities and captures appear here.</p>';
}

function caseMap(current) {
  const placed = current.entities.filter((e) => Number.isFinite(e.lat));
  if (!placed.length) return '<p class="muted">Entities with coordinates appear here.</p>';
  const onGlobe = '<div class="eventBar">' + placed.map((e) => btn("3D globe · " + e.label, "globe", e.lat + "," + e.lon)).join("") + "</div>";
  return onGlobe + `<svg id="caseMap" viewBox="0 0 1000 500"><path d="${globe}" fill="var(--land)"/>${placed
    .map((e) => {
      const x = 500 + (e.lon * 500) / 180,
        y = 250 - (e.lat * 500) / 180;
      return `<g><title>${esc(e.label)}</title><circle cx="${x}" cy="${y}" r="6" fill="var(--accent)"/><text x="${x + 9}" y="${y + 5}">${esc(e.label.slice(0, 24))}</text></g>`;
    })
    .join("")}</svg>`;
}

async function drawCases(n) {
  const data = await call("cases");
  if (n !== ticket) return;
  caseData = data;
  const current = openCase();
  const picker = `<div class="row"><select id="casePick" aria-label="Open case"><option value="">No case open</option>${data.cases.map((c) => `<option value="${c.id}" ${c.id === data.current ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
 <input id="caseName" placeholder="New case name" aria-label="New case name">${btn("Create case", "caseNew", "", "accent")}</div>
 <p class="muted">Press Capture or ${captureKeys} on any web page. It saves the visible screen and a page archive with their hashes, filed in the open case. Files are not encrypted, and private tab captures are written to disk too.</p>`;
  const shown = data.captures.filter((c) => !current || !c.caseId || c.caseId === current.id);
  const captures = `<h3>Evidence</h3>${shown.map((c) => captureRow(c, current) + (current && !c.caseId ? '<p class="muted">Not filed in a case.</p>' : "")).join("") || '<p class="muted">Nothing captured yet.</p>'}`;
  if (!current) {
    $("body").innerHTML = picker + captures;
  } else {
    const name = (id) => esc(current.entities.find((e) => e.id === id)?.label);
    const cited = data.captures.filter((c) => c.caseId === current.id);
    $("body").innerHTML =
      picker +
      `<h3>Entities</h3>${current.entities.map((e) => `<div class="row entity"><span><span class="tag">${e.type}</span> ${esc(e.label)} <span class="muted">${esc([e.date, Number.isFinite(e.lat) ? e.lat + ", " + e.lon : "", e.note].filter(Boolean).join(" · "))}</span></span>${btn("Remove", "caseUnentity", e.id, "link")}</div>`).join("") || '<p class="muted">Add the people, organisations, domains, places and events you are looking into.</p>'}
 <div class="grid"><label>Type<select id="entityType">${opts(entityTypes)}</select></label><label>Label<input id="entityLabel"></label><label>Date<input id="entityDate" placeholder="YYYY or YYYY-MM-DD"></label>
 <label>Latitude<input id="entityLat"></label><label>Longitude<input id="entityLon"></label><label>Note<input id="entityNote"></label></div>${btn("Add entity", "caseEntity", "", "accent")}
 <h3>Links</h3>${current.links.map((l) => `<div class="row link-row"><span>${name(l.from)} → <strong>${esc(l.label)}</strong> → ${name(l.to)} <span class="tag" title="${sourceGrades[l.reliability]}, ${infoGrades[l.credibility]}">${l.reliability}${l.credibility}</span> <span class="muted">${l.captures.map((id) => esc(data.captures.find((c) => c.id === id)?.title || "capture")).join(" · ")}</span></span>${btn("Remove", "caseUnlink", l.id, "link")}</div>`).join("") || '<p class="muted">Every link cites captured evidence and carries a grade.</p>'}
 ${current.entities.length > 1 && cited.length ? `<div class="grid"><label>From<select id="linkFrom">${current.entities.map((e) => `<option value="${e.id}">${esc(e.label)}</option>`).join("")}</select></label><label>Relationship<input id="linkLabel" placeholder="owns, met, registered"></label><label>To<select id="linkTo">${current.entities.map((e, i) => `<option value="${e.id}" ${i === 1 ? "selected" : ""}>${esc(e.label)}</option>`).join("")}</select></label>
 <label>Source reliability<select id="linkSource">${gradeOptions(sourceGrades, "F")}</select></label><label>Information<select id="linkInfo">${gradeOptions(infoGrades, "6")}</select></label></div>
 <fieldset><legend>Evidence for this link</legend>${cited.map((c) => `<label class="check"><input type="checkbox" name="cite" value="${c.id}"> ${esc(c.title || c.url)} · ${stamp(c.at)}</label>`).join("")}</fieldset>${btn("Add link", "caseLink", "", "accent")}` : '<p class="note">A link needs two entities and at least one capture filed in this case.</p>'}
 <h3>Timeline</h3>${caseTimeline(current)}<h3>Map</h3>${caseMap(current)}
 ${captures}
 <h3>Case notes</h3><textarea id="caseNotes">${esc(current.notes)}</textarea><div class="eventBar">${btn("Save notes", "caseNotes")}${btn("Delete case", "caseDelete")}</div>`;
  }
  $("casePick").onchange = async (e) => {
    await call("caseCurrent", { id: e.target.value });
    draw();
  };
}

async function caseAction(k, v, el) {
  const current = openCase();
  const out = el.closest(".capture")?.querySelector(".result");
  const save = (changes) => call("caseSave", { value: { ...current, ...changes } });
  try {
    if (k === "caseVerify") {
      const result = await call("captureVerify", { id: v });
      out.textContent = Object.entries(result).map(([f, s]) => f + ": " + s).join(" · ");
      return;
    }
    if (k === "caseImage") {
      const image = document.createElement("img");
      image.src = await call("captureImage", { id: v });
      image.alt = "Captured screen";
      out.replaceChildren(image);
      return;
    }
    if (k === "caseReveal") return await call("captureReveal", { id: v });
    if (k === "caseNew") {
      const made = await call("caseSave", { value: { name: $("caseName").value } });
      await call("caseCurrent", { id: made.id });
    }
    if (k === "caseAssign") {
      const c = caseData.captures.find((x) => x.id === v);
      await call("captureAssign", { id: v, caseId: c.caseId === current.id ? "" : current.id });
    }
    if (k === "caseDrop") {
      if (!confirm("Permanently delete this capture and its files?")) return;
      await call("captureDelete", { id: v });
    }
    if (k === "caseEntity")
      await save({
        entities: [
          ...current.entities,
          Object.fromEntries(["type", "label", "date", "lat", "lon", "note"].map((f) => [f, $("entity" + f[0].toUpperCase() + f.slice(1)).value])),
        ],
      });
    if (k === "caseUnentity") {
      const used = current.links.filter((l) => l.from === v || l.to === v).length;
      if (used && !confirm("This also removes " + used + " link(s). Continue?")) return;
      await save({
        entities: current.entities.filter((e) => e.id !== v),
        links: current.links.filter((l) => l.from !== v && l.to !== v),
      });
    }
    if (k === "caseLink")
      await save({
        links: [
          ...current.links,
          {
            from: $("linkFrom").value,
            to: $("linkTo").value,
            label: $("linkLabel").value,
            reliability: $("linkSource").value,
            credibility: $("linkInfo").value,
            captures: [...document.querySelectorAll("input[name=cite]:checked")].map((x) => x.value),
          },
        ],
      });
    if (k === "caseUnlink") await save({ links: current.links.filter((l) => l.id !== v) });
    if (k === "caseNotes") {
      await save({ notes: $("caseNotes").value });
      toast("Notes saved");
    }
    if (k === "caseDelete") {
      if (!confirm("Delete the case " + current.name + "? Its captures are kept, unfiled.")) return;
      await call("caseDelete", { id: current.id });
      await call("caseCurrent", { id: "" });
    }
    // Keep unsaved notes when another part of the case changes.
    const notesDraft = k !== "caseDelete" && $("caseNotes")?.value;
    await drawCases(ticket);
    if (notesDraft && $("caseNotes") && k !== "caseNew") $("caseNotes").value = notesDraft;
  } catch (e) {
    toast(e.message.replace(/^.*Error: /, ""));
  }
}
