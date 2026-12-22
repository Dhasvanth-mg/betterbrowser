function routeDetails(r) {
  if (!r.route) return "";
  const a = r.route,
    b = r.scenario;
  return `<div class="note"><small>USER EVIDENCE · ${esc(a.grade)}</small><p>${esc(a.claim)}</p>
 <p>${esc(a.classification)} · ${esc(a.sourcePlace)} · ${esc(a.published)}<br>${btn(a.citation, "open", a.url, "link")}</p>
 <p>${esc(a.channel)} · ${era(a.start)} to ${era(a.end)}</p>
 <div class="row">${a.stops.map((s) => '<span class="step">' + esc(s.name) + " · " + s.days + " d</span>").join(" → ")}</div>
 <p>Assumed journey ${b.days} days · ${esc(b.block) || "Scenario compatibility " + b.score + "/100"}</p>
 <details><summary>Inspect assumptions</summary><p>${b.parts.map(([k, v]) => esc(k) + " × " + v.toFixed(2)).join(" · ")}</p>
 <p>Starts in the first circulation year. Only complete travel years affect the annual gate. Each additional stop multiplies access by 0.8. Mismatched occupations and languages use 0.45, limited reading 0.6, low trade 0.4 and limited institutional access 0.5. Missing attributes add no penalty. These editable assumptions cannot measure actual belief or exposure.</p></details>
 <details><summary>Researcher assessments</summary><p>Optional judgements from the evidence editor. These values are not population measurements.</p>${
   Object.entries(a.assessments || {})
     .map(
       ([key, v]) =>
         "<p>" +
         esc(key) +
         " · " +
         v.score +
         "/100 · " +
         esc(v.reason) +
         "</p>",
     )
     .join("") || "None supplied."
 }<p>Confidence after source adjustments · ${b.confidence ?? "Unknown"}</p></details>
 <p>${esc(a.limitations)}</p><p>Conflict · ${esc(a.conflict || "Not assessed")}</p></div>`;
}
function routeForm(r) {
  const a = r.route || {};
  const input = (name, label, initial = "", type = "text") =>
    "<label>" +
    label +
    '<input type="' +
    type +
    '" name="' +
    name +
    '" value="' +
    esc(a[name] ?? initial) +
    '"></label>';
  return `<details><summary>${r.route ? "Edit" : "Add"} transmission evidence</summary>
 <form class="routeForm" data-row="${r.index}">
 <p>Only use a channel if your citation supports its availability in this place and period. Changes apply to this lens. Save a workspace to preserve them.</p>
 ${input("claim", "What the source supports")}
 <div class="grid">${input("citation", "Author and title")}${input("url", "Supporting URL", "", "url")}${input("published", "Source date")}${input("sourcePlace", "Source geography")}
 <label>Source class<select name="classification">${opts(["Contemporary material", "Earlier material in circulation", "Later account", "Modern interpretation"], a.classification)}</select></label>
 <label>Support<select name="grade">${opts(config.grades, a.grade || "Unknown")}</select></label>
 <label>Channel<select name="channel">${opts(config.channels, a.channel)}</select></label>
 ${input("start", "Circulation from", r.year, "number")}${input("end", "Through", p.to || p.year, "number")}${input("audience", "Occupations, comma separated")}${input("language", "Languages, comma separated")}</div>
 <label>Journey · one stop per line, name | days since previous stop<textarea name="journey" placeholder="Port | 4&#10;Market | 2">${esc((a.stops || []).map((s) => s.name + " | " + s.days).join("\n"))}</textarea></label>
 ${input("limitations", "Uncertainty and barriers")}${input("conflict", "Conflicting evidence")}
 <details><summary>Optional evidence and bias assessments</summary>
 <p>Leave missing data blank. Record only judgements supported by the citation. Each score requires an explanation. Use 0 for no support or access and 100 for full support or access. Source modifiers only reduce a supplied confidence rating. Access modifiers only affect scenario compatibility. Belief, credibility and quality remain independent.</p>
 ${[...config.ratings, ...Object.keys(config.adjustments)].map((k) => "<label>" + esc(config.adjustments[k] || k) + '<div class="row"><input style="width:100px" type="number" min="0" max="100" placeholder="0 to 100" name="score' + k + '" value="' + esc(a.assessments?.[k]?.score) + '"><input style="flex:1" name="reason' + k + '" placeholder="Evidence or rationale" value="' + esc(a.assessments?.[k]?.reason) + '"></div></label>').join("")}</details>
 <button class="accent">Apply to this lens</button></form></details>`;
}
document.addEventListener("submit", async (e) => {
  if (!e.target.matches(".routeForm")) return;
  e.preventDefault();
  const raw = Object.fromEntries(new FormData(e.target));
  raw.assessments = {};
  for (const key of [...config.ratings, ...Object.keys(config.adjustments)]) {
    const score = raw["score" + key],
      reason = raw["reason" + key];
    if (score !== "") raw.assessments[key] = { score, reason };
    else if (reason)
      return toast("Provide a score for " + key + " or clear its rationale");
  }
  raw.stops = raw.journey
    .trim()
    .split("\n")
    .map((s) => {
      const [name, days] = s.split("|");
      return { name, days: days?.trim() || "invalid" };
    });
  const c = snapshotOf(p);
  const index = Number(e.target.dataset.row);
  c.rows[index].route = raw;
  const original = p;
  const collection = await call("validateCollection", {
    collection: JSON.stringify(c),
  });
  if (p !== original) return;
  p.collection = collection;
  lens();
  persist();
  draw();
  toast("Transmission evidence applied to this lens");
});
