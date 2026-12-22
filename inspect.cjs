const precision = [
  "billion years",
  "hundred million years",
  "ten million years",
  "million years",
  "hundred thousand years",
  "ten thousand years",
  "millennium",
  "century",
  "decade",
  "year",
  "month",
  "day",
  "hour",
  "minute",
  "second",
];
function readSource(snak) {
  const v = snak.datavalue?.value;
  let label =
    typeof v === "string" ? v : v?.id || v?.text || v?.time?.split("T")[0];
  if (!label) return [];
  let url;
  if (typeof v === "string" && /^https?:\/\//.test(v)) url = v;
  if (v.id && /^Q\d+$/.test(v.id))
    url = "https://www.wikidata.org/wiki/" + v.id;
  return [{ property: snak.property, label, url }];
}
function extract(entity, property) {
  return (entity.claims[property] || []).flatMap((s) => {
    const v = s.mainsnak.datavalue?.value;
    if (!v?.time) return [];
    const date = v.time.split("T")[0];
    return [
      {
        date,
        year: parseInt(date, 10),
        precision: precision[v.precision] || "unspecified",
        rank: s.rank,
        calendar: v.calendarmodel?.split("/").pop(),
        revision: entity.lastrevid,
        url:
          "https://www.wikidata.org/wiki/Special:PermanentLink/" +
          entity.lastrevid +
          "#" +
          property,
        qualifiers: Object.values(s.qualifiers || {})
          .flat()
          .flatMap(readSource),
        references: (s.references || []).map((ref) =>
          Object.values(ref.snaks || {})
            .flat()
            .flatMap(readSource),
        ),
      },
    ];
  });
}
async function inspect({ id, kind }, properties, retrieve) {
  if (!/^Q[1-9]\d*$/.test(id)) throw Error("Invalid entity");
  const property = Object.keys(properties).find((k) => properties[k] === kind);
  if (!property) throw Error("Unrecognized date type");
  const data = JSON.parse(
    await retrieve(
      "https://www.wikidata.org/wiki/Special:EntityData/" + id + ".json",
    ),
  );
  return extract(data.entities[id], property);
}
module.exports = { extract, inspect };
