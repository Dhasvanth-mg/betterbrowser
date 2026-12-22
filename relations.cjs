const relations = {
  P31: "Type",
  P361: "Part of",
  P527: "Includes",
  P138: "Named after",
  P170: "Creator",
  P50: "Author",
  P135: "Movement",
  P921: "Subject",
  P101: "Field of work",
  P106: "Occupation",
  P108: "Employer",
  P69: "Education",
  P800: "Notable work",
  P737: "Influenced by",
  P802: "Student",
  P1066: "Teacher",
  P140: "Religion",
  P641: "Sport",
  P2936: "Language used",
  P1412: "Language",
  P463: "Member of",
  P276: "Location",
  P131: "Administrative area",
  P112: "Founder",
  P828: "Cause",
  P1542: "Effect",
  P710: "Participant",
  P1435: "Heritage designation",
  P2579: "Studied by",
  P407: "Language of work",
  P195: "Collection",
  P136: "Genre",
  P180: "Depicts",
  P149: "Architectural style",
  P84: "Architect",
  P264: "Record label",
  P144: "Based on",
  P155: "Follows",
  P156: "Followed by",
  P2348: "Period",
  P793: "Significant event",
  P1344: "Participated in",
  P19: "Place of birth",
  P20: "Place of death",
};
module.exports = async function related({ id }, retrieve) {
  if (!/^Q[1-9]\d*$/.test(id)) throw Error("Invalid Wikidata ID");
  const query = `SELECT ?rel ?other ?otherLabel WHERE {
 VALUES ?rel { ${Object.keys(relations)
   .map((p) => "wdt:" + p)
   .join(" ")} }
 wd:${id} ?rel ?other .
 FILTER(isIRI(?other))
 SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". }
 } LIMIT 120`;
  const url =
    "https://query.wikidata.org/sparql?format=json&query=" +
    encodeURIComponent(query);
  return JSON.parse(await retrieve(url)).results.bindings.flatMap((r) => {
    const target = r.other.value.split("/").pop();
    const label = relations[r.rel.value.split("/").pop()];
    return /^Q\d+$/.test(target) && label
      ? [
          {
            label,
            property: r.rel.value.split("/").pop(),
            id: target,
            title: r.otherLabel?.value || target,
          },
        ]
      : [];
  });
};
