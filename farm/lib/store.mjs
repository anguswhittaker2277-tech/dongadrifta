// Storage: one key/value table in Cloudflare D1 (free plan, no card needed).
// JSON documents carry a version number so two people saving at once can't overwrite each other.
// Files bigger than one D1 row are split into parts.

let _env = {};
export function setEnv(env) { _env = env || {}; }
export function env(name, fallback) { return _env[name] ?? fallback; }

const PART = 1_000_000; // bytes per row for binary data (D1 rows are capped at about 2 MB)
const enc = new TextEncoder(), dec = new TextDecoder();
const u8 = (v) => (v instanceof Uint8Array ? v : v instanceof ArrayBuffer ? new Uint8Array(v) : new Uint8Array(v || []));

class D1Store {
  constructor(db) { this.db = db; this.ready = null; }
  init() {
    // one-off table creation; cheap no-op after the first time
    this.ready ||= this.db.prepare(
      "CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value BLOB, meta TEXT, version INTEGER NOT NULL DEFAULT 1, updated INTEGER)"
    ).run().catch((e) => { this.ready = null; throw e; });
    return this.ready;
  }
  async getJSON(key) {
    await this.init();
    const r = await this.db.prepare("SELECT value, version FROM kv WHERE key = ?").bind(key).first();
    return r ? { data: JSON.parse(dec.decode(u8(r.value))), etag: r.version } : null;
  }
  async setJSON(key, value, opts = {}) {
    await this.init();
    const v = enc.encode(JSON.stringify(value)), now = Date.now();
    if (v.byteLength > PART * 1.9) throw new Error("Too much data in one place to save");
    let res;
    if (opts.onlyIfNew) {
      res = await this.db.prepare("INSERT OR IGNORE INTO kv (key, value, version, updated) VALUES (?, ?, 1, ?)").bind(key, v, now).run();
    } else if (opts.onlyIfMatch !== undefined) {
      res = await this.db.prepare("UPDATE kv SET value = ?, version = version + 1, updated = ? WHERE key = ? AND version = ?").bind(v, now, key, opts.onlyIfMatch).run();
    } else {
      res = await this.db.prepare(
        "INSERT INTO kv (key, value, version, updated) VALUES (?, ?, 1, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, version = kv.version + 1, updated = excluded.updated"
      ).bind(key, v, now).run();
    }
    return { modified: (res.meta?.changes ?? 1) > 0 };
  }
  async getBinary(key) {
    await this.init();
    const r = await this.db.prepare("SELECT value, meta FROM kv WHERE key = ?").bind(key).first();
    if (!r) return null;
    const meta = r.meta ? JSON.parse(r.meta) : {};
    const parts = meta._parts || 1;
    let data = u8(r.value);
    if (parts > 1) {
      const rest = await this.db.prepare("SELECT key, value FROM kv WHERE key > ? AND key < ? ORDER BY key").bind(key + "#", key + "#~").all();
      const chunks = [data, ...rest.results.map((x) => u8(x.value))];
      data = new Uint8Array(chunks.reduce((n, c) => n + c.byteLength, 0));
      let o = 0;
      for (const c of chunks) { data.set(c, o); o += c.byteLength; }
    }
    const { _parts, ...metadata } = meta;
    return { data, metadata };
  }
  async setBinary(key, buf, metadata = {}) {
    await this.init();
    const data = u8(buf), now = Date.now();
    const parts = Math.max(1, Math.ceil(data.byteLength / PART));
    const stmts = [this.db.prepare("DELETE FROM kv WHERE key > ? AND key < ?").bind(key + "#", key + "#~")];
    for (let i = 0; i < parts; i++) {
      const k = i === 0 ? key : `${key}#${String(i).padStart(3, "0")}`;
      const meta = i === 0 ? JSON.stringify({ ...metadata, _parts: parts }) : null;
      stmts.push(this.db.prepare(
        "INSERT INTO kv (key, value, meta, version, updated) VALUES (?, ?, ?, 1, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, meta = excluded.meta, version = kv.version + 1, updated = excluded.updated"
      ).bind(k, data.subarray(i * PART, (i + 1) * PART), meta, now));
    }
    await this.db.batch(stmts);
  }
  async list(prefix) {
    await this.init();
    const r = await this.db.prepare("SELECT key FROM kv WHERE key >= ? AND key < ? AND instr(key, '#') = 0 ORDER BY key").bind(prefix, prefix + "￿").all();
    return r.results.map((x) => x.key);
  }
  // Backup: every JSON document as one JSON object string, built without parsing (keeps CPU low).
  async dumpJSON(skip = []) {
    await this.init();
    const r = await this.db.prepare("SELECT key, value FROM kv WHERE meta IS NULL AND instr(key, '#') = 0 ORDER BY key").all();
    const parts = [];
    for (const row of r.results) {
      if (skip.some((x) => row.key === x || (x.endsWith("/") && row.key.startsWith(x)))) continue;
      parts.push(JSON.stringify(row.key) + ":" + dec.decode(u8(row.value)));
    }
    return "{" + parts.join(",") + "}";
  }
  async listBinary(prefix) {
    await this.init();
    const r = await this.db.prepare("SELECT key, meta, length(value) AS n FROM kv WHERE key >= ? AND key < ? AND instr(key, '#') = 0 AND meta IS NOT NULL ORDER BY key").bind(prefix, prefix + "\uffff").all();
    return r.results.map((x) => { const { _parts, ...m } = JSON.parse(x.meta); return { key: x.key, ...m }; });
  }
  async delete(key) {
    await this.init();
    await this.db.batch([
      this.db.prepare("DELETE FROM kv WHERE key = ?").bind(key),
      this.db.prepare("DELETE FROM kv WHERE key > ? AND key < ?").bind(key + "#", key + "#~"),
    ]);
  }
}

let _store, _db;
export async function store() {
  if (!_env.DB) throw new Error("Database is not connected (DB binding missing)");
  if (!_store || _db !== _env.DB) { _db = _env.DB; _store = new D1Store(_db); }
  return _store;
}

// Read-modify-write a JSON document, retrying if someone else saved it in between.
export async function updateJSON(key, fallback, fn) {
  const s = await store();
  for (let attempt = 0; attempt < 5; attempt++) {
    const cur = await s.getJSON(key);
    const data = cur ? cur.data : structuredClone(fallback);
    const result = await fn(data);
    const res = await s.setJSON(key, data, cur ? { onlyIfMatch: cur.etag } : { onlyIfNew: true });
    if (res === undefined || res.modified !== false) return result;
  }
  throw new Error("Someone else was saving at the same moment. Please try again.");
}
