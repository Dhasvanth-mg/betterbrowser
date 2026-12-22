// Evidence captures and investigation cases, stored on this computer.
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");

const types = ["Person", "Organisation", "Domain", "Place", "Event", "Other"];
// Admiralty code: source reliability A to F, information credibility 1 to 6.
const reliability = ["A", "B", "C", "D", "E", "F"];
const files = ["page.mhtml", "screenshot.png"];
const text = (v, max = 220) => String(v ?? "").trim().slice(0, max);
const sha = (data) => crypto.createHash("sha256").update(data).digest("hex");

function date(v) {
  const s = text(v, 10);
  if (!s) return "";
  const full = s.length === 4 ? s + "-01-01" : s;
  const d = new Date(full + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(full) || Number.isNaN(d.valueOf()) || d.toISOString().slice(0, 10) !== full)
    throw Error("Dates are YYYY or YYYY-MM-DD");
  return s;
}
function point(lat, lon) {
  if (text(lat) === "" && text(lon) === "") return {};
  const a = Number(lat),
    b = Number(lon);
  if (text(lat) === "" || text(lon) === "" || !(Math.abs(a) <= 90) || !(Math.abs(b) <= 180))
    throw Error("Give both latitude (-90 to 90) and longitude (-180 to 180)");
  return { lat: a, lon: b };
}

// A page that has only just opened or been shown may have no frame to copy.
async function screenshot(wc) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const image = await wc.capturePage();
      if (!image.isEmpty()) return image;
    } catch {}
    wc.invalidate?.();
    await new Promise((r) => setTimeout(r, 300));
  }
  throw Error("Could not take a screenshot. Show the page and try again.");
}

function createStore(db, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const rows = (kind) =>
    db
      .prepare("SELECT value FROM item WHERE kind=? ORDER BY rowid")
      .all(kind)
      .map((r) => JSON.parse(r.value));
  const read = (kind, id) => {
    const row = db.prepare("SELECT value FROM item WHERE kind=? AND name=?").get(kind, String(id));
    return row && JSON.parse(row.value);
  };
  const write = (kind, id, value) =>
    db.prepare("INSERT OR REPLACE INTO item VALUES(?,?,?)").run(kind, id, JSON.stringify(value));
  const drop = (kind, id) => db.prepare("DELETE FROM item WHERE kind=? AND name=?").run(kind, String(id));
  const need = (kind, id) => {
    const found = read(kind, id);
    if (!found) throw Error(kind === "Cases" ? "Case not found" : "Capture not found");
    return found;
  };

  function validate(raw) {
    const name = text(raw.name, 80);
    if (!name) throw Error("Name the case");
    const known = new Set(rows("Captures").map((c) => c.id));
    const ids = new Set();
    const entities = (raw.entities || []).map((e) => {
      const id = text(e.id, 40) || crypto.randomUUID();
      if (!text(e.label)) throw Error("Every entity needs a label");
      if (!types.includes(e.type)) throw Error("Choose an entity type");
      if (ids.has(id)) throw Error("Duplicate entity");
      ids.add(id);
      return { id, type: e.type, label: text(e.label), note: text(e.note, 2000), date: date(e.date), ...point(e.lat, e.lon) };
    });
    const links = (raw.links || []).map((l) => {
      if (!ids.has(l.from) || !ids.has(l.to) || l.from === l.to) throw Error("A link joins two different entities");
      if (!text(l.label)) throw Error("Describe the link");
      const grade = Number(l.credibility);
      if (!reliability.includes(l.reliability) || !Number.isInteger(grade) || grade < 1 || grade > 6)
        throw Error("Grade the source A to F and the information 1 to 6");
      const captures = [...new Set(l.captures || [])];
      if (!captures.length || !captures.every((id) => known.has(id)))
        throw Error("A link must cite at least one capture");
      return { id: text(l.id, 40) || crypto.randomUUID(), from: l.from, to: l.to, label: text(l.label), reliability: l.reliability, credibility: grade, captures };
    });
    return { id: text(raw.id, 40) || crypto.randomUUID(), name, notes: text(raw.notes, 20000), entities, links };
  }

  return {
    all: () => ({ cases: rows("Cases"), captures: rows("Captures").reverse() }),
    saveCase(raw) {
      if (raw.id) need("Cases", raw.id);
      const value = validate(raw);
      write("Cases", value.id, value);
      return value;
    },
    deleteCase(id) {
      for (const c of rows("Captures"))
        if (c.caseId === id) write("Captures", c.id, { ...c, caseId: "" });
      drop("Cases", id);
    },
    // wc is an Electron WebContents. Files are hashed as written.
    async capture(wc, { caseId = "", priv = false } = {}) {
      const id = crypto.randomUUID(),
        folder = path.join(dir, id),
        url = wc.getURL(),
        title = wc.getTitle(),
        at = new Date().toISOString();
      if (!/^https?:\/\//i.test(url)) throw Error("Open a web page to capture it");
      if (caseId && !read("Cases", caseId)) caseId = "";
      fs.mkdirSync(folder);
      try {
        const image = await screenshot(wc);
        fs.writeFileSync(path.join(folder, "screenshot.png"), image.toPNG());
        await wc.savePage(path.join(folder, "page.mhtml"), "MHTML");
        if (wc.getURL() !== url) throw Error("The page changed during capture. Try again.");
        const record = {
          id, url, title, at, caseId, priv,
          files: Object.fromEntries(files.map((f) => [f, sha(fs.readFileSync(path.join(folder, f)))])),
        };
        write("Captures", id, record);
        return record;
      } catch (e) {
        fs.rmSync(folder, { recursive: true, force: true });
        throw e;
      }
    },
    verify(id) {
      const c = need("Captures", id);
      return Object.fromEntries(
        files.map((f) => {
          const file = path.join(dir, c.id, f);
          if (!fs.existsSync(file)) return [f, "missing"];
          return [f, sha(fs.readFileSync(file)) === c.files[f] ? "unchanged" : "changed"];
        }),
      );
    },
    assign(id, caseId) {
      const c = need("Captures", id);
      if (caseId) need("Cases", caseId);
      if (rows("Cases").some((k) => k.id !== caseId && k.links.some((l) => l.captures.includes(c.id))))
        throw Error("Links in another case cite this capture");
      write("Captures", c.id, { ...c, caseId: caseId || "" });
    },
    removeCapture(id) {
      const c = need("Captures", id);
      const user = rows("Cases").find((k) => k.links.some((l) => l.captures.includes(c.id)));
      if (user) throw Error("Links in " + user.name + " cite this capture. Remove them first.");
      fs.rmSync(path.join(dir, c.id), { recursive: true, force: true });
      drop("Captures", c.id);
    },
    image(id) {
      const c = need("Captures", id);
      return "data:image/png;base64," + fs.readFileSync(path.join(dir, c.id, "screenshot.png")).toString("base64");
    },
    file: (id) => path.join(dir, need("Captures", id).id, "page.mhtml"),
  };
}
module.exports = { createStore, types, reliability };
