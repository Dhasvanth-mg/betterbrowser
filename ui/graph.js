async function exploreGraph(root, node) {
  const trail = [],
    history = new Map();
  let cursor = 0,
    filter = "";
  const jump = async (target) => {
    if (history.has(target.id)) {
      node = target;
      cursor = 0;
      filter = "";
      render();
      return;
    }
    root.innerHTML = "<article>Loading " + esc(target.title) + "…</article>";
    try {
      const edges = await call("world", { action: "related", id: target.id });
      history.set(target.id, { id: target.id, title: target.title, edges });
      node = target;
      cursor = 0;
      filter = "";
      render();
    } catch (e) {
      root.innerHTML =
        "<article><p>" +
        esc(e.message) +
        "</p>" +
        btn("Back", "returnGraph") +
        "</article>";
      root.onclick = () => {
        if (history.has(node.id)) {
          trail.pop();
          render();
        } else root.remove();
      };
    }
  };
  function render() {
    const edges = history.get(node.id).edges;
    const labels = [...new Set(edges.map((e) => e.label))];
    const matching = edges.filter((e) => !filter || e.label === filter);
    const shown = matching.slice(cursor, cursor + 10);
    const h = Math.max(160, shown.length * 64 + 16),
      mid = h / 2;
    const truncate = (s, n) => esc(s.length > n ? s.slice(0, n - 1) + "…" : s);
    const lines = shown
      .map((e, i) => {
        const y = 40 + i * 64;
        return `<path d="M210 ${mid} C300 ${mid} 260 ${y} 360 ${y} H528" fill="none" stroke="var(--sub)" stroke-width="1.5"/><text x="438" y="${y - 8}" text-anchor="middle">${truncate(e.label, 22)}</text>
 <g data-next="${i}" tabindex="0" role="button" aria-label="${esc(e.title)}"><title>${esc(e.label + " · " + e.title)}</title>
 <rect x="528" y="${y - 23}" rx="8" width="257" height="46" fill="var(--panel)" stroke="var(--accent)"/>
 <text x="540" y="${y + 5}">${truncate(e.title, 27)}</text></g>`;
      })
      .join("");
    root.innerHTML = `<article><div class="row"><small>KNOWLEDGE CONNECTIONS</small>${btn("Close", "hideGraph")}</div>
 <div>${trail.map((n, i) => btn(n.title, "ancestor", i, "link")).join(" › ")}</div><h3>${esc(node.title)}</h3>
 <p class="muted">Current Wikidata relationships can postdate the selected year. Select a node to follow its links. Up to 120 relationships per entity.</p>
 <div class="row">${btn("Inspect " + node.id, "open", "https://www.wikidata.org/wiki/" + node.id, "link")}${btn("Export explored graph", "saveGraph")}</div>
 ${
   edges.length
     ? `<label>Relationship<select><option value="">All relationships</option>${opts(labels, filter)}</select></label>
 <svg class="relationsMap" viewBox="0 0 800 ${h}">${lines}
 <rect x="8" width="202" y="${mid - 27}" height="54" rx="9" fill="var(--accent)"/><text x="109" text-anchor="middle" y="${mid + 5}" style="fill:var(--panel)">${truncate(node.title, 20)}</text></svg>
 <div class="row">${cursor ? btn("Previous", "prevEdges") : ""}<span>${cursor + 1} to ${cursor + shown.length} of ${matching.length}</span>${cursor + 10 < matching.length ? btn("Next", "nextEdges") : ""}</div>`
     : "No indexed connections."
 }</article>`;
    const select = root.querySelector("select");
    if (select)
      select.onchange = () => {
        filter = select.value;
        cursor = 0;
        render();
      };
    root.onkeydown = (e) => {
      if (
        e.target.hasAttribute("data-next") &&
        ["Enter", " "].includes(e.key)
      ) {
        e.preventDefault();
        e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      }
    };
    root.onclick = async (e) => {
      const g = e.target.closest("[data-next]");
      if (g) {
        trail.push(node);
        await jump(shown[+g.dataset.next]);
        return;
      }
      const { do: action, v } = e.target.dataset;
      if (action === "hideGraph") root.replaceChildren();
      if (action === "ancestor") {
        const next = trail[+v];
        trail.splice(+v);
        await jump(next);
      }
      if (action === "prevEdges" || action === "nextEdges") {
        cursor += action === "nextEdges" ? 10 : -10;
        render();
      }
      if (
        action === "saveGraph" &&
        (await call("saveResearch", {
          source: "Wikidata CC0, contemporary catalogue relationships",
          nodes: [...history.values()],
        }))
      )
        toast("Graph exported");
    };
  }
  root.scrollIntoView({ block: "nearest" });
  await jump(node);
}
