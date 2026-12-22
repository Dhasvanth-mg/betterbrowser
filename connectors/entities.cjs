module.exports = async (term) => {
  const r = await fetch(
    "https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=en&limit=25&search=" +
      encodeURIComponent(term.slice(0, 150)),
    {
      headers: {
        "User-Agent":
          "BetterBrowser/0.3 (https://github.com/Dhasvanth-mg/betterbrowser)",
      },
      signal: AbortSignal.timeout(20000),
    },
  );
  if (!r.ok) throw Error("Wikidata returned " + r.status);
  return (await r.json()).search.map((d) => ({
    title: d.label || d.id,
    source: d.id + " · " + (d.description || "Wikidata"),
    url: "https://www.wikidata.org/wiki/" + d.id,
    entity: d.id,
  }));
};
