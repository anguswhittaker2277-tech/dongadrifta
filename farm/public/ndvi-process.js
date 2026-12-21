// Turns one Sentinel-2 pass into an NDVI image and per-field averages, on the phone/computer.
// Reads only the small windows over the farm from the free cloud-optimised GeoTIFFs on AWS,
// masks cloud with the satellite's own scene classification and clips to field boundaries.
// The result is sent to the server once and shared with everyone.
import { fromUrl, proj4 } from "./vendor/ndvi-lib.js";

const BUCKET = "https://e84-earth-search-sentinel-data.s3.us-west-2.amazonaws.com";
const UTM55S = "+proj=utm +zone=55 +south +datum=WGS84 +units=m +no_defs";
const OUT_M = 5;          // output pixel size, metres (bilinear from 10 m)
const NDVI_MIN = -0.2, NDVI_MAX = 1.0;
// SCL classes: 3 cloud shadow, 8/9 cloud, 10 thin cirrus. 0 no data, 1 saturated.
const CLOUDY = new Set([3, 8, 9, 10]);
const NODATA = new Set([0, 1]);
const encode = (v) => 2 + Math.round(((Math.max(NDVI_MIN, Math.min(NDVI_MAX, v)) - NDVI_MIN) / (NDVI_MAX - NDVI_MIN)) * 253);

function ringsOf(geom) {
  if (!geom) return [];
  if (geom.type === "Polygon") return geom.coordinates;
  if (geom.type === "MultiPolygon") return geom.coordinates.flat();
  return [];
}
function boundsOf(fields) {
  let w = 180, s = 90, e = -180, n = -90;
  for (const f of fields) for (const ring of ringsOf(f.geometry)) for (const [x, y] of ring) {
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

// Minimal 8-bit greyscale PNG encoder (deflate via the browser's built-in CompressionStream)
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
async function zlib(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function grayPng(pixels, W, H) {
  const raw = new Uint8Array((W + 1) * H);
  for (let y = 0; y < H; y++) raw.set(pixels.subarray(y * W, (y + 1) * W), y * (W + 1) + 1);
  const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W); dv.setUint32(4, H); ihdr[8] = 8; // 8-bit greyscale
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", await zlib(raw)), chunk("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
function toBase64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

// scene: { id, prefix } from /api/ndvi/scenes; fields: that aggregation's fields with boundaries
export async function processScene(scene, fields) {
  fields = fields.filter((f) => !f.placeholder && f.geometry);
  const b = boundsOf(fields);
  const toUtm = proj4("EPSG:4326", UTM55S);

  // output grid, aligned to lat/lon
  const midLat = (b.s + b.n) / 2;
  const W = Math.ceil(((b.e - b.w) * 111320 * Math.cos((midLat * Math.PI) / 180)) / OUT_M);
  const H = Math.ceil(((b.n - b.s) * 110540) / OUT_M);

  // affine lon/lat -> UTM fitted on three corners (accurate to well under a metre over a few km)
  const p00 = toUtm.forward([b.w, b.n]), p10 = toUtm.forward([b.e, b.n]), p01 = toUtm.forward([b.w, b.s]);
  const ax = (p10[0] - p00[0]) / W, ay = (p10[1] - p00[1]) / W; // per output column
  const bx = (p01[0] - p00[0]) / H, by = (p01[1] - p00[1]) / H; // per output row
  const corners = [p00, p10, p01, toUtm.forward([b.e, b.s])];
  const E0 = Math.min(...corners.map((p) => p[0])) - 40, E1 = Math.max(...corners.map((p) => p[0])) + 40;
  const N0 = Math.min(...corners.map((p) => p[1])) - 40, N1 = Math.max(...corners.map((p) => p[1])) + 40;

  const open = (band) => fromUrl(`${BUCKET}/${scene.prefix}${band}.tif`, { allowFullFile: false });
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

  const fieldStats = {};
  let tot = 0, cl = 0;
  fields.forEach((f, i) => {
    if (!totals[i]) return;
    tot += totals[i]; cl += clouds[i];
    fieldStats[f.id] = { mean: counts[i] ? Math.round((sums[i] / counts[i]) * 1000) / 1000 : null, cloud: Math.round((clouds[i] / totals[i]) * 100) };
  });
  // the satellite's swath edge missed the farm on this pass
  if (covered < tot * 0.5) return { rec: { noCoverage: true }, png: null };
  const rec = { farmCloud: Math.round((cl / tot) * 100), coverage: Math.round((covered / tot) * 100), bounds: [[b.s, b.w], [b.n, b.e]], size: [W, H], fields: fieldStats };
  return { rec, png: toBase64(await grayPng(out, W, H)) };
}
