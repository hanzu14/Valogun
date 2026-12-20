// Tiny JSON-file database with a drizzle-style query API, so the game
// actions run unchanged on plain Node.js. Data lives in DATA_DIR/db.json
// (default ./data). On Railway/Render attach a persistent volume/disk at
// DATA_DIR or accounts reset on every redeploy — see README.
import fs from "node:fs";
import path from "node:path";
import { ALL_TABLES } from "./schema.mjs";

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

let store = {};
let saveTimer = null;

function load() {
  try {
    store = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  } catch { store = {}; }
  for (const t of ALL_TABLES) if (!Array.isArray(store[t.__table])) store[t.__table] = [];
}
load();

export function saveNow() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DB_FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(store));
    fs.renameSync(tmp, DB_FILE);
  } catch (e) { console.error("db save failed:", e.message); }
}
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; saveNow(); }, 400);
  saveTimer.unref?.();
}
process.on("SIGTERM", () => { saveNow(); process.exit(0); });
process.on("SIGINT", () => { saveNow(); process.exit(0); });

const clone = (r) => ({ ...r });

// A thenable query: runs once, when awaited or passed to db.batch().
function query(run) {
  let p = null;
  const exec = () => (p ??= Promise.resolve().then(run));
  return {
    __exec: exec,
    then: (res, rej) => exec().then(res, rej),
    catch: (rej) => exec().catch(rej),
  };
}

export function createDb() {
  return {
    select() {
      let table = null, cond = null, order = null, lim = null;
      const q = query(() => {
        let rows = store[table.__table].filter((r) => !cond || cond(r));
        if (order) rows = [...rows].sort((a, b) =>
          (a[order.field] < b[order.field] ? -1 : a[order.field] > b[order.field] ? 1 : 0) * order.dir);
        if (lim != null) rows = rows.slice(0, lim);
        return rows.map(clone);
      });
      q.from = (t) => { table = t; return q; };
      q.where = (c) => { cond = c; return q; };
      q.orderBy = (o) => { order = o; return q; };
      q.limit = (n) => { lim = n; return q; };
      return q;
    },
    insert(table) {
      let vals = null;
      const q = query(() => {
        const row = { ...table.__defaults, ...vals };
        if (table.__table === "rooms" && !row.createdAt) row.createdAt = Date.now();
        if (table.__autoId) {
          const rows = store[table.__table];
          row.id = rows.reduce((m, r) => Math.max(m, r.id || 0), 0) + 1;
        }
        for (const f of table.__unique) {
          if (store[table.__table].some((r) => r[f] === row[f]))
            throw new Error(`${f} already exists`);
        }
        store[table.__table].push(row);
        scheduleSave();
        return [clone(row)];
      });
      q.values = (v) => { vals = v; return q; };
      return q;
    },
    update(table) {
      let patch = null, cond = null;
      const q = query(() => {
        for (const row of store[table.__table]) {
          if (!cond || cond(row)) Object.assign(row, patch);
        }
        scheduleSave();
        return [];
      });
      q.set = (p) => { patch = p; return q; };
      q.where = (c) => { cond = c; return q; };
      return q;
    },
    delete(table) {
      let cond = null;
      const q = query(() => {
        store[table.__table] = store[table.__table].filter((r) => cond && !cond(r));
        scheduleSave();
        return [];
      });
      q.where = (c) => { cond = c; return q; };
      return q;
    },
    async batch(queries) {
      const out = [];
      for (const q of queries) out.push(await q.__exec());
      return out;
    },
  };
}
