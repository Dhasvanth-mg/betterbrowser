module.exports = async (term) => {
  const url = new URL("https://archive.org/advancedsearch.php");
  url.search = new URLSearchParams({
    q: 'title:("' + term.replace(/[^\p{L}\d ]/gu, " ").slice(0, 100) + '")',
    "fl[]": "identifier,title,creator,date",
    rows: 12,
    output: "json",
  });
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw Error("Archive returned " + res.status);
  return (await res.json()).response.docs.map((d) => ({
    title: String(d.title || d.identifier),
    source:
      [d.creator, d.date].filter(Boolean).join(" · ") || "Metadata unavailable",
    url: "https://archive.org/details/" + encodeURIComponent(d.identifier),
  }));
};
