function printTrends(root) {
  const at = (id) => root.querySelector("#" + id);
  at("printPanel").innerHTML = `<h2>Language in published books</h2>
 <p>Compare printed word and phrase frequencies in a language corpus, independent of the selected location. This is a record of surviving digitized books. It cannot measure web searches, oral usage or the beliefs of nearby residents.</p>
 <label>Case-sensitive terms separated by commas<input id="phrases" value="railway, telegraph"></label>
 <div class="grid"><label>Start year<input type="number" id="printFrom" value="1800"></label><label>End year<input type="number" id="printTo" value="1900"></label>
 <label>Corpus<select id="corpus">${Object.entries(config.corpora)
   .map(([k, v]) => '<option value="' + k + '">' + esc(v) + "</option>")
   .join("")}</select></label></div>
 <button class="accent" id="booksSearch">Compare terms</button> ${btn("Google Books Ngram methodology", "open", "https://books.google.com/ngrams/info", "link")}<div id="bookChart"></div>`;
  at("booksSearch").onclick = async () => {
    const out = at("bookChart"),
      button = at("booksSearch");
    button.disabled = true;
    out.textContent = "Loading annual frequencies…";
    try {
      const result = await call("world", {
        action: "books",
        terms: at("phrases").value,
        from: +at("printFrom").value,
        to: +at("printTo").value,
        corpus: at("corpus").value,
      });
      const { series, from, to, corpus, url } = result;
      if (!series.length) {
        out.textContent =
          "No matching series. Try a different spelling or corpus.";
        return;
      }
      const colors = ["#168e75", "#c57431", "#9675de", "#c34b77", "#3188cd"];
      const high = Math.max(...series.flatMap((s) => s.timeseries)) || 1;
      const x = (i) => 32 + (732 * i) / (to - from);
      out.innerHTML = `<article><div class="row"><h3>${esc(corpus)} · ${from} to ${to}</h3>${btn("Google Books Ngram Viewer", "open", url, "link")}<button id="saveBooks">Export data</button></div>
 <p class="muted">Annual share of matching-length phrases per million, unsmoothed. Scale from 0 to ${(high * 1e6).toPrecision(4)}. Language coverage, scanning errors and publication dates can skew the chart.</p>
 <svg id="chart" viewBox="0 0 800 300" style="background:var(--bg)">
 <path d="M32 20V260H764" fill="none" stroke="var(--sub)"/>
 ${series.map((s, i) => '<polyline stroke-width="2.5" fill="none" stroke="' + colors[i % 5] + '" points="' + s.timeseries.map((n, j) => x(j) + "," + (260 - (240 * n) / high)).join(" ") + '"/>').join("")}
 <path id="guide" stroke="var(--sub)" stroke-dasharray="3 4"/>
 <text x="26" y="286">${from}</text><text x="734" y="286">${to}</text></svg>
 <input type="range" min="${from}" max="${to}" id="readYear" aria-label="Inspect publication year"><div id="annualFrequency"></div></article>`;
      function update() {
        const y = +at("readYear").value;
        at("guide").setAttribute("d", "M" + x(y - from) + " 20V260");
        at("annualFrequency").innerHTML =
          "<strong>" +
          y +
          "</strong>" +
          series
            .map(
              (s, i) =>
                '<div class="row" style="border-left:5px solid ' +
                colors[i % 5] +
                ';padding-left:10px"><span>' +
                esc(s.ngram) +
                "</span><span>" +
                (s.timeseries[y - from] * 1e6).toPrecision(4) +
                " per million</span></div>",
            )
            .join("");
      }
      at("chart").onpointermove = (e) => {
        const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(
          at("chart").getScreenCTM().inverse(),
        );
        at("readYear").value = Math.round(
          from + ((point.x - 32) * (to - from)) / 732,
        );
        update();
      };
      at("readYear").oninput = update;
      update();
      at("saveBooks").onclick = async () => {
        if (await call("saveResearch", result))
          toast("Exported book frequencies");
      };
    } catch (e) {
      out.textContent = e.message;
    } finally {
      button.disabled = false;
    }
  };
}
