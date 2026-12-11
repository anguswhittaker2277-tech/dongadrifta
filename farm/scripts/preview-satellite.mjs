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
const AGGS = { Wingfield: "55/J/EF", Killowen: "55/H/EE" };
const MARGIN = 0.03; // degrees of surrounding country (~3 km), enough to fill a phone screen
const STEP = 0.00009; // output pixel, ~10 m (the imagery's own resolution)

async function listScenes(tile) {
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
for (const [agg, tile] of Object.entries(AGGS)) {
  const box = bbox(FIELDS.filter((f) => f.aggregation === agg && !f.placeholder && f.geometry));
  // newest pass that is clear and has data over this farm (a pass at the edge of the satellite's
  // strip can leave the farm blank, and cloud % for the whole 110 km tile is coarse)
  const toUtm = proj4("EPSG:4326", UTM55S);
  let pick = null, img, win, r, g, b, px, py;
  for (const prefix of await listScenes(tile)) {
    const id = prefix.split("/").slice(-2)[0];
    const item = await (await fetch(`${BUCKET}/${prefix}${id}.json`)).json();
    if ((item.properties["eo:cloud_cover"] ?? 100) > 30) continue;
    img = await (await fromUrl(item.assets.visual.href)).getImage();
    const [ox, oy] = img.getOrigin(); const [rx, ry] = img.getResolution();
    px = (x) => Math.floor((x - ox) / rx); py = (y) => Math.floor((y - oy) / ry);
    const corners = [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]].map((c) => toUtm.forward(c));
    win = [Math.min(...corners.map((c) => px(c[0]))) - 2, Math.min(...corners.map((c) => py(c[1]))) - 2,
      Math.max(...corners.map((c) => px(c[0]))) + 3, Math.max(...corners.map((c) => py(c[1]))) + 3];
    [r, g, b] = await img.readRasters({ window: win });
    let blank = 0, bright = 0;
    for (let k = 0; k < r.length; k++) { if (!r[k] && !g[k] && !b[k]) blank++; else if (r[k] > 220 && g[k] > 220 && b[k] > 220) bright++; }
    if (blank / r.length > 0.01 || bright / r.length > 0.03) { console.log(`${agg}: skip ${id} (blank ${(100 * blank / r.length).toFixed(0)}%, cloud-white ${(100 * bright / r.length).toFixed(0)}%)`); continue; }
    pick = { id, item };
    break;
  }
  if (!pick) throw new Error(`no clear pass for ${agg}`);
  const ww = win[2] - win[0];
  const W = Math.round((box[2] - box[0]) / STEP), H = Math.round((box[3] - box[1]) / (STEP * 0.85)); // ~square pixels at 31.5°S
  const png = new PNG({ width: W, height: H });
  // gentle tone: a little darker and less saturated so field colours read on top
  for (let j = 0; j < H; j++) {
    const lat = box[3] - (j + 0.5) * (box[3] - box[1]) / H;
    for (let i = 0; i < W; i++) {
      const lon = box[0] + (i + 0.5) * (box[2] - box[0]) / W;
      const [x, y] = toUtm.forward([lon, lat]);
      const k = (py(y) - win[1]) * ww + (px(x) - win[0]);
      let R = r[k], G = g[k], B = b[k];
      const grey = (R + G + B) / 3;
      R = grey + (R - grey) * 0.8; G = grey + (G - grey) * 0.8; B = grey + (B - grey) * 0.8;
      const o = (j * W + i) * 4;
      png.data[o] = R * 0.9; png.data[o + 1] = G * 0.9; png.data[o + 2] = B * 0.9; png.data[o + 3] = 255;
    }
  }
  const file = `satellite-${agg.toLowerCase()}.png`;
  fs.writeFileSync(path.join(out, file), PNG.sync.write(png));
  const date = pick.item.properties.datetime.slice(0, 10);
  meta.push({ agg, file, date, bounds: [[box[1], box[0]], [box[3], box[2]]] });
  console.log(`${agg}: ${pick.id} (${date}, cloud ${pick.item.properties["eo:cloud_cover"]}%) -> ${file} ${W}x${H}`);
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
