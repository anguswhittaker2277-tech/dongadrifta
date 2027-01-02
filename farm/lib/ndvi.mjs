// NDVI from free Sentinel-2 satellite imagery (10 m, a new pass every ~5 days).
// Source: Sentinel-2 L2A Collection 1 on the AWS Registry of Open Data (Element 84), free, no account.
// The server keeps the list of passes and stores results. The image processing itself runs on the
// phone (public/ndvi-process.js) because Cloudflare's free plan allows only ~10 ms of CPU per request.
// Each pass is processed once by whoever opens it first, then everyone gets the stored copy.
import { FIELDS } from "./records.mjs";
import { store, updateJSON } from "./store.mjs";

const BUCKET = "https://e84-earth-search-sentinel-data.s3.us-west-2.amazonaws.com";
const COLLECTION = "sentinel-2-c1-l2a";
// Sentinel-2 grid tiles covering each aggregation (MGRS)
const AGGS = {
  Wingfield: { tile: "55/J/EF", epsg: "+proj=utm +zone=55 +south +datum=WGS84 +units=m +no_defs" },
  Killowen: { tile: "55/H/EE", epsg: "+proj=utm +zone=55 +south +datum=WGS84 +units=m +no_defs" },
};
export const NDVI_AGGS = Object.keys(AGGS);
// Field boundaries per aggregation, used to check uploaded results
function aggFields(agg) { return FIELDS.filter((f) => f.aggregation === agg && !f.placeholder && f.geometry); }

// ---------- scene discovery ----------
async function s3List(prefix) {
  const out = [];
  let token = "";
  for (;;) {
    const u = `${BUCKET}/?list-type=2&delimiter=/&prefix=${encodeURIComponent(prefix)}${token ? "&continuation-token=" + encodeURIComponent(token) : ""}`;
    const res = await fetch(u);
    if (!res.ok) throw new Error(`Satellite catalogue error ${res.status}`);
    const xml = await res.text();
    for (const m of xml.matchAll(/<Prefix>([^<]+)<\/Prefix>/g)) if (m[1] !== prefix) out.push(m[1]);
    const t = xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/);
    if (!t) break;
    token = t[1];
  }
  return out;
}

// local (AEST) date of the pass; Sentinel-2 passes over here around 10:30 am
function localDate(iso) { return new Date(Date.parse(iso) + 10 * 3600e3).toISOString().slice(0, 10); }

// Free plan: at most 50 outside requests per call, so item details are fetched a batch at a time.
const ITEM_BUDGET = 20;

async function monthScenes(tile, y, m, budget) {
  const ym = `${y}-${String(m).padStart(2, "0")}`;
  const key = `ndvi/catalogue/${tile.replace(/\//g, "")}/${ym}.json`;
  const s = await store();
  const cached = await s.getJSON(key);
  const monthEnd = Date.UTC(y, m, 1);
  const complete = (list) => list.every((sc) => sc.tileCloud !== null);
  // past months never change once a few days have passed; the current month is re-checked every 3 hours
  if (cached && complete(cached.data.scenes) && (cached.data.final || Date.now() - cached.data.fetchedAt < 3 * 3600e3)) return cached.data.scenes;
  const fresh = !cached || !cached.data.final && Date.now() - cached.data.fetchedAt >= 3 * 3600e3;
  let prefixes;
  if (fresh || !cached) {
    if (budget.left <= 0) { budget.skipped = true; return cached?.data.scenes || []; }
    budget.left--;
    prefixes = await s3List(`${COLLECTION}/${tile}/${y}/${m}/`);
  } else prefixes = cached.data.scenes.map((sc) => sc.prefix);
  const old = new Map((cached?.data.scenes || []).map((sc) => [sc.id, sc]));
  const scenes = await Promise.all(prefixes.map(async (p) => {
    const id = p.split("/").filter(Boolean).pop();
    const prev = old.get(id);
    if (prev && prev.tileCloud !== null) return prev;
    const t = id.match(/_(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/);
    const datetime = t ? `${t[1]}-${t[2]}-${t[3]}T${t[4]}:${t[5]}:${t[6]}Z` : null;
    if (!datetime) return null;
    const base = { id, prefix: p, datetime, date: localDate(datetime), tileCloud: null };
    if (budget.left <= 0) return base;
    budget.left--;
    try {
      const item = await (await fetch(`${BUCKET}/${p}${id}.json`)).json();
      return { ...base, tileCloud: Math.round(item.properties["eo:cloud_cover"] ?? 100) };
    } catch { return base; }
  }));
  const list = scenes.filter(Boolean).sort((a, b) => a.datetime.localeCompare(b.datetime));
  await s.setJSON(key, { fetchedAt: fresh ? Date.now() : cached.data.fetchedAt, final: Date.now() > monthEnd + 7 * 86400e3, scenes: list });
  return list;
}

export async function listScenes(agg, from, to) {
  const A = AGGS[agg];
  if (!A) throw new Error("Unknown aggregation");
  const start = new Date(from + "T00:00:00Z"), end = new Date(Math.min(Date.parse(to + "T00:00:00Z"), Date.now()));
  const months = [];
  for (let d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1)); d <= end; d.setUTCMonth(d.getUTCMonth() + 1)) months.push([d.getUTCFullYear(), d.getUTCMonth() + 1]);
  if (months.length > 18) throw new Error("Pick a shorter date range");
  const budget = { left: ITEM_BUDGET };
  const all = [];
  for (const [y, m] of months.reverse()) all.push(...(await monthScenes(A.tile, y, m, budget))); // newest month first
  const more = !!budget.skipped || all.some((sc) => sc.tileCloud === null);
  // one scene per date (reprocessed duplicates keep the newest)
  const done = (await getProcessed(agg)).scenes;
  const byDate = new Map();
  for (const sc of all) {
    if (sc.date < from || sc.date > to || done[sc.id]?.noCoverage) continue;
    const prev = byDate.get(sc.date);
    if (!prev || (!done[prev.id] && done[sc.id])) byDate.set(sc.date, sc);
  }
  const scenes = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
    .map((sc) => ({ id: sc.id, date: sc.date, prefix: sc.prefix, tileCloud: sc.tileCloud ?? 100, ...(done[sc.id] ? { farmCloud: done[sc.id].farmCloud, processed: true } : {}) }));
  return { scenes, more };
}

async function findScene(agg, id) {
  const m = id.match(/_(\d{4})(\d{2})\d{2}T/);
  if (!m) throw new Error("Bad scene id");
  const sc = (await monthScenes(AGGS[agg].tile, Number(m[1]), Number(m[2]), { left: 1 })).find((s) => s.id === id);
  if (!sc) throw new Error("Scene not found");
  return sc;
}

export async function getProcessed(agg) {
  const s = await store();
  return (await s.getJSON(`ndvi/processed2/${agg}.json`))?.data || { scenes: {} };
}

// ---------- results uploaded by the phone that processed the pass ----------
const num = (v, lo, hi) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;

export async function saveResult(agg, id, rec, png) {
  if (!AGGS[agg] || !/^[\w-]+$/.test(id || "")) throw new Error("Bad request");
  const sc = await findScene(agg, id);
  const prev = (await getProcessed(agg)).scenes[id];
  if (prev) return prev; // someone else got there first
  const at = new Date().toISOString();
  if (rec?.noCoverage) {
    const r = { id, date: sc.date, noCoverage: true, processedAt: at };
    await updateJSON(`ndvi/processed2/${agg}.json`, { scenes: {} }, (d) => { d.scenes[id] ||= r; });
    return r;
  }
  const bytes = png ? Buffer.from(String(png), "base64") : null;
  if (!bytes || bytes.byteLength < 60 || bytes.byteLength > 3_000_000 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) throw new Error("Bad image");
  const ids = new Set(aggFields(agg).map((f) => f.id));
  const fields = {};
  for (const [fid, v] of Object.entries(rec?.fields || {})) {
    if (!ids.has(fid) || !num(v?.cloud, 0, 100) || !(v.mean === null || num(v.mean, -1, 1))) continue;
    fields[fid] = { mean: v.mean === null ? null : Math.round(v.mean * 1000) / 1000, cloud: Math.round(v.cloud) };
  }
  const b = rec?.bounds, size = rec?.size;
  if (!Array.isArray(b) || b.flat().length !== 4 || !b.flat().every((x) => num(x, -180, 180)) || !Array.isArray(size) || !size.every((x) => Number.isInteger(x) && x > 0 && x < 5000)) throw new Error("Bad result");
  const r = {
    id, date: sc.date, tileCloud: sc.tileCloud, farmCloud: num(rec.farmCloud, 0, 100) ? Math.round(rec.farmCloud) : 100,
    coverage: num(rec.coverage, 0, 100) ? Math.round(rec.coverage) : 0, bounds: b, size, fields, processedAt: at,
  };
  await (await store()).setBinary(`ndvi/img2/${agg}/${id}.png`, bytes, { contentType: "image/png" });
  await updateJSON(`ndvi/processed2/${agg}.json`, { scenes: {} }, (d) => { d.scenes[id] ||= r; });
  return r;
}

export async function getResult(agg, id) {
  if (!AGGS[agg]) return null;
  return (await getProcessed(agg)).scenes[id] || null;
}

export async function getImage(agg, id) {
  if (!AGGS[agg] || !/^[\w-]+$/.test(id)) return null;
  return (await store()).getBinary(`ndvi/img2/${agg}/${id}.png`);
}

// Per-field NDVI through time (only dates already processed)
export async function fieldHistory(fieldId, from, to) {
  const f = FIELDS.find((x) => x.id === fieldId);
  if (!f || !AGGS[f.aggregation]) return [];
  const { scenes } = await getProcessed(f.aggregation);
  return Object.values(scenes)
    .filter((s) => s.date >= from && s.date <= to && s.fields?.[fieldId])
    .map((s) => ({ id: s.id, date: s.date, ...s.fields[fieldId] }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
