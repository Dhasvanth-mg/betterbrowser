// Runs God's Eye View, a separate app installed by setup-gods-eye.cjs, as a
// server on this computer so it can be opened in an ordinary sandboxed tab.
const { spawn, spawnSync } = require("node:child_process"),
  fs = require("node:fs"),
  net = require("node:net"),
  path = require("node:path");

const preferred = 4173; // Its settings are stored per address, so keep one.
let child = null,
  base = "",
  pending = null;

function folder() {
  return [
    path.join(__dirname, "vendor", "gods-eye-view"),
    // The packaged build sits in out/<name>/resources/app, or on a Mac in
    // out/<name>/Better Browser.app/Contents/Resources/app.
    path.resolve(__dirname, "..", "..", "..", "..", "vendor", "gods-eye-view"),
    path.resolve(__dirname, "..", "..", "..", "..", "..", "..", "vendor", "gods-eye-view"),
  ].find((d) => fs.existsSync(path.join(d, "node_modules", "vite", "bin", "vite.js")));
}
async function answers(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    return res.ok && /<title>God.{1,6}s Eye View/i.test(await res.text());
  } catch {
    return false;
  }
}
const free = (port) =>
  new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(0));
    server.listen(port, "localhost", () => {
      const found = server.address().port;
      server.close(() => resolve(found));
    });
  });
// Keys already in this computer's environment belong to other work. The globe
// gets only the keys entered in its own settings.
const cleanEnv = (env) =>
  Object.fromEntries(Object.entries(env).filter(([k]) => !/(KEY|TOKEN|SECRET|PASSWORD|CLIENT_ID)$/i.test(k)));

async function launch(logFile) {
  if (child && child.exitCode === null && (await answers(base))) return base;
  if (await answers("http://localhost:" + preferred)) return (base = "http://localhost:" + preferred);
  const dir = folder();
  if (!dir) throw Error("God's Eye View is not installed. Run npm run gods-eye:setup in the Better Browser folder.");
  stop();
  const port = (await free(preferred)) || (await free(0));
  base = "http://localhost:" + port;
  const log = fs.openSync(logFile, "w");
  child = spawn(
    process.execPath,
    [path.join(dir, "node_modules", "vite", "bin", "vite.js"), "--host", "localhost", "--port", String(port), "--strictPort"],
    {
      cwd: dir,
      env: { ...cleanEnv(process.env), ELECTRON_RUN_AS_NODE: "1" },
      windowsHide: true,
      stdio: ["ignore", log, log],
    },
  );
  fs.closeSync(log);
  const started = child;
  for (let i = 0; i < 240; i++) {
    if (started.exitCode !== null) break;
    if (await answers(base)) return base;
    await new Promise((r) => setTimeout(r, 500));
  }
  stop();
  throw Error("God's Eye View did not start. Details are in " + logFile);
}
function start(logFile) {
  pending ??= launch(logFile).finally(() => (pending = null));
  return pending;
}
// Stops only the server this app started.
function stop() {
  if (child && child.exitCode === null) {
    if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true });
    else child.kill();
  }
  child = null;
}
const owns = (url) => !!base && String(url).startsWith(base + "/");
function link(lat, lon) {
  const a = Number(lat),
    b = Number(lon);
  if (lat === undefined || lat === "" || !(Math.abs(a) <= 90) || !(Math.abs(b) <= 180)) return "/";
  return "/#lat=" + a.toFixed(5) + "&lon=" + b.toFixed(5) + "&alt=4000&heading=0&pitch=-45";
}
module.exports = { start, stop, owns, link, cleanEnv, installed: () => !!folder() };
