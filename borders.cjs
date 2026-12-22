const dates = [
  -123000, -10000, -8000, -5000, -4000, -3000, -2000, -1500, -1000, -700, -500,
  -400, -323, -300, -200, -100, -1, 100, 200, 300, 400, 500, 600, 700, 800, 900,
  1000, 1100, 1200, 1279, 1300, 1400, 1492, 1500, 1530, 1600, 1650, 1700, 1715,
  1783, 1800, 1815, 1871, 1872, 1873, 1878, 1879, 1880, 1900, 1914, 1920, 1930,
  1938, 1945, 1960, 1994, 2000, 2010, 2012,
];
function snapshot(year) {
  if (
    !Number.isInteger(year) ||
    !year ||
    year < dates[0] ||
    year > new Date().getFullYear()
  )
    throw Error("No earlier snapshot for this year");
  return dates.findLast((d) => d <= year);
}
async function borders(year) {
  const date = snapshot(year);
  const file =
    "geojson/world_" + (date < 0 ? "bc" : "") + Math.abs(date) + ".geojson";
  const url =
    "https://github.com/aourednik/historical-basemaps/blob/master/" + file;
  let geo;
  for (const prefix of [
    "https://cdn.jsdelivr.net/gh/aourednik/historical-basemaps@master/",
    "https://api.github.com/repos/aourednik/historical-basemaps/contents/",
  ]) {
    try {
      const result = await fetch(prefix + file, {
        headers: {
          Accept: prefix.includes("api.github")
            ? "application/vnd.github.raw+json"
            : "*/*",
        },
        signal: AbortSignal.timeout(18000),
      });
      if (result.ok) {
        geo = await result.json();
        if (geo.features) break;
      }
    } catch {}
  }
  if (!geo?.features)
    throw Error("Boundary source unavailable. Try another snapshot.");
  const shapes = geo.features.flatMap(({ properties, geometry }) => {
    if (!geometry || !["Polygon", "MultiPolygon"].includes(geometry.type))
      return [];
    const polygons =
      geometry.type === "Polygon"
        ? [geometry.coordinates]
        : geometry.coordinates;
    const path = polygons
      .map((poly) =>
        poly
          .map(
            (ring) =>
              "M" +
              ring
                .map(
                  ([x, y]) =>
                    (((+x + 180) * 1000) / 360).toFixed(3) +
                    "," +
                    (((90 - y) * 500) / 180).toFixed(3),
                )
                .join("L") +
              "Z",
          )
          .join(""),
      )
      .join("");
    return [
      {
        name: properties.NAME || properties.ABBREVN || "Unlabelled",
        precision: properties.BORDERPRECISION,
        path,
      },
    ];
  });
  return { date, url, shapes };
}
module.exports = { snapshot, borders, dates };
