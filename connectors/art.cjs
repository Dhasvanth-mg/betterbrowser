module.exports = async (term) => {
  const url =
    "https://api.artic.edu/api/v1/artworks/search?limit=24&fields=id,title,date_display,artist_display,place_of_origin,image_id,is_public_domain&q=" +
    encodeURIComponent(term.slice(0, 150));
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw Error("Art Institute returned " + r.status);
  return (await r.json()).data.map((d) => ({
    title: d.title,
    url: "https://www.artic.edu/artworks/" + d.id,
    source: [
      "Art Institute of Chicago",
      d.artist_display,
      d.date_display,
      d.place_of_origin,
    ]
      .filter(Boolean)
      .join(" · "),
    image:
      d.is_public_domain && /^[a-f0-9-]+$/i.test(d.image_id)
        ? "https://www.artic.edu/iiif/2/" +
          d.image_id +
          "/full/843,/0/default.jpg"
        : null,
  }));
};
