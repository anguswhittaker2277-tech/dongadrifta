// Background satellite photo for the Claude-artifact preview, which can't load map tiles from
// outside. Takes the clearest recent Sentinel-2 true-colour pass (10 m, free, the same source as
// the NDVI) over each aggregation, re-samples it onto a lat/lon grid and writes a PNG per
// aggregation plus satellite.json with the bounds. build-preview.mjs inlines them.
// The live site doesn't use this: it shows Esri's sharper imagery.
//   node scripts/preview-satellite.mjs <outdir>
import fs from "node:fs";
import path from "node:path";
import { fromUrl } from "geotiff";
import proj4 from "proj4";
import { PNG } from "pngjs";

const out = path.resolve(process.argv[2] || "preview-satellite");
fs.mkdirSync(out, { recursive: true });
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const FIELDS = JSON.parse(fs.readFileSync(path.join(root, "data/fields.json"), "utf8")).fields;
const BUCKET = "https://e84-earth-search-sentinel-data.s3.us-west-2.amazonaws.com";
const UTM55S = "+proj=utm +zone=55 +south +datum=WGS84 +units=m +no_defs";
// grid tile(s) for each aggregation: the farm's own tile first, then neighbours for the wide view
const AGGS = { Wingfield: ["55/J/EF", "55/H/EE", "55/J/FF"], Killowen: ["55/H/EE", "55/J/EF", "55/H/FE", "55/J/FF"] };
const MARGIN = 0.03; // degrees of surrounding country (~3 km), enough to fill a phone screen
const STEP = 0.00009; // output pixel, ~10 m (the imagery's own resolution)
const WIDE = 0.22; // the surrounding district, ~25 km further out, coarser
const WIDE_STEP = 0.0005; // ~50 m a pixel

const sceneCache = new Map();
async function listScenes(tile) {
  if (!sceneCache.has(tile)) sceneCache.set(tile, listScenesUncached(tile));
  return sceneCache.get(tile);
}
async function listScenesUncached(tile) {
  const now = new Date();
  const months = [0, 1, 2].map((k) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 1)));
  const scenes = [];
  for (const d of months) {
    const prefix = `sentinel-2-c1-l2a/${tile}/${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/`;
    const xml = await (await fetch(`${BUCKET}/?list-type=2&delimiter=/&prefix=${prefix}`)).text();
    for (const m of xml.matchAll(/<Prefix>([^<]+)<\/Prefix>/g)) if (m[1] !== prefix) scenes.push(m[1]);
  }
  return scenes.sort().reverse(); // newest first
}

function bbox(fields) {
  const b = [180, 90, -180, -90];
  const walk = (c) => { if (typeof c[0] === "number") { b[0] = Math.min(b[0], c[0]); b[1] = Math.min(b[1], c[1]); b[2] = Math.max(b[2], c[0]); b[3] = Math.max(b[3], c[1]); } else c.forEach(walk); };
  for (const f of fields) walk(f.geometry.coordinates);
  return [b[0] - MARGIN, b[1] - MARGIN, b[2] + MARGIN, b[3] + MARGIN];
}

const meta = [];
const toUtm = proj4("EPSG:4326", UTM55S);

// Reads `box` from one pass at roughly `step` degrees a pixel (big areas come from the image's
// built-in overviews) and returns a lookup lon/lat -> [R,G,B] or null where the pass has no data.
async function sampler(item, box, step) {
  const img = await (await fromUrl(item.assets.visual.href)).getImage();
  const [ox, oy] = img.getOrigin(); const [rx, ry] = img.getResolution();
  const corners = [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]].map((c) => toUtm.forward(c));
  const fx = (x) => (x - ox) / rx, fy = (y) => (y - oy) / ry;
  const win = [Math.floor(Math.min(...corners.map((c) => fx(c[0])))) - 2, Math.floor(Math.min(...corners.map((c) => fy(c[1])))) - 2,
    Math.ceil(Math.max(...corners.map((c) => fx(c[0])))) + 3, Math.ceil(Math.max(...corners.map((c) => fy(c[1])))) + 3];
  const scale = Math.max(1, Math.floor((step * 95000) / 10)); // source pixels per output pixel, roughly
  const ww = Math.ceil((win[2] - win[0]) / scale), wh = Math.ceil((win[3] - win[1]) / scale);
  const [r, g, b] = await img.readRasters({ window: win, width: ww, height: wh, fillValue: 0, resampleMethod: "bilinear" });
  return (lon, lat) => {
    const [x, y] = toUtm.forward([lon, lat]);
    const cx = Math.floor((fx(x) - win[0]) / scale), cy = Math.floor((fy(y) - win[1]) / scale);
    if (cx < 0 || cy < 0 || cx >= ww || cy >= wh) return null;
    const k = cy * ww + cx;
    return r[k] || g[k] || b[k] ? [r[k], g[k], b[k]] : null;
  };
}

// One photo of `box` from the newest pass with little cloud and no gaps there. A pass at the edge of
// the satellite's strip can leave a farm blank, and a box can run over the edge of a 110 km grid
// tile: then the same day's pass on the next tile (tiles[1]...) fills the gap.
async function photo(agg, tiles, box, step, name) {
  const W = Math.round((box[2] - box[0]) / step), H = Math.round((box[3] - box[1]) / (step * 0.85)); // ~square pixels at 31.5°S
  const grid = (fn) => { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) fn(i, j, box[0] + (i + 0.5) * (box[2] - box[0]) / W, box[3] - (j + 0.5) * (box[3] - box[1]) / H); };
  for (const prefix of await listScenes(tiles[0])) {
    const id = prefix.split("/").slice(-2)[0];
    const day = id.match(/_(\d{8})T/)[1];
    const item = await (await fetch(`${BUCKET}/${prefix}${id}.json`)).json();
    if ((item.properties["eo:cloud_cover"] ?? 100) > 40) continue;
    const looks = [await sampler(item, box, step)];
    const dates = [item.properties.datetime.slice(0, 10)];
    // gaps: the same area from neighbouring tiles and the next strip over, within 6 days, closest first
    const t0 = Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6, 8));
    const fill = [];
    for (const t of tiles) for (const p of await listScenes(t)) {
      const d = p.match(/_(\d{8})T/)[1];
      const dt = Math.abs(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8)) - t0) / 864e5;
      if (p !== prefix && dt <= 6) fill.push({ p, dt });
    }
    fill.sort((a, b) => a.dt - b.dt);
    for (const { p } of fill.slice(0, 6)) {
      const oid = p.split("/").slice(-2)[0];
      const it = await (await fetch(`${BUCKET}/${p}${oid}.json`)).json();
      if ((it.properties["eo:cloud_cover"] ?? 100) > 40) continue;
      looks.push(await sampler(it, box, step));
      dates.push(it.properties.datetime.slice(0, 10));
    }
    const px = new Uint8ClampedArray(W * H * 3);
    let blank = 0, bright = 0;
    const used = looks.map(() => 0);
    grid((i, j, lon, lat) => {
      let v = null;
      for (const [n, f] of looks.entries()) if ((v = f(lon, lat))) { used[n]++; break; }
      const o = (j * W + i) * 3;
      if (!v) { blank++; return; }
      if (v[0] > 220 && v[1] > 220 && v[2] > 220) bright++;
      px[o] = v[0]; px[o + 1] = v[1]; px[o + 2] = v[2];
    });
    if (blank / (W * H) > 0.01 || bright / (W * H) > 0.03) {
      console.log(`${name}: skip ${id} (no data ${(100 * blank / (W * H)).toFixed(0)}%, cloud-white ${(100 * bright / (W * H)).toFixed(0)}%)`);
      continue;
    }
    const png = new PNG({ width: W, height: H });
    for (let k = 0; k < W * H; k++) {
      let R = px[k * 3], G = px[k * 3 + 1], B = px[k * 3 + 2];
      // gentle tone: a little darker and less saturated so field colours read on top
      const grey = (R + G + B) / 3;
      R = grey + (R - grey) * 0.8; G = grey + (G - grey) * 0.8; B = grey + (B - grey) * 0.8;
      png.data[k * 4] = R * 0.9; png.data[k * 4 + 1] = G * 0.9; png.data[k * 4 + 2] = B * 0.9; png.data[k * 4 + 3] = 255;
    }
    const file = `${name}.png`;
    fs.writeFileSync(path.join(out, file), PNG.sync.write(png));
    const date = dates[used.indexOf(Math.max(...used))]; // the pass that makes up most of the photo
    console.log(`${name}: ${id}${looks.length > 1 ? ` + ${looks.length - 1} nearby passes for gaps` : ""} (${date}) -> ${W}x${H}`);
    return { agg, file, date, bounds: [[box[1], box[0]], [box[3], box[2]]] };
  }
  throw new Error(`no clear pass for ${name}`);
}

for (const [agg, tile] of Object.entries(AGGS)) {
  const box = bbox(FIELDS.filter((f) => f.aggregation === agg && !f.placeholder && f.geometry));
  // wide and coarse first (drawn underneath), then the farm itself at full 10 m detail
  const wide = [box[0] - WIDE, box[1] - WIDE, box[2] + WIDE, box[3] + WIDE];
  meta.push({ ...(await photo(agg, tile, wide, WIDE_STEP, `satellite-${agg.toLowerCase()}-wide`)), wide: true });
  meta.push(await photo(agg, tile, box, STEP, `satellite-${agg.toLowerCase()}`));
}
// JPEG is a fraction of the PNG's size: let the browser that's already installed encode it
{
  const { createRequire } = await import("node:module");
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const m of meta) {
    const b64 = fs.readFileSync(path.join(out, m.file)).toString("base64");
    const jpg = await page.evaluate(async (src) => {
      const im = new Image(); im.src = src; await im.decode();
      const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
      c.getContext("2d").drawImage(im, 0, 0);
      return c.toDataURL("image/jpeg", 0.72).split(",")[1];
    }, `data:image/png;base64,${b64}`);
    fs.rmSync(path.join(out, m.file));
    m.file = m.file.replace(/\.png$/, ".jpg");
    fs.writeFileSync(path.join(out, m.file), Buffer.from(jpg, "base64"));
  }
  await browser.close();
}
fs.writeFileSync(path.join(out, "satellite.json"), JSON.stringify(meta, null, 1));
