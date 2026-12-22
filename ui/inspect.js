async function inspectDates(el, value) {
  const [id, kind] = JSON.parse(value);
  const box = document.createElement("div");
  box.className = "inspection";
  el.after(box);
  el.disabled = true;
  box.textContent = "Retrieving statements and references…";
  try {
    const dates = await call("world", { action: "inspect", id, kind });
    const fields = (items) =>
      items
        .map(
          (f) =>
            btn(
              f.property,
              "open",
              "https://www.wikidata.org/wiki/Property:" + f.property,
              "link",
            ) +
            " " +
            (f.url ? btn(f.label, "open", f.url, "link") : esc(f.label)),
        )
        .join(" · ");
    box.innerHTML =
      '<p class="muted">Wikidata date precision · zero month or day means unspecified. References and qualifiers need review.</p>' +
      (new Set(dates.map((d) => d.date)).size > 1
        ? '<p class="note">Multiple date values. Check whether they describe different events or reflect a disagreement.</p>'
        : "") +
      (dates
        .map(
          (d) =>
            '<div class="box"><strong>' +
            esc(d.date) +
            " · " +
            esc(d.precision) +
            "</strong><p>Rank " +
            esc(d.rank) +
            " · calendar " +
            esc(d.calendar) +
            "</p>" +
            fields(d.qualifiers) +
            (d.references.length
              ? d.references
                  .map(
                    (ref, i) =>
                      "<p>Reference " +
                      (i + 1) +
                      " · " +
                      (fields(ref) ||
                        "Open the original statement for source fields") +
                      "</p>",
                  )
                  .join("")
              : "<p>No attached reference. Corroboration needed.</p>") +
            btn("View revision " + d.revision, "open", d.url, "link") +
            btn(
              "Save citation",
              "citation",
              [id, kind, d.date, d.precision, d.url].join(" · "),
              "link",
            ) +
            "</div>",
        )
        .join("") || "No current statement. Check the item history.");
    el.onclick = (e) => {
      e.stopPropagation();
      box.remove();
      el.onclick = null;
    };
  } catch (e) {
    box.textContent = e.message;
    setTimeout(() => box.remove(), 7000);
  } finally {
    el.disabled = false;
  }
}
async function localBrief() {
  const output = $("output");
  const query = $("question").value.trim();
  const columns = [];
  for (const obj of [p, compare]) {
    const rows = await call("rank", { p: obj, weights, query });
    const issues = rows.filter(
      (r) =>
        r.blocked ||
        r.scenario?.block ||
        r.route?.conflict ||
        r.route?.grade === "Disputed",
    );
    const missing = rows.filter((r) => r.exposure === null && !r.route).length;
    columns.push(
      "<div><h3>" +
        esc(obj.location || "Kaveri delta") +
        " · " +
        era(obj.to || obj.year || 1250) +
        "</h3><p>" +
        esc(obj.occupation || "Population") +
        " · " +
        rows.length +
        " matches · " +
        missing +
        " without transmission evidence</p>" +
        (issues.length
          ? "<h4>Check before using</h4>" +
            issues
              .slice(0, 6)
              .map(
                (r) =>
                  "<p>" +
                  esc(r.title) +
                  " · " +
                  esc(
                    r.scenario?.block ||
                      r.route?.conflict ||
                      r.route?.grade ||
                      "Excluded by access conditions",
                  ) +
                  "</p>",
              )
              .join("")
          : "") +
        (rows
          .slice(0, 8)
          .map(
            (r) =>
              "<article>" +
              btn(r.title, "open", r.url, "link") +
              "<p>" +
              esc(r.fact || [r.kind, era(r.year), r.place].join(" · ")) +
              "</p><p>" +
              esc(
                r.blocked
                  ? "Direct route excluded"
                  : r.inference ||
                      r.route?.claim ||
                      "No verified channel of awareness.",
              ) +
              '</p><p class="muted">' +
              esc(
                r.limit ||
                  r.route?.limitations ||
                  "Check date precision and attached references.",
              ) +
              "</p>" +
              btn(
                "Save citation",
                "citation",
                [r.title, r.url].join(" · "),
                "link",
              ) +
              "</article>",
          )
          .join("") || "No match. Use topic keywords or leave blank."),
    );
  }
  output.innerHTML =
    '<h2>Evidence review</h2><p>Local keyword search · up to eight records per perspective. Check earlier materials for continued circulation and later accounts for retrospective bias.</p><div class="grid">' +
    columns.join("") +
    "</div>";
}
