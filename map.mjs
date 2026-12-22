import { geoPath, geoEquirectangular } from "d3-geo";
import topo from "topojson-client";
import fs from "node:fs";
const world = JSON.parse(
  fs.readFileSync("node_modules/world-atlas/land-50m.json"),
);
const path = geoPath(
  geoEquirectangular()
    .center([89, 8])
    .translate([500, 250])
    .scale((32 * 180) / Math.PI)
    .clipExtent([
      [0, 0],
      [1000, 500],
    ]),
);
fs.writeFileSync(
  "ui/land.js",
  "const land=" + JSON.stringify(path(topo.feature(world, world.objects.land))),
);
const globe = JSON.parse(
  fs.readFileSync("node_modules/world-atlas/land-110m.json"),
);
const outline = geoPath(
  geoEquirectangular()
    .translate([500, 250])
    .scale(500 / Math.PI),
);
fs.appendFileSync(
  "ui/land.js",
  ";const globe=" +
    JSON.stringify(outline(topo.feature(globe, globe.objects.land))),
);
