module.exports = async (term) => {
  const url =
    "https://openlibrary.org/search.json?limit=25&q=" +
    encodeURIComponent(term.slice(0, 150));
  const r = await fetch(url, {
    headers: {
      "User-Agent":
        "BetterBrowser/0.3 (https://github.com/Dhasvanth-mg/betterbrowser)",
    },
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw Error("Open Library returned " + r.status);
  return (await r.json()).docs
    .filter((d) => /^\/works\/OL\d+W$/.test(d.key))
    .map((d) => ({
      title: d.title,
      url: "https://openlibrary.org" + d.key,
      source: [
        "Open Library",
        d.author_name?.join(", "),
        d.first_publish_year
          ? "First publication " + d.first_publish_year
          : "Unknown date",
      ]
        .filter(Boolean)
        .join(" · "),
    }));
};
