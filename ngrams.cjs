const corpora = {
  en: "English",
  "en-US": "American English",
  "en-GB": "British English",
  zh: "Chinese",
  "en-fiction": "English fiction",
  fr: "French",
  de: "German",
  iw: "Hebrew",
  it: "Italian",
  ru: "Russian",
  es: "Spanish",
};
async function books({ terms, from, to, corpus }, retrieve) {
  if (
    !Object.hasOwn(corpora, corpus) ||
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 1500 ||
    to > 2022 ||
    from >= to
  )
    throw Error("Select two different years between 1500 and 2022.");
  const phrases = terms.split(",").map((t) => t.trim());
  if (
    phrases.length > 5 ||
    phrases.some(
      (t) =>
        !t ||
        t.length > 90 ||
        t.split(/\s+/).length > 7 ||
        !/^[\p{L}\p{M}\d '’.-]+$/u.test(t),
    )
  )
    throw Error(
      "Use up to five comma-separated phrases of one to seven words.",
    );
  const params = new URLSearchParams({
    content: phrases.join(","),
    year_start: from,
    year_end: to,
    corpus,
    smoothing: 0,
  });
  const base = "https://books.google.com/ngrams/";
  const series = JSON.parse(await retrieve(base + "json?" + params));
  if (
    !Array.isArray(series) ||
    series.some(
      (s) =>
        !Array.isArray(s.timeseries) ||
        s.timeseries.length !== to - from + 1 ||
        !s.timeseries.every(Number.isFinite),
    )
  )
    throw Error("The source did not return the requested time interval.");
  return {
    url: base + "graph?" + params,
    source: "Google Books Ngram Viewer",
    corpus: corpora[corpus],
    from,
    to,
    series,
    terms: phrases,
  };
}
module.exports = { books, corpora };
