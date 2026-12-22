const {
  app,
  BrowserWindow,
  WebContentsView,
  ipcMain,
  session,
  dialog,
  Menu,
  shell,
} = require("electron");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs"),
  path = require("node:path");
const { records, rank, factors } = require("./engine.cjs");
const { readCollection, selectRecords } = require("./collections.cjs");
const { borders, snapshot } = require("./borders.cjs");
const life = require("./life.cjs");
const { loadMedia } = require("./media.cjs");
const { createStore } = require("./cases.cjs");
const news = require("./news.cjs");
const globe = require("./godseye.cjs");
const smoke = process.argv.includes("--smoke");
const mac = process.platform === "darwin";
if (smoke)
  app.setPath(
    "userData",
    fs.mkdtempSync(path.join(app.getPath("temp"), "bb-test-")),
  );
if (!smoke && app.isPackaged) {
  const sessionPath = path.join(app.getPath("userData"), "DesktopSession");
  fs.mkdirSync(sessionPath, { recursive: true });
  app.setPath("sessionData", sessionPath);
  if (!app.requestSingleInstanceLock()) app.quit();
  app.on("second-instance", () => {
    if (win && !win.isDestroyed()) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
}
let win,
  db,
  cases,
  currentCase = "",
  capturing = false,
  tabs = [],
  active = 0,
  split = 0,
  seq = 0,
  lastSearch = 0;
const connectors = Object.fromEntries(
  fs
    .readdirSync(path.join(__dirname, "connectors"))
    .filter((f) => f.endsWith(".cjs"))
    .map((f) => [f.slice(0, -4), require("./connectors/" + f)]),
);
const downloads = new Map();
const allowedPermissions = ["geolocation", "notifications", "media"];
function permissionAllowed(wc, permission, requestingOrigin) {
  if (!wc || wc.isDestroyed() || !allowedPermissions.includes(permission))
    return false;
  const tab = tabs.find((t) => t.view.webContents === wc);
  if (!tab || ![active, split].includes(tab.id)) return false;
  try {
    const origin = new URL(wc.getURL()).origin;
    return (
      origin.startsWith("https://") &&
      new URL(requestingOrigin).origin === origin &&
      tab.permissionOrigin === origin &&
      tab.permissions.includes(permission)
    );
  } catch {
    return false;
  }
}
const get = (id) => tabs.find((t) => t.id === id);
const valid = (u) => {
  try {
    return ["https:", "http:"].includes(new URL(u).protocol);
  } catch {
    return false;
  }
};
const save = (kind, name, obj) =>
  db
    .prepare("INSERT OR REPLACE INTO item VALUES(?,?,?)")
    .run(kind, name, JSON.stringify(obj));
const list = (kind) =>
  db
    .prepare(
      "SELECT name,value FROM item WHERE kind=? ORDER BY rowid DESC LIMIT 500",
    )
    .all(kind)
    .map((r) => ({ ...JSON.parse(r.value), name: r.name }));
function render() {
  if (!win || win.isDestroyed()) return;
  const [w, h] = win.getContentSize();
  for (const t of tabs) {
    const visible = t.id === active || t.id === split;
    t.view.setVisible(visible);
    if (visible) {
      const mid = Math.floor(w / 2);
      t.view.setBounds({
        x: t.id === split ? mid + 1 : 0,
        y: split ? 130 : 100,
        width: split ? mid - 1 : w,
        height: Math.max(1, h - (split ? 130 : 100)),
      });
    }
  }
  win.webContents.send("state", {
    tabs: tabs.map(({ view, ...t }) => t),
    active,
    split,
  });
}
function select(id) {
  active = get(id)?.id || 0;
  split = 0;
  render();
  if (!active) win.webContents.focus();
}
function close(id) {
  const t = get(id);
  if (!t) return;
  tabs = tabs.filter((a) => a !== t);
  win.contentView.removeChildView(t.view);
  t.view.webContents.close({ waitForBeforeUnload: false });
  if (id === active) select(split || tabs.at(-1)?.id);
  else {
    if (split === id) split = 0;
    render();
  }
}
function open(url, priv = false, group = "") {
  if (!valid(url)) throw Error("Only HTTP and HTTPS are supported");
  const id = ++seq;
  const partition = priv ? "private-" + id : "persist:web";
  const ses = session.fromPartition(partition);
  if (!ses.configuredBB) {
    ses.configuredBB = true;
    ses.setPermissionCheckHandler((wc, p, origin) =>
      permissionAllowed(wc, p, origin),
    );
    ses.setPermissionRequestHandler((wc, p, cb, d) =>
      cb(
        d.isMainFrame !== false &&
          permissionAllowed(wc, p, d.requestingUrl || wc?.getURL()),
      ),
    );
    ses.webRequest.onBeforeRequest({ urls: ["file://*/*"] }, (_, cb) =>
      cb({ cancel: true }),
    );
    ses.on("will-download", (event, item) => {
      const name = String(Date.now()),
        title = item.getFilename();
      if (!priv) downloads.set(name, item);
      item.setSaveDialogOptions({ title: "Save download" });
      item.once("done", (_, status) => {
        downloads.delete(name);
        if (!priv && !win.isDestroyed()) {
          save("Downloads", name, { title, status, path: item.getSavePath() });
          render();
        }
      });
    });
  }
  const view = new WebContentsView({
    webPreferences: {
      partition,
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });
  const t = {
    view,
    id,
    url,
    priv,
    group,
    permissions: [],
    permissionOrigin: "",
    title: "Loading…",
  };
  const wc = view.webContents;
  tabs.push(t);
  win.contentView.addChildView(view);
  wc.setWindowOpenHandler(({ url }) => {
    if (valid(url)) open(url, priv, t.group);
    return { action: "deny" };
  });
  for (const ev of ["will-navigate", "will-redirect"])
    wc.on(ev, (e, url) => {
      if (!valid(typeof url === "string" ? url : url.url)) e.preventDefault();
    });
  wc.on("before-input-event", (e, input) => {
    if (input.type !== "keyDown" || !(mac ? input.meta : input.control)) return;
    const k = input.key.toLowerCase();
    if (["l", "t", "w"].includes(k)) {
      e.preventDefault();
      if (k === "w") return close(id);
      if (k === "t") select(0);
      win.webContents.focus();
      win.webContents.send("state", { key: "address" });
    }
  });
  wc.on("did-start-navigation", (_, details) => {
    if (details.isMainFrame && valid(details.url)) {
      t.url = details.url;
      render();
    }
  });
  wc.on("page-title-updated", (_, title) => {
    t.title = title;
    render();
  });
  function loaded(_, u, inPage) {
    if (!valid(u)) return;
    if (t.permissionOrigin !== new URL(u).origin) {
      t.permissions = [];
      t.permissionOrigin = new URL(u).origin;
    }
    t.url = u;
    t.title = wc.getTitle() || new URL(u).hostname;
    t.error = "";
    // The globe rewrites its address as the camera moves. That is not history.
    if (!priv && !(inPage === true && globe.owns(u)))
      save("History", String(Date.now()) + "-" + id, {
        url: u,
        title: t.title,
      });
    render();
  }
  wc.on("did-navigate", loaded);
  wc.on("did-navigate-in-page", (e, u, main) => {
    if (main) loaded(e, u, true);
  });
  wc.on("did-fail-load", (_, code, msg, u, main) => {
    if (main && code !== -3) {
      t.error = msg;
      t.title = "Failed · " + msg;
      render();
    }
  });
  select(id);
  wc.loadURL(url).catch(() => {});
  return t;
}
// Feedback goes to the toolbar because the page view covers the shell.
async function capture() {
  if (capturing) return;
  const t = get(active);
  const report = (message, ok) =>
    win.webContents.send("state", { key: "captured", message, ok });
  if (!t) return report("Open a web page to capture it", false);
  capturing = true;
  try {
    const record = await cases.capture(t.view.webContents, {
      caseId: currentCase,
      priv: t.priv,
    });
    report("Captured", true);
    return record;
  } catch (e) {
    report(e.message, false);
  } finally {
    capturing = false;
  }
}
const outletRatings = () =>
  Object.fromEntries(list("Outlet").map((r) => [r.name, r.lean]));
// The headline and address of the open page, to start a coverage search.
async function article() {
  const t = get(active);
  if (!t) throw Error("Open an article first");
  const wc = t.view.webContents,
    url = wc.getURL();
  const found = await wc.executeJavaScript(
    'document.querySelector(\'meta[property="og:title"]\')?.content || document.querySelector("h1")?.innerText || document.title',
  );
  let title = String(found || wc.getTitle()).replace(/\s+/g, " ").trim().slice(0, 300);
  const domain = new URL(url).hostname.replace(/^www\./, "");
  // A page without a headline is titled with its address, which is no story.
  if (title.includes(new URL(url).host) || /^https?:/i.test(title)) title = "";
  select(0);
  return {
    url,
    title,
    priv: t.priv,
    query: news.keywords(title),
    outlet: news.describe({ domain, outlet: domain }, outletRatings()),
  };
}
function workspace(a) {
  const clean = {};
  for (const key of ["p", "weights", "compare"]) {
    clean[key] = Object.fromEntries(
      Object.entries(a[key] || {}).filter(
        ([k, v]) =>
          /^[a-zA-Z]+$/.test(k) &&
          (key === "weights" ? Number.isFinite(v) : typeof v === "string"),
      ),
    );
  }
  for (const obj of [clean.p, clean.compare])
    if (obj.life) obj.life = JSON.stringify(life.profile(obj.life));
  for (const obj of [clean.p, clean.compare])
    if (obj.collection)
      obj.collection = JSON.stringify(readCollection(obj.collection));
  return {
    ...clean,
    pins: Array.isArray(a.pins)
      ? a.pins.slice(0, 6).map((p) => workspace({ p }).p)
      : [],
    query: String(a.query || ""),
    notes: String(a.notes || ""),
    links: (Array.isArray(a.links) ? a.links : [])
      .filter((u) => typeof u === "string" && valid(u))
      .slice(0, 50),
  };
}
ipcMain.handle("call", async (e, action, a = {}) => {
  if (!win || win.isDestroyed() || e.sender.isDestroyed()) return;
  if (
    e.sender !== win.webContents ||
    e.senderFrame !== win.webContents.mainFrame
  )
    throw Error("Invalid sender");
  const t = get(active),
    wc = t?.view.webContents;
  switch (action) {
    case "init":
      render();
      return {
        factors,
        adjustments: require("./routes.cjs").adjustments,
        ratings: require("./routes.cjs").ratings,
        corpora: require("./ngrams.cjs").corpora,
        channels: require("./routes.cjs").channels,
        media: life.media,
        roles: life.roles,
        profiles: list("People"),
        grades: require("./routes.cjs").grades,
        collections: list("Collections"),
        connectors: Object.keys(connectors),
        draft: list("Draft")[0],
      };
    case "profile": {
      const person = life.profile(a.person);
      if (a.save) {
        if (!person.name) throw Error("Enter a profile name");
        save("People", person.name, { person });
      }
      return person;
    }
    case "life":
      return life.assemble(a.p, a.extra || []);
    case "media":
      return loadMedia(a);
    case "validateCollection":
      return JSON.stringify(readCollection(a.collection));
    case "keep": {
      const c = readCollection(a.collection);
      const name = require("node:crypto").randomUUID();
      save("Collections", name, { collection: JSON.stringify(c) });
      return name;
    }
    case "collections":
      return list("Collections");
    case "borders": {
      const key = String(snapshot(a.year));
      const row = db
        .prepare("SELECT value FROM item WHERE kind='Boundaries' AND name=?")
        .get(key);
      if (row) return JSON.parse(row.value);
      const map = await borders(a.year);
      save("Boundaries", key, map);
      return map;
    }
    case "capture":
      return capture();
    case "cases":
      return { ...cases.all(), current: currentCase };
    case "caseCurrent":
      currentCase = String(a.id || "");
      save("Setting", "case", { id: currentCase });
      break;
    case "caseSave":
      return cases.saveCase(a.value);
    case "caseDelete":
      cases.deleteCase(a.id);
      break;
    case "captureAssign":
      cases.assign(a.id, a.caseId);
      break;
    case "captureVerify":
      return cases.verify(a.id);
    case "captureImage":
      return cases.image(a.id);
    case "captureReveal":
      shell.showItemInFolder(cases.file(a.id));
      break;
    case "captureDelete":
      cases.removeCapture(a.id);
      break;
    case "article":
      return article();
    case "crossref":
      return news.crossReference(a, outletRatings());
    case "ticker":
      return news.ticker();
    case "outletLean":
      if (![...news.leans, "Unrated"].includes(a.lean)) throw Error("Unknown rating");
      save("Outlet", String(a.domain).slice(0, 100), { lean: a.lean });
      break;
    case "godsEyeStatus":
      return globe.installed();
    case "godsEye": {
      const base = await globe.start(path.join(app.getPath("userData"), "gods-eye.log"));
      const target = base + globe.link(a.lat, a.lon);
      const shown = tabs.find((tab) => !tab.priv && globe.owns(tab.url));
      if (!shown) open(target);
      else {
        select(shown.id);
        if (target !== base + "/") shown.view.webContents.loadURL(target).catch(() => {});
      }
      break;
    }
    case "rank":
      if (a.p?.collection) return selectRecords(a.p, a.weights, a.query);
      return rank(a.p, a.weights, a.query);
    case "open":
      open(a.url, a.priv, a.group);
      break;
    case "go":
      if (wc && valid(a.url)) {
        t.url = a.url;
        render();
        wc.loadURL(a.url).catch(() => {});
      } else open(a.url);
      break;
    case "select":
      select(a.id);
      break;
    case "close":
      close(a.id);
      break;
    case "group":
      if (t) t.group = String(a.group).slice(0, 30);
      render();
      break;
    case "split":
      split = t && get(a.id) && a.id !== active ? a.id : 0;
      render();
      break;
    case "back":
      wc?.navigationHistory.goBack();
      break;
    case "forward":
      wc?.navigationHistory.goForward();
      break;
    case "reload":
      wc?.reload();
      break;
    case "mark":
      if (t && !t.priv)
        save("Bookmarks", t.url, {
          title: t.title,
          url: t.url,
          group: a.group,
        });
      break;
    case "permissions": {
      const tab = get(a.id);
      if (
        !tab ||
        !a.origin.startsWith("https://") ||
        new URL(tab.view.webContents.getURL()).origin !== a.origin
      )
        throw Error("The site has changed");
      tab.permissions = allowedPermissions.filter((k) =>
        a.permissions.includes(k),
      );
      tab.permissionOrigin = a.origin;
      render();
      break;
    }
    case "transfer": {
      const item = downloads.get(a.name);
      if (!item) return;
      if (a.command === "cancel") item.cancel();
      if (a.command === "pause") item.pause();
      if (a.command === "resume" && item.canResume()) item.resume();
      break;
    }
    case "list":
      if (a.kind === "Downloads")
        return [
          ...Array.from(downloads, ([name, item]) => ({
            name,
            title: item.getFilename(),
            status:
              (item.isPaused() ? "Paused" : "Downloading") +
              " · " +
              item.getReceivedBytes() +
              " / " +
              (item.getTotalBytes() || "unknown") +
              " bytes",
            running: true,
            paused: item.isPaused(),
          })),
          ...list("Downloads"),
        ];
      return list(a.kind);
    case "delete":
      db.prepare("DELETE FROM item WHERE kind=? AND name=?").run(
        a.kind,
        a.name,
      );
      break;
    case "draft":
      save("Draft", "current", workspace(a));
      break;
    case "save":
      save("Workspaces", a.name, workspace(a));
      break;
    case "export": {
      const r = await dialog.showSaveDialog(win, {
        defaultPath: "research.json",
      });
      if (r.filePath)
        fs.writeFileSync(r.filePath, JSON.stringify(workspace(a), null, 2));
      return !r.canceled;
    }
    case "import": {
      const r = await dialog.showOpenDialog(win, {
        filters: [{ name: "Research", extensions: ["json"] }],
      });
      if (!r.canceled) {
        const f = r.filePaths[0];
        if (fs.statSync(f).size > 12e6) throw Error("Session too large");
        return workspace(JSON.parse(fs.readFileSync(f, "utf8")));
      }
      break;
    }
    case "saveResearch": {
      const result = await dialog.showSaveDialog(win, {
        defaultPath: "world-research.json",
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (result.canceled || !result.filePath) return false;
      await fs.promises.writeFile(
        result.filePath,
        JSON.stringify({ exportedAt: new Date().toISOString(), ...a }, null, 2),
      );
      return true;
    }
    case "world":
      return require("./world.cjs").world(a);
    case "archive":
      if (Date.now() - lastSearch < 3000)
        throw Error("Please wait three seconds");
      lastSearch = Date.now();
      return connectors[a.name](a.term);
    case "ask":
      return require("./providers.cjs")(a);
  }
});
app.on("will-quit", globe.stop);
app
  .whenReady()
  .then(async () => {
    db = new DatabaseSync(path.join(app.getPath("userData"), "library.sqlite"));
    db.exec(
      fs.readFileSync(path.join(__dirname, "migrations/001.sql"), "utf8"),
    );
    cases = createStore(db, path.join(app.getPath("userData"), "evidence"));
    currentCase = list("Setting").find((r) => r.name === "case")?.id || "";
    const insert = db.prepare(
      "INSERT OR REPLACE INTO evidence VALUES(?,?,?,?,?)",
    );
    for (const r of records)
      insert.run(r.id, r.place, r.start, r.end, JSON.stringify(r));
    win = new BrowserWindow({
      width: 1390,
      height: 920,
      minWidth: 840,
      minHeight: 600,
      show: !smoke,
      webPreferences: {
        backgroundThrottling: !smoke,
        preload: path.join(__dirname, "preload.cjs"),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.on("resize", render);
    win.on("closed", () => {
      for (const t of tabs) t.view.webContents.close();
      app.quit();
    });
    const shortcut = (key) => {
      select(0);
      win.webContents.send("state", { key });
    };
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        // macOS uses the first menu as the app's own, so it gets one.
        ...(mac ? [{ role: "appMenu" }] : []),
        {
          label: "Browser",
          submenu: [
            {
              label: "New tab",
              accelerator: "CmdOrCtrl+T",
              click: () => shortcut("address"),
            },
            {
              label: "Address",
              accelerator: "CmdOrCtrl+L",
              click: () => {
                win.webContents.focus();
                win.webContents.send("state", { key: "address" });
              },
            },
            {
              label: "Close tab",
              accelerator: "CmdOrCtrl+W",
              click: () => close(active),
            },
            {
              label: "Research",
              accelerator: "CmdOrCtrl+Shift+H",
              click: () => shortcut("home"),
            },
            {
              label: "Capture evidence",
              accelerator: "CmdOrCtrl+Shift+S",
              click: () => capture(),
            },
            ...(mac ? [] : [{ role: "quit" }]),
          ],
        },
        { role: "editMenu" },
        { role: "viewMenu", submenu: [{ role: "togglefullscreen" }] },
        ...(mac ? [{ role: "windowMenu" }] : []),
      ]),
    );
    win.setMenuBarVisibility(false);
    await win.loadFile("ui/index.html");
    if (smoke) require("./tests/smoke.cjs")({ win, open, app, list, close });
  })
  .catch((e) => {
    console.error(e);
    app.exit(1);
  });
