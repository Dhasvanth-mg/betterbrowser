const records = require("./data/tamil.json");
const factors = {
  Distance: "Distance from the delta reference point reduces access.",
  Time: "Older evidence gives weaker support for continued circulation.",
  Network: "Merchant links or travel help distant reports.",
  Social: "Relevant occupations increase contact.",
  Language: "Reading requires Tamil for the Barus text.",
  Literacy: "Direct inscription access requires reading skills.",
  Transmission: "Extra relays reduce likely reach.",
  Setting: "Rural work and urban monuments have different audiences.",
  Institution: "Access to institutions can help with religious commentary.",
};
function rank(p = {}, weights = {}, query = "") {
  const year = Number(p.to || p.year || p.from || 1250);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(Number(p.from || year)) ||
    year < 1200 ||
    year > 1270 ||
    Number(p.from || year) > year ||
    Number(p.from || year) < 1200 ||
    (p.location &&
      !/^(southern india|south india|tamil nadu|tamil region|kaveri( delta)?|thanjavur|tanjavur|india)$/i.test(
        p.location.trim(),
      )) ||
    (p.territory &&
      !/^(chola|chola empire|chola kingdom|chola heartland)$/i.test(
        p.territory.trim(),
      ))
  )
    return [];
  const terms =
    query
      .toLowerCase()
      .match(/[\p{L}\d]+/gu)
      ?.filter(
        (t) =>
          !"what how who where would could my the and did does was are someone have they about lies know from that"
            .split(" ")
            .includes(t) && t.length > 1,
      ) || [];
  return records
    .flatMap((r) => {
      const hay = [r.title, r.tags, r.fact, r.category, r.channel, r.place]
        .join(" ")
        .toLowerCase();
      if (terms.length && !terms.some((t) => hay.includes(t))) return [];
      const far = r.place === "Barus",
        read = r.channel === "Inscription",
        oral = ["Travelers", "Merchants", "Oral account", "Community"].includes(
          r.channel,
        );
      const km = Math.round(
        Math.hypot((r.x - 79.13) * 109, (r.y - 10.78) * 111),
      );
      const travel = p.travel === "Frequent",
        merchant = /merchant|trader/i.test(p.occupation);
      const relays = read ? 0 : far ? 3 : oral ? 1 : 0;
      const days = Math.ceil(km / (far ? 90 : 25)) + relays * 2;
      const values = {
        Distance: read && !travel ? 0.025 : 1 / (1 + km / (far ? 850 : 100)),
        Time: 1 / (1 + Math.max(0, year - r.end) / 180),
        Network: far
          ? travel || (!read && (merchant || p.trade === "High"))
            ? 0.95
            : p.trade === "Low"
              ? 0.12
              : 0.42
          : r.channel === "Travelers"
            ? travel
              ? 0.96
              : 0.6
            : 0.9,
        Social: p.occupation
          ? p.occupation.toLowerCase().includes(r.role)
            ? 0.98
            : 0.58
          : 0.72,
        Language:
          read && p.written
            ? /tamil/i.test(p.written)
              ? 1
              : 0.08
            : read
              ? 0.55
              : 1,
        Literacy: read
          ? p.literacy === "None"
            ? 0
            : p.literacy === "Fluent"
              ? 1
              : 0.35
          : 1,
        Transmission: 0.78 ** relays,
        Setting:
          p.setting && ["Community", "Visit"].includes(r.channel)
            ? (p.setting === "Rural") === (r.channel === "Community")
              ? 0.96
              : 0.52
            : 1,
        Institution:
          r.channel === "Oral account"
            ? p.access === "High"
              ? 0.95
              : p.access === "Low"
                ? 0.32
                : 0.6
            : 1,
      };
      const parts = Object.entries(values).map(([key, v]) => [
        key,
        v ** Math.max(0, Math.min(3, Number(weights[key] ?? 1))),
      ]);
      const blocked =
        (read && p.literacy === "None") || r.start + days / 365 > year;
      const exposure = blocked
        ? 0
        : Math.round(100 * parts.reduce((a, [, v]) => a * v, 1) ** 0.5);
      const evidence = r.primary ? 82 : 58;
      return [
        {
          ...r,
          exposure,
          parts,
          km,
          days,
          relays,
          year,
          credibility: r.primary ? 85 : 70,
          evidence,
          confidence: Math.round(evidence * values.Time * (far ? 0.42 : 0.68)),
          belief: null,
          blocked,
        },
      ];
    })
    .sort((a, b) => b.exposure - a.exposure);
}
module.exports = { records, rank, factors };
