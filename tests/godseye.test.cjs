const test = require("node:test"),
  assert = require("node:assert/strict");
const globe = require("../godseye.cjs");

test("globe links carry a valid position or none", () => {
  assert.equal(globe.link("13.08", 80.27), "/#lat=13.08000&lon=80.27000&alt=4000&heading=0&pitch=-45");
  for (const bad of [[undefined, undefined], ["", ""], [95, 0], [0, "east"]]) assert.equal(globe.link(...bad), "/");
});

test("the globe server inherits no keys from this computer", () => {
  const env = globe.cleanEnv({ PATH: "p", OPENAI_API_KEY: "a", CESIUM_ION_TOKEN: "b", OPENSKY_CLIENT_SECRET: "c", FIRMS_MAP_KEY: "d" });
  assert.deepEqual(Object.keys(env), ["PATH"]);
});
