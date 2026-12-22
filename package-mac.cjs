// Builds "Better Browser.app" from the installed Electron runtime. It is signed
// only for this computer (ad hoc), not by a registered developer.
const { execFileSync } = require("node:child_process"),
  fs = require("node:fs"),
  path = require("node:path");
if (process.platform !== "darwin") throw Error("Build on macOS");
const name = "Better Browser",
  id = "local.better-browser",
  { version } = require("./package.json");
const source = path.join(__dirname, "node_modules", "electron", "dist", "Electron.app");
const out = path.join(__dirname, "out", name + " " + version);
const bundle = path.join(out, name + ".app");
const contents = path.join(bundle, "Contents");
const dir = path.join(contents, "Resources", "app");
if (!fs.existsSync(source)) throw Error("Run npm run smoke to install the runtime");

fs.rmSync(bundle, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
// ditto keeps the framework's symbolic links, which a plain copy would break.
execFileSync("ditto", [source, bundle]);

// Gives the app, or one of its helpers, its own name.
function rename(appContents, from, to, bundleId) {
  fs.renameSync(path.join(appContents, "MacOS", from), path.join(appContents, "MacOS", to));
  const plist = path.join(appContents, "Info.plist");
  for (const [key, value] of Object.entries({
    CFBundleName: to,
    CFBundleDisplayName: to,
    CFBundleExecutable: to,
    CFBundleIdentifier: bundleId,
  }))
    execFileSync("plutil", ["-replace", key, "-string", value, plist]);
}
rename(contents, "Electron", name, id);
execFileSync("plutil", ["-replace", "CFBundleShortVersionString", "-string", version, path.join(contents, "Info.plist")]);
execFileSync("plutil", ["-replace", "CFBundleVersion", "-string", version, path.join(contents, "Info.plist")]);
const frameworks = path.join(contents, "Frameworks");
for (const helper of fs.readdirSync(frameworks).filter((f) => /^Electron Helper.*\.app$/.test(f))) {
  const from = helper.slice(0, -4),
    to = from.replace("Electron", name),
    kind = (from.match(/\((\w+)\)/) || [])[1];
  fs.renameSync(path.join(frameworks, helper), path.join(frameworks, to + ".app"));
  rename(path.join(frameworks, to + ".app", "Contents"), from, to, id + ".helper" + (kind ? "." + kind : ""));
}

fs.rmSync(path.join(contents, "Resources", "default_app.asar"), { force: true });
fs.mkdirSync(dir, { recursive: true });
for (const file of require("./package-files.cjs"))
  fs.cpSync(path.join(__dirname, file), path.join(dir, file), { recursive: true });

// Changing the bundle breaks its seal, and Apple silicon will not run it unsigned.
execFileSync("codesign", ["--force", "--deep", "--sign", "-", bundle], { stdio: "inherit" });
console.log(bundle);
