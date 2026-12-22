// The Cross-reference page: one story across the spectrum and the world.
const newsLeans = ["Left", "Lean left", "Centre", "Lean right", "Right", "Unrated"];
const newsState = {
  query: "",
  window: "30d",
  article: null,
  result: null,
  analysis: "",
  filter: "All",
  loading: false,
  error: "",
  run: 0,
};
const errorText = (e) => e.message.replace(/^.*Error: /, "");

async function startCrossReference() {
  let article;
  try {
    article = await call("article");
  } catch (e) {
    return toast(errorText(e));
  }
  Object.assign(newsState, {
    article,
    query: article.query,
    result: null,
    analysis: "",
    filter: "All",
    error: "",
    loading: false,
  });
  newsState.run++;
  go("Cross-reference");
  // Words from a private tab are only sent when the reader presses the button.
  if (!article.priv && article.query) runCrossReference();
}

async function runCrossReference() {
  const run = ++newsState.run;
  Object.assign(newsState, { loading: true, error: "", result: null, analysis: "", filter: "All" });
  if (page === "Cross-reference") draw();
  try {
    const result = await call("crossref", { query: newsState.query, window: newsState.window });
    if (run !== newsState.run) return;
    newsState.result = result;
  } catch (e) {
    if (run !== newsState.run) return;
    newsState.error = errorText(e);
  }
  newsState.loading = false;
  if (page === "Cross-reference") draw();
}

const headline = (item) =>
  `<li>${btn(item.title, "open", item.url, "link")}<div class="muted">${esc(
    [item.outlet, item.country && item.country !== "US" ? item.country : "", item.funding ? item.funding + "-funded" : "", item.date, item.language && item.language !== "English" ? item.language : ""]
      .filter(Boolean)
      .join(" · "),
  )}</div></li>`;
const headlines = (items, empty) =>
  items.length ? "<ul>" + items.map(headline).join("") + "</ul>" : `<p class="muted">${empty}</p>`;

function spectrum(r) {
  const shown = newsState.filter === "All" || newsState.filter === "International" ? newsLeans : [newsState.filter];
  if (newsState.filter === "International") return "";
  return (
    '<div class="spectrum">' +
    shown
      .map((lean) => {
        const items = r.groups[lean] || [],
          framing = r.framing[lean] || [];
        return `<article data-lean="${lean}"><h3>${lean} · ${items.length}</h3>${framing.length ? '<p class="framing">Headline words: ' + framing.map((w) => `<span class="tag">${esc(w)}</span>`).join(" ") + "</p>" : ""}${headlines(items, "This search found nothing here. That does not prove there was no coverage.")}</article>`;
      })
      .join("") +
    "</div>"
  );
}

function ratingEditor(r) {
  const seen = new Map();
  for (const item of Object.values(r.groups).flat()) seen.set(item.key, item);
  return `<details><summary>Outlet ratings · ${seen.size}</summary><p class="muted">The starting ratings are rough judgements written for this app, mostly on the US spectrum. They are not an official or independent rating. Change any you disagree with.</p>${[...seen.values()]
    .map((o) => `<label class="rating">${esc(o.outlet)}<select data-outlet="${esc(o.key)}">${opts(newsLeans, o.lean || "Unrated")}</select></label>`)
    .join("")}</details>`;
}

function results() {
  const r = newsState.result;
  if (newsState.loading) return '<p role="status">Searching each side, international outlets and impact angles…</p><progress></progress>';
  if (newsState.error) return `<p class="note" role="status">${esc(newsState.error)}</p>`;
  if (!r) return '<p class="muted">Open an article and press Cross-reference, or type a few words about a story.</p>';
  const world = `<h3>International · ${r.international.length}</h3>${headlines(r.international, "No international coverage found.")}`;
  return `<div class="feedFilters">${["All", ...newsLeans, "International"].map((k) => btn(k, "newsFilter", k, newsState.filter === k ? "selected" : "")).join("")}</div>
 ${r.failures.some((f) => /rate limited/.test(f)) ? '<p class="note">Google News is limiting requests from this computer, so some groups are empty or partial. Wait a few minutes and press Cross-reference again.</p>' : ""}
 ${r.failures.length ? `<p class="note">Some sources failed: ${esc(r.failures.join(" · "))}</p>` : ""}
 ${spectrum(r)}
 ${["All", "International"].includes(newsState.filter) ? world : ""}
 <div class="grid impacts"><section><h3>Economic impact</h3>${headlines(r.economic, "No headlines found on this angle.")}</section><section><h3>Social impact</h3>${headlines(r.social, "No headlines found on this angle.")}</section></div>
 <h3>Related threads</h3>${r.related.length ? '<div class="eventBar">' + r.related.map((x) => btn(x.term + " · " + x.count, "newsRelated", x.term)).join("") + '</div><p class="muted">Names that recur in these headlines. Select one to search it with this story. Appearing together does not show that one caused the other.</p>' : '<p class="muted">No name recurred often enough.</p>'}
 ${ratingEditor(r)}
 <details ${newsState.analysis ? "open" : ""}><summary>Model analysis of framing, impacts and world links</summary><p class="muted">Sends these headlines to your model. It reads headlines, not the articles, and can be wrong.</p>
 <label>Chat completions URL · blank for local Ollama<input id="newsEndpoint" placeholder="https://…"></label><label>Model<input id="newsModel" value="llama3.2"></label><label>External key · held only in this form<input id="newsKey" type="password"></label>${btn("Analyse headlines", "newsAnalyse", "", "accent")}<p id="newsAnalysis" style="white-space:pre-wrap">${esc(newsState.analysis)}</p></details>`;
}

async function drawTicker() {
  const holder = $("ticker");
  if (!holder) return;
  let tape;
  try {
    tape = await call("ticker");
  } catch (e) {
    holder.textContent = "Headline ticker unavailable · " + errorText(e);
    return;
  }
  if (!holder.isConnected) return;
  if (!tape.items.length) {
    holder.textContent = "Headline ticker unavailable · " + tape.failures.join(" · ");
    return;
  }
  const line = tape.items
    .map((i) => `<button class="link" data-do="open" data-v="${esc(i.url)}"><strong>${i.section}</strong> ${esc(i.title)} <span class="muted">${esc(i.outlet)}</span></button>`)
    .join("");
  holder.innerHTML = `<div style="animation-duration:${tape.items.length * 7}s">${line}${line}</div>`;
}

function drawNews() {
  const a = newsState.article;
  $("body").innerHTML =
    `<div class="ticker" id="ticker" aria-label="Latest world and business headlines">Loading headlines…</div>
 <div class="newsSearch"><input id="newsQuery" aria-label="Story keywords" placeholder="Words about the story" value="${esc(newsState.query)}"><select id="newsWindow" aria-label="Time window">${[["7d", "Past week"], ["30d", "Past month"], ["any", "Any time"]].map(([v, t]) => `<option value="${v}" ${newsState.window === v ? "selected" : ""}>${t}</option>`).join("")}</select>${btn("Cross-reference", "newsRun", "", "accent")}</div>
 <p class="muted">The search words are sent to Google News and GDELT.${a?.priv ? " This article is in a private tab, so nothing is sent until you press the button." : ""}</p>
 ${a ? `<div class="box"><strong>${esc(a.title)}</strong><div class="muted">${esc([a.outlet.outlet, a.outlet.lean || "Unrated", a.outlet.funding ? a.outlet.funding + "-funded" : ""].filter(Boolean).join(" · "))}</div>${btn("Back to the article", "open", a.url, "link")}</div>` : ""}` +
    results();
  $("newsQuery").oninput = (e) => (newsState.query = e.target.value);
  $("newsQuery").onkeydown = (e) => {
    if (e.key === "Enter") runCrossReference();
  };
  $("newsWindow").onchange = (e) => (newsState.window = e.target.value);
  for (const select of document.querySelectorAll("[data-outlet]"))
    select.onchange = async () => {
      await call("outletLean", { domain: select.dataset.outlet, lean: select.value });
      toast("Rating saved. Press Cross-reference to regroup.");
    };
  drawTicker();
}

async function newsAction(k, v) {
  if (k === "newsRun") return runCrossReference();
  if (k === "newsFilter") {
    newsState.filter = v;
    return draw();
  }
  if (k === "newsRelated") {
    newsState.query = newsState.result.query + " " + v;
    return runCrossReference();
  }
  if (k === "newsAnalyse") {
    const r = newsState.result,
      run = newsState.run;
    const pick = (group, items, n) => items.slice(0, n).map((i) => ({ group, outlet: i.outlet, date: i.date, headline: i.title }));
    const records = [
      ...newsLeans.flatMap((l) => pick(l, r.groups[l] || [], 5)),
      ...pick("International", r.international, 10),
      ...pick("Economic", r.economic, 6),
      ...pick("Social", r.social, 6),
    ].map((x, i) => ({ id: i + 1, ...x }));
    const args = { endpoint: $("newsEndpoint").value, model: $("newsModel").value, key: $("newsKey").value };
    $("newsAnalysis").textContent = "Working…";
    let answer;
    try {
      answer = await call("ask", {
        ...args,
        question:
          "These are headlines only, about: " + r.query + ". 1) Compare how each political group and international outlets frame the story. 2) Economic effects. 3) Social effects. 4) Links to other world events. Cite headline ids for what is reported and label everything else as your own inference.",
        context: { records },
      });
    } catch (e) {
      answer = "No answer from the model: " + errorText(e) + (args.endpoint ? "" : " (is Ollama running on this computer?)");
    }
    if (run !== newsState.run) return;
    newsState.analysis = answer;
    if ($("newsAnalysis")) $("newsAnalysis").textContent = answer;
  }
}
