// Preview store: same interface as lib/store.mjs, kept in this browser (localStorage for data, memory for files).
const P = "farmpreview:";
const mem = new Map();
const ls = (() => { try { const t = "__t"; localStorage.setItem(t, t); localStorage.removeItem(t); return localStorage; } catch { return null; } })();
function read(key) {
  if (mem.has(key)) return mem.get(key);
  if (!ls) return null;
  try { const v = ls.getItem(P + key); return v ? JSON.parse(v) : null; } catch { return null; }
}
function write(key, rec) {
  mem.set(key, rec);
  if (ls && !rec.bin) { try { ls.setItem(P + key, JSON.stringify(rec)); } catch {} }
}
export function setEnv() {}
export function env(name, fallback) { return fallback; }
export function resetPreview() { mem.clear(); if (ls) for (const k of Object.keys(ls)) if (k.startsWith(P)) ls.removeItem(k); }
const keys = () => { const s = new Set(mem.keys()); if (ls) for (const k of Object.keys(ls)) if (k.startsWith(P)) s.add(k.slice(P.length)); return [...s]; };
const S = {
  async getJSON(key) { const r = read(key); return r && !r.bin ? { data: structuredClone(r.data), etag: r.v } : null; },
  async setJSON(key, value, opts = {}) {
    const cur = read(key);
    if (opts.onlyIfNew && cur) return { modified: false };
    if (opts.onlyIfMatch !== undefined && (!cur || cur.v !== opts.onlyIfMatch)) return { modified: false };
    write(key, { v: (cur?.v || 0) + 1, data: structuredClone(value) });
    return { modified: true };
  },
  async getBinary(key) { const r = read(key); return r && r.bin ? { data: r.data, metadata: { ...r.meta } } : null; },
  async setBinary(key, buf, metadata = {}) { write(key, { bin: true, data: new Uint8Array(buf instanceof ArrayBuffer ? buf : buf.buffer ? buf : []), meta: metadata }); },
  async list(prefix) { return keys().filter((k) => k.startsWith(prefix)).sort(); },
  async delete(key) { mem.delete(key); if (ls) ls.removeItem(P + key); },
  async dumpJSON(skip = []) {
    const o = {};
    for (const k of keys().sort()) { const r = read(k); if (!r || r.bin || skip.some((x) => k === x || (x.endsWith("/") && k.startsWith(x)))) continue; o[k] = r.data; }
    return JSON.stringify(o);
  },
  async listBinary(prefix) { return keys().filter((k) => k.startsWith(prefix)).map((k) => ({ key: k, ...(read(k)?.meta || {}) })).filter((x) => x.name); },
};
export async function store() { return S; }
export async function updateJSON(key, fallback, fn) {
  for (let i = 0; i < 5; i++) {
    const cur = await S.getJSON(key);
    const data = cur ? cur.data : structuredClone(fallback);
    const result = await fn(data);
    const res = await S.setJSON(key, data, cur ? { onlyIfMatch: cur.etag } : { onlyIfNew: true });
    if (res.modified !== false) return result;
  }
  throw new Error("Save clash, try again");
}
