// Storage: Netlify Blobs when running on Netlify, plain files in .data/ when running locally.
import { promises as fs } from "node:fs";
import path from "node:path";

const onNetlify = typeof globalThis.Netlify !== "undefined";

export function env(name, fallback) {
  const v = onNetlify ? globalThis.Netlify.env.get(name) : process.env[name];
  return v ?? fallback;
}

class FileStore {
  constructor(dir) { this.dir = dir; }
  file(key) { return path.join(this.dir, key.replace(/\.\./g, "_")); }
  async getJSON(key) {
    try { return { data: JSON.parse(await fs.readFile(this.file(key), "utf8")), etag: "local" }; }
    catch (e) { if (e.code === "ENOENT") return null; throw e; }
  }
  async setJSON(key, value) {
    await fs.mkdir(path.dirname(this.file(key)), { recursive: true });
    await fs.writeFile(this.file(key), JSON.stringify(value));
    return { modified: true };
  }
  async getBinary(key) {
    try {
      const data = await fs.readFile(this.file(key));
      let metadata = {};
      try { metadata = JSON.parse(await fs.readFile(this.file(key) + ".meta.json", "utf8")); } catch {}
      return { data, metadata };
    } catch (e) { if (e.code === "ENOENT") return null; throw e; }
  }
  async setBinary(key, buf, metadata) {
    await fs.mkdir(path.dirname(this.file(key)), { recursive: true });
    await fs.writeFile(this.file(key), Buffer.from(buf));
    await fs.writeFile(this.file(key) + ".meta.json", JSON.stringify(metadata || {}));
  }
  async list(prefix) {
    const dir = this.file(prefix);
    try { return (await fs.readdir(dir)).filter((n) => !n.endsWith(".meta.json")).map((n) => prefix + n); }
    catch { return []; }
  }
  async delete(key) { await fs.rm(this.file(key), { force: true }); }
}

class BlobStore {
  constructor(store) { this.store = store; }
  async getJSON(key) {
    const r = await this.store.getWithMetadata(key, { type: "json" });
    return r ? { data: r.data, etag: r.etag } : null;
  }
  async setJSON(key, value, opts = {}) {
    const o = {};
    if (opts.onlyIfMatch) o.onlyIfMatch = opts.onlyIfMatch;
    if (opts.onlyIfNew) o.onlyIfNew = true;
    return this.store.setJSON(key, value, o);
  }
  async getBinary(key) {
    const r = await this.store.getWithMetadata(key, { type: "arrayBuffer" });
    return r ? { data: Buffer.from(r.data), metadata: r.metadata || {} } : null;
  }
  async setBinary(key, buf, metadata) { await this.store.set(key, buf, { metadata }); }
  async list(prefix) { return (await this.store.list({ prefix })).blobs.map((b) => b.key); }
  async delete(key) { await this.store.delete(key); }
}

let _store;
export async function store() {
  if (_store) return _store;
  if (onNetlify) {
    const { getStore } = await import("@netlify/blobs");
    _store = new BlobStore(getStore({ name: "farm", consistency: "strong" }));
  } else {
    _store = new FileStore(path.resolve(process.cwd(), ".data"));
  }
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
