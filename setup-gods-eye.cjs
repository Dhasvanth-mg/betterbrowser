// Installs God's Eye View by Bilawal Sidhu (MIT licence) beside Better Browser.
// https://github.com/bilawalsidhu/gods-eye-view . Its data feeds carry their own
// terms: see DATA_SOURCES.md in the installed folder.
const { execFileSync, execSync } = require("node:child_process"),
  fs = require("node:fs"),
  path = require("node:path");
const repo = "https://github.com/bilawalsidhu/gods-eye-view.git";
const commit = "65ca770ec36103d230da878d027599a625854ff3"; // reviewed version
const cwd = path.join(__dirname, "vendor", "gods-eye-view");
const git = (...args) => execFileSync("git", args, { cwd, stdio: "inherit" });
fs.mkdirSync(cwd, { recursive: true });
if (!fs.existsSync(path.join(cwd, ".git"))) git("init", "-q");
git("fetch", "-q", "--depth", "1", repo, commit);
git("checkout", "-q", "--detach", commit);
// Install scripts stay off. The only ones it declares fetch a test browser and
// tune two packages that work without them.
execSync("npm ci --ignore-scripts --no-audit --no-fund", { cwd, stdio: "inherit" });
console.log("God's Eye View installed in " + cwd);
