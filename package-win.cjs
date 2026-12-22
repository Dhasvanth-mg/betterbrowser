const fs = require("node:fs"),
  path = require("node:path");
if (process.platform !== "win32") throw Error("Build on Windows");
const source = path.join(__dirname, "node_modules", "electron", "dist");
const out = path.join(
  __dirname,
  "out",
  "Better Browser " + require("./package.json").version,
);
const dir = path.join(out, "resources", "app");
if (!fs.existsSync(path.join(source, "electron.exe")))
  throw Error("Run npm run smoke to install the runtime");
fs.mkdirSync(out, { recursive: true });
for (const file of fs.readdirSync(source)) {
  if (file === "resources") continue;
  fs.cpSync(
    path.join(source, file),
    path.join(out, file === "electron.exe" ? "Better Browser.exe" : file),
    { recursive: true },
  );
}
fs.mkdirSync(dir, { recursive: true });
for (const file of require("./package-files.cjs")) {
  fs.cpSync(path.join(__dirname, file), path.join(dir, file), {
    recursive: true,
  });
}
console.log(path.join(out, "Better Browser.exe"));
