// NDVI from free Sentinel-2 satellite imagery (10 m, a new pass every ~5 days).
// Source: Sentinel-2 L2A Collection 1 on the AWS Registry of Open Data (Element 84),
// free, no account needed. We read only the small windows over our farms from the
// cloud-optimised GeoTIFFs, mask cloud with the satellite's own scene classification,
// clip to field boundaries and store a small image plus per-field averages.
import { fromUrl } from "geotiff";
import proj4 from "proj4";
import { deflateSync } from "node:zlib";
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
const OUT_M = 5;          // output pixel size, metres (bilinear from 10 m)
const NDVI_MIN = -0.2, NDVI_MAX = 1.0;
// SCL classes: 3 cloud shadow, 8/9 cloud, 10 thin cirrus. 0 no data, 1 saturated.
const CLOUDY = new Set([3, 8, 9, 10]);
const NODATA = new Set([0, 1]);

export const encode = (v) => 2 + Math.round(((Math.max(NDVI_MIN, Math.min(NDVI_MAX, v)) - NDVI_MIN) / (NDVI_MAX - NDVI_MIN)) * 253);
export const decode = (b) => NDVI_MIN + ((b - 2) / 253) * (NDVI_MAX - NDVI_MIN);

// v2 storage keys: field boundaries changed (Killowen F15 + Triangle combined), so stats are redone once
// ---------- geometry ----------
function ringsOf(geom) {
  if (!geom) return [];
  if (geom.type === "Polygon") return geom.coordinates;
  if (geom.type === "MultiPolygon") return geom.coordinates.flat();
  return [];
}
function aggFields(agg) { return FIELDS.filter((f) => f.aggregation === agg && !f.placeholder && f.geometry); }
function aggBounds(agg) {
  let w = 180, s = 90, e = -180, n = -90;
  for (const f of aggFields(agg)) for (const ring of ringsOf(f.geometry)) for (const [x, y] of ring) {
    w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y);
  }
  const padLat = 60 / 110540, padLon = 60 / (111320 * Math.cos((s * Math.PI) / 180));
  return { w: w - padLon, s: s - padLat, e: e + padLon, n: n + padLat };
}

// Rasterise field polygons onto the output grid (even-odd scanline fill, holes respected).
function rasteriseFields(fields, b, W, H) {
  const mask = new Uint16Array(W * H); // 0 = outside, i+1 = fields[i]
  const dLon = (b.e - b.w) / W, dLat = (b.n - b.s) / H;
  fields.forEach((f, fi) => {
    const rings = ringsOf(f.geometry);
    for (let row = 0; row < H; row++) {
      const lat = b.n - (row + 0.5) * dLat;
      const xs = [];
      for (const ring of rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [x1, y1] = ring[i], [x2, y2] = ring[j];
          if ((y1 > lat) !== (y2 > lat)) xs.push(x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1));
        }
      }
      xs.sort((a, c) => a - c);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const c0 = Math.max(0, Math.ceil((xs[k] - b.w) / dLon - 0.5));
        const c1 = Math.min(W - 1, Math.floor((xs[k + 1] - b.w) / dLon - 0.5));
        for (let c = c0; c <= c1; c++) mask[row * W + c] = fi + 1;
      }
    }
  });
  return mask;
}

// Minimal 8-bit greyscale PNG encoder (no dependency needed)
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function grayPng(pixels, W, H) {
  const raw = Buffer.alloc((W + 1) * H);
  for (let y = 0; y < H; y++) { raw[y * (W + 1)] = 0; Buffer.from(pixels.buffer, pixels.byteOffset + y * W, W).copy(raw, y * (W + 1) + 1); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 0; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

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

async function monthScenes(tile, y, m) {
  const ym = `${y}-${String(m).padStart(2, "0")}`;
  const key = `ndvi/catalogue/${tile.replace(/\//g, "")}/${ym}.json`;
  const s = await store();
  const cached = await s.getJSON(key);
  const monthEnd = Date.UTC(y, m, 1);
  // past months never change once a few days have passed; the current month is re-checked every 3 hours
  if (cached && (cached.data.final || Date.now() - cached.data.fetchedAt < 3 * 3600e3)) return cached.data.scenes;
  const prefixes = await s3List(`${COLLECTION}/${tile}/${y}/${m}/`);
  const old = new Map((cached?.data.scenes || []).map((sc) => [sc.id, sc]));
  const scenes = await Promise.all(prefixes.map(async (p) => {
    const id = p.split("/").filter(Boolean).pop();
    if (old.has(id)) return old.get(id);
    try {
      const item = await (await fetch(`${BUCKET}/${p}${id}.json`)).json();
      return { id, prefix: p, datetime: item.properties.datetime, date: localDate(item.properties.datetime), tileCloud: Math.round(item.properties["eo:cloud_cover"] ?? 100) };
    } catch { return null; }
  }));
  const list = scenes.filter(Boolean).sort((a, b) => a.datetime.localeCompare(b.datetime));
  await s.setJSON(key, { fetchedAt: Date.now(), final: Date.now() > monthEnd + 7 * 86400e3, scenes: list });
  return list;
}

export async function listScenes(agg, from, to) {
  const A = AGGS[agg];
  if (!A) throw new Error("Unknown aggregation");
  const start = new Date(from + "T00:00:00Z"), end = new Date(Math.min(Date.parse(to + "T00:00:00Z"), Date.now()));
  const months = [];
  for (let d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1)); d <= end; d.setUTCMonth(d.getUTCMonth() + 1)) months.push([d.getUTCFullYear(), d.getUTCMonth() + 1]);
  if (months.length > 18) throw new Error("Pick a shorter date range");
  const all = (await Promise.all(months.map(([y, m]) => monthScenes(A.tile, y, m)))).flat();
  // one scene per date (reprocessed duplicates keep the newest)
  const done = (await getProcessed(agg)).scenes;
  const byDate = new Map();
  for (const sc of all) {
    if (sc.date < from || sc.date > to || done[sc.id]?.noCoverage) continue;
    const prev = byDate.get(sc.date);
    if (!prev || (!done[prev.id] && done[sc.id])) byDate.set(sc.date, sc);
  }
  return [...byDate.values()].map((sc) => ({ id: sc.id, date: sc.date, tileCloud: sc.tileCloud, ...(done[sc.id] ? { farmCloud: done[sc.id].farmCloud, processed: true } : {}) }));
}

async function findScene(agg, id) {
  const m = id.match(/_(\d{4})(\d{2})\d{2}T/);
  if (!m) throw new Error("Bad scene id");
  const sc = (await monthScenes(AGGS[agg].tile, Number(m[1]), Number(m[2]))).find((s) => s.id === id);
  if (!sc) throw new Error("Scene not found");
  return sc;
}

export async function getProcessed(agg) {
  const s = await store();
  return (await s.getJSON(`ndvi/processed2/${agg}.json`))?.data || { scenes: {} };
}

// ---------- processing ----------
export async function processScene(agg, id) {
  const done = (await getProcessed(agg)).scenes[id];
  if (done) return done;
  const A = AGGS[agg];
  const sc = await findScene(agg, id);
  const b = aggBounds(agg);
  const fields = aggFields(agg);
  const toUtm = proj4("EPSG:4326", A.epsg);

  // output grid, aligned to lat/lon
  const midLat = (b.s + b.n) / 2;
  const W = Math.ceil(((b.e - b.w) * 111320 * Math.cos((midLat * Math.PI) / 180)) / OUT_M);
  const H = Math.ceil(((b.n - b.s) * 110540) / OUT_M);
  const dLon = (b.e - b.w) / W, dLat = (b.n - b.s) / H;

  // affine lon/lat -> UTM fitted on three corners (accurate to well under a metre over a few km)
  const p00 = toUtm.forward([b.w, b.n]), p10 = toUtm.forward([b.e, b.n]), p01 = toUtm.forward([b.w, b.s]);
  const ax = (p10[0] - p00[0]) / W, ay = (p10[1] - p00[1]) / W; // per output column
  const bx = (p01[0] - p00[0]) / H, by = (p01[1] - p00[1]) / H; // per output row
  const corners = [p00, p10, p01, toUtm.forward([b.e, b.s])];
  const E0 = Math.min(...corners.map((p) => p[0])) - 40, E1 = Math.max(...corners.map((p) => p[0])) + 40;
  const N0 = Math.min(...corners.map((p) => p[1])) - 40, N1 = Math.max(...corners.map((p) => p[1])) + 40;

  const open = (band) => fromUrl(`${BUCKET}/${sc.prefix}${band}.tif`, { allowFullFile: false });
  const [redT, nirT, sclT] = await Promise.all([open("B04"), open("B08"), open("SCL")]);
  const [redI, nirI, sclI] = await Promise.all([redT.getImage(), nirT.getImage(), sclT.getImage()]);
  const win = (img) => {
    const [ox, oy] = img.getOrigin(), [rx, ry] = img.getResolution();
    const x0 = Math.max(0, Math.floor((E0 - ox) / rx)), x1 = Math.min(img.getWidth(), Math.ceil((E1 - ox) / rx));
    const y0 = Math.max(0, Math.floor((N1 - oy) / ry)), y1 = Math.min(img.getHeight(), Math.ceil((N0 - oy) / ry));
    return { window: [x0, y0, x1, y1], ox: ox + x0 * rx, oy: oy + y0 * ry, rx, ry, w: x1 - x0, h: y1 - y0 };
  };
  const w10 = win(redI), w20 = win(sclI);
  if (w10.w <= 0 || w10.h <= 0) throw new Error("Farm is outside this satellite tile");
  const [[red], [nir], [scl]] = await Promise.all([
    redI.readRasters({ window: w10.window }), nirI.readRasters({ window: w10.window }), sclI.readRasters({ window: w20.window }),
  ]);

  // NDVI at 10 m; NaN = cloud, -Infinity = no data. Collection 1 has a -1000 offset baked in.
  const nd = new Float32Array(w10.w * w10.h);
  for (let r = 0; r < w10.h; r++) for (let c = 0; c < w10.w; c++) {
    const i = r * w10.w + c;
    const E = w10.ox + (c + 0.5) * w10.rx, N = w10.oy + (r + 0.5) * w10.ry;
    const sc20 = scl[Math.min(w20.h - 1, Math.max(0, Math.floor((N - w20.oy) / w20.ry))) * w20.w + Math.min(w20.w - 1, Math.max(0, Math.floor((E - w20.ox) / w20.rx)))];
    if (NODATA.has(sc20) || red[i] === 0 || nir[i] === 0) { nd[i] = -Infinity; continue; }
    if (CLOUDY.has(sc20)) { nd[i] = NaN; continue; }
    const R = red[i] - 1000, N8 = nir[i] - 1000;
    nd[i] = R + N8 > 0 ? (N8 - R) / (N8 + R) : 0;
  }

  const mask = rasteriseFields(fields, b, W, H);
  const out = new Uint8Array(W * H);
  let covered = 0;
  const sums = new Float64Array(fields.length), counts = new Uint32Array(fields.length), clouds = new Uint32Array(fields.length), totals = new Uint32Array(fields.length);
  for (let row = 0; row < H; row++) {
    for (let col = 0; col < W; col++) {
      const k = row * W + col;
      const fi = mask[k];
      if (!fi) continue;
      totals[fi - 1]++;
      const E = p00[0] + (col + 0.5) * ax + (row + 0.5) * bx;
      const N = p00[1] + (col + 0.5) * ay + (row + 0.5) * by;
      // bilinear over valid neighbours
      const fx = (E - w10.ox) / w10.rx - 0.5, fy = (N - w10.oy) / w10.ry - 0.5;
      const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      let acc = 0, wsum = 0, cloud = false, any = false;
      for (const [dx, dy, wt] of [[0, 0, (1 - tx) * (1 - ty)], [1, 0, tx * (1 - ty)], [0, 1, (1 - tx) * ty], [1, 1, tx * ty]]) {
        const x = x0 + dx, y = y0 + dy;
        if (x < 0 || y < 0 || x >= w10.w || y >= w10.h) continue;
        const v = nd[y * w10.w + x];
        if (v === -Infinity) continue;
        any = true;
        if (Number.isNaN(v)) { if (wt >= 0.25) cloud = true; continue; }
        acc += v * wt; wsum += wt;
      }
      if (!any) continue;
      covered++;
      if (cloud || wsum === 0) { out[k] = 1; clouds[fi - 1]++; continue; }
      const v = acc / wsum;
      out[k] = encode(v);
      sums[fi - 1] += v; counts[fi - 1]++;
    }
  }

  const buf = grayPng(out, W, H);

  const fieldStats = {};
  let tot = 0, cl = 0;
  fields.forEach((f, i) => {
    if (!totals[i]) return;
    tot += totals[i]; cl += clouds[i];
    fieldStats[f.id] = { mean: counts[i] ? Math.round((sums[i] / counts[i]) * 1000) / 1000 : null, cloud: Math.round((clouds[i] / totals[i]) * 100) };
  });
  const s = await store();
  if (covered < tot * 0.5) {
    // the satellite's swath edge missed the farm on this pass
    const rec = { id, date: sc.date, noCoverage: true, processedAt: new Date().toISOString() };
    await updateJSON(`ndvi/processed2/${agg}.json`, { scenes: {} }, (d) => { d.scenes[id] = rec; });
    return rec;
  }
  const rec = { id, date: sc.date, tileCloud: sc.tileCloud, farmCloud: Math.round((cl / tot) * 100), coverage: Math.round((covered / tot) * 100), bounds: [[b.s, b.w], [b.n, b.e]], size: [W, H], fields: fieldStats, processedAt: new Date().toISOString() };

  await s.setBinary(`ndvi/img2/${agg}/${id}.png`, buf, { contentType: "image/png" });
  await updateJSON(`ndvi/processed2/${agg}.json`, { scenes: {} }, (d) => { d.scenes[id] = rec; });
  return rec;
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

// Background job: process recent scenes that look clear enough
export async function processRecent({ days = 20, maxPerAgg = 2, maxTileCloud = 70 } = {}) {
  const to = new Date().toISOString().slice(0, 10);
  const from = new Date(Date.now() - days * 86400e3).toISOString().slice(0, 10);
  const log = [];
  for (const agg of NDVI_AGGS) {
    const scenes = (await listScenes(agg, from, to)).filter((s) => !s.processed && s.tileCloud <= maxTileCloud).reverse().slice(0, maxPerAgg);
    for (const s of scenes) {
      try { const r = await processScene(agg, s.id); log.push(`${agg} ${s.date}: ${r.noCoverage ? "not over the farm" : r.farmCloud + "% cloud"}`); }
      catch (e) { log.push(`${agg} ${s.date}: ${e.message}`); }
    }
  }
  return log;
}
