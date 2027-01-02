// Dustwater Springs: Crispin's golf and wellness place, in the paddock on the left about 900 metres down the Warren road. It's always
// there, whether you're playing the story or not. A few big meshes coloured by the corner, one picture for every sign, and the bits
// that get knocked over drawn as instances. What the story does there is in story-acts.mjs.
import * as THREE from 'three';
import { Kit } from './fun-props.mjs?v=5';
import { route } from './warren-road.mjs?v=4';

/* ---------- where it is ----------
   Everything's laid out from the middle of the road at the gate: a is metres away from the road (the driver's left, heading for Warren),
   b is metres along it, towards Warren. */
const G0 = route.reduce((p, q) => Math.abs(q.distance - 900) < Math.abs(p.distance - 900) ? q : p), CO = Math.cos(G0.yaw), SI = Math.sin(G0.yaw), PI = Math.PI;
export const PLACE = { x: G0.x, z: G0.z, yaw: G0.yaw, at: G0.distance, y: .2 };
export const spot = (a, b) => [G0.x + a * CO + b * SI, G0.z - a * SI + b * CO];
export const local = (x, z) => { const dx = x - G0.x, dz = z - G0.z; return [dx * CO - dz * SI, dx * SI + dz * CO]; };
export const facing = q => { const y = G0.yaw + q; return Math.atan2(Math.sin(y), Math.cos(y)); };      // 0: towards Warren. PI / 2: away from the road
export const inside = (x, z, m = 0) => { const [a, b] = local(x, z); return a > 12 - m && a < 108 + m && b > -70 - m && b < 64 + m; };
// where you can drive: all of that, and a strip of the paddock over the road, so there's room to turn something big around
export const drivable = (x, z, m = 0) => { const [a, b] = local(x, z); return a > -58 - m && a < 108 + m && b > -70 - m && b < 64 + m; };
// How far the middle of the road's wandered off the straight line, b metres along
const ROAD = route.filter(q => Math.abs(q.distance - G0.distance) < 110).map(q => local(q.x, q.z)), bend = b => { for (let i = 1; i < ROAD.length; i++) { const p = ROAD[i - 1], q = ROAD[i]; if (b <= q[1]) return p[0] + (q[0] - p[0]) * (b - p[1]) / (q[1] - p[1]); } return ROAD.at(-1)[0]; };

export const AT = {      // [a, b, which way it's facing]
  gate: [13, 0], fountain: [54, 0], tent: [75, 0], plans: [78.6, 0, -PI / 2], ball: [36, 41], green: [50, -37], hole: [52.5, -36], pond: [82, -39], pipe: [90, -45], range: [[41, -61], [46, -61], [51, -61], [56, -61]], office: [61, 30, -PI / 2],
  cars: [0, 1, 2, 3, 4, 5].map(i => [22 + i * 2.95, -11.5, 0]), buggies: [0, 1, 2, 3, 4].map(i => [23 + i * 2.6, 11.6, PI]), loot: [90, 0], valet: [60, 17, PI], drop: [44, 0],
};
export const BALL = { r: 6.4, up: 5.1 };      // the ball, and how high off the ground the tee holds it

const C = { turf: 0x4faa3c, turf2: 0x5cb947, green: 0x74cf55, sand: 0xe6d3a0, path: 0xe4ddcd, white: 0xf5f2ea, off: 0xddd8cb, dark: 0x1d4a38, gold: 0xd9a534, wood: 0xa5794b, wood2: 0x94693e, water: 0x3f9fc4, steel: 0x9aa1a5, black: 0x22262a, red: 0xc8321f, blue: 0x2f62a0 };
const rng = seed => () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;

/* ---------- the signs ---------- */
const SHEET = [1024, 512], PIC = { name: [0, 0, 512, 192], soon: [0, 192, 512, 64], plan: [512, 0, 384, 256], ball: [0, 256, 256, 128], hire: [256, 256, 192, 128], valet: [448, 256, 192, 128], range: [640, 256, 256, 96], pond: [640, 352, 256, 96], tractor: [896, 0, 128, 160], boss: [896, 160, 128, 64], farms: [0, 384, 448, 128], gone: [448, 384, 192, 128], sales: [896, 224, 128, 64], loo: [896, 288, 128, 160] };
const FARMS = ['EMU FLAT', 'KOOKABURRA PARK', 'DRY CREEK', 'LAST CHANCE', 'WINDY HILL', 'NOT MUCH'];
function drawSigns(half) {
  const c = document.createElement('canvas'), k = half ? .5 : 1; c.width = SHEET[0] * k; c.height = SHEET[1] * k; const x = c.getContext('2d'); x.scale(k, k); x.textAlign = 'center'; x.textBaseline = 'middle';
  const posh = 'Georgia, "Times New Roman", serif', plain = 'Barlow, Impact, sans-serif';
  const board = (id, bg, rim, w = 5) => { const [X, Y, W, H] = PIC[id]; x.fillStyle = bg; x.fillRect(X, Y, W, H); if (rim) { x.strokeStyle = rim; x.lineWidth = w; x.strokeRect(X + w, Y + w, W - 2 * w, H - 2 * w); } return [X, Y, W, H]; };
  const text = (t, px, py, size, w, font, col) => { x.fillStyle = col; x.font = font.replace('#', size); const m = x.measureText(t).width; if (m > w) x.font = font.replace('#', Math.floor(size * w / m)); x.fillText(t, px, py); };
  const F1 = `italic 700 #px ${posh}`, F2 = `600 #px ${posh}`, F3 = `italic 800 #px ${plain}`;
  { const [X, Y, W] = board('name', '#1d4a38', '#d9a534', 7); text('Dustwater Springs', X + W / 2, Y + 74, 66, W - 60, F1, '#f5f2ea'); text('GOLF  ·  WELLNESS  ·  NO TRACTORS', X + W / 2, Y + 140, 28, W - 70, F2, '#e6bf62'); }
  { const [X, Y, W] = board('soon', '#d9a534'); text('OPENING SOON', X + W / 2, Y + 34, 46, W - 40, F3, '#1d2b24'); }
  { const [X, Y, W, H] = board('ball', '#f5f2ea', '#1d4a38'); text('THE BIG', X + W / 2, Y + 32, 26, W - 30, F2, '#1d4a38'); text('Golf Ball', X + W / 2, Y + 66, 42, W - 30, F1, '#1d4a38'); text('Do not putt', X + W / 2, Y + 103, 19, W - 30, F2, '#8a6a2c'); }
  { const [X, Y, W] = board('hire', '#f5f2ea', '#1d4a38'); text('Buggy hire', X + W / 2, Y + 42, 34, W - 26, F1, '#1d4a38'); text('$140 a hole', X + W / 2, Y + 86, 28, W - 26, F2, '#8a6a2c'); }
  { const [X, Y, W] = board('valet', '#1d4a38', '#d9a534'); text('Valet', X + W / 2, Y + 46, 48, W - 26, F1, '#f5f2ea'); text('No utes', X + W / 2, Y + 94, 26, W - 26, F2, '#e6bf62'); }
  { const [X, Y, W] = board('range', '#f5f2ea', '#1d4a38'); text('Driving range', X + W / 2, Y + 34, 34, W - 30, F1, '#1d4a38'); text('Next door’s cows: 150 m', X + W / 2, Y + 70, 20, W - 30, F2, '#8a6a2c'); }
  { const [X, Y, W] = board('pond', '#f5f2ea', '#1d4a38'); text('Mineral springs', X + W / 2, Y + 34, 34, W - 30, F1, '#1d4a38'); text('(minerals pending)', X + W / 2, Y + 70, 20, W - 30, F2, '#8a6a2c'); }
  { const [X, Y, W, H] = board('tractor', '#f5f2ea', '#c8321f', 7); x.strokeStyle = '#22262a'; x.fillStyle = '#22262a'; x.lineWidth = 5; const cx = X + 64, cy = Y + 66; x.beginPath(); x.arc(cx - 18, cy + 16, 19, 0, 7); x.stroke(); x.beginPath(); x.arc(cx + 26, cy + 24, 10, 0, 7); x.stroke(); x.fillRect(cx - 22, cy - 26, 26, 24); x.fillRect(cx - 6, cy - 4, 40, 17); x.fillRect(cx + 18, cy - 22, 5, 20); x.strokeStyle = '#c8321f'; x.lineWidth = 9; x.beginPath(); x.arc(cx, cy, 46, 0, 7); x.moveTo(cx - 33, cy - 33); x.lineTo(cx + 33, cy + 33); x.stroke(); text('NO TRACTORS', X + W / 2, Y + 138, 18, W - 24, F3, '#22262a'); }
  { const [X, Y, W] = board('boss', '#2f62a0'); text('THE BOSS', X + W / 2, Y + 34, 36, W - 12, F3, '#f5f2ea'); }
  { const [X, Y, W, H] = PIC.farms, cols = ['#e8e2cf', '#d8c79a', '#c9d3c0', '#e2d5c5', '#cfd8dc', '#e6dcb4']; FARMS.forEach((t, i) => { const w = W / 3, h = H / 2, px = X + i % 3 * w, py = Y + (i > 2 ? h : 0); x.fillStyle = cols[i]; x.fillRect(px, py, w, h); x.strokeStyle = '#4a3a28'; x.lineWidth = 4; x.strokeRect(px + 3, py + 3, w - 6, h - 6); text(t, px + w / 2, py + h / 2 + 2, 28, w - 22, F3, '#3a2c1e'); }); }
  { const [X, Y, W] = board('gone', '#f5f2ea', '#1d4a38'); text('Relocated', X + W / 2, Y + 44, 38, W - 24, F1, '#1d4a38'); text('Dustwater Springs Valet', X + W / 2, Y + 88, 19, W - 24, F2, '#8a6a2c'); }
  { const [X, Y, W] = board('sales', '#1d4a38', '#d9a534', 4); text('Sales', X + W / 2, Y + 34, 36, W - 20, F1, '#f5f2ea'); }
  { const [X, Y, W] = board('loo', '#f5f2ea', '#d9a534', 5); x.fillStyle = '#d9a534'; x.beginPath(); for (const [u, v] of [[34, 62], [28, 28], [48, 44], [64, 20], [80, 44], [100, 28], [94, 62]]) x.lineTo(X + u, Y + v); x.fill(); text('The Throne', X + W / 2, Y + 88, 25, W - 20, F1, '#1d4a38'); text('Investors only', X + W / 2, Y + 114, 14, W - 20, F2, '#8a6a2c'); text('NO. 9', X + W / 2, Y + 138, 15, W - 24, F3, '#c8321f'); }
  { // the plans: the yard, with golf all over it
    const [X, Y, W, H] = board('plan', '#dfe9ee', '#5d7f95', 4), P = (u, v) => [X + u * W, Y + v * H]; x.strokeStyle = '#a9c0cd'; x.lineWidth = 1; for (let i = 1; i < 12; i++) { x.beginPath(); x.moveTo(X + i * W / 12, Y + 8); x.lineTo(X + i * W / 12, Y + H - 8); x.stroke(); } for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(X + 8, Y + i * H / 8); x.lineTo(X + W - 8, Y + i * H / 8); x.stroke(); }
    x.strokeStyle = '#8b98a0'; x.lineWidth = 2; for (const [u, v, w, h] of [[.08, .3, .14, .17], [.27, .42, .16, .13], [.62, .55, .2, .07], [.62, .66, .2, .07]]) { const [px, py] = P(u, v); x.strokeRect(px, py, w * W, h * H); } for (const [u, v] of [[.1, .62], [.16, .62], [.22, .62]]) { const [px, py] = P(u, v); x.beginPath(); x.arc(px, py, 10, 0, 7); x.stroke(); }
    const holes = [[.1, .4], [.32, .3], [.52, .36], [.17, .66], [.38, .75], [.55, .6], [.72, .42], [.72, .82], [.89, .66]]; x.strokeStyle = '#6fbf5c'; x.lineCap = 'round'; x.lineWidth = 13; x.globalAlpha = .75; holes.forEach(([u, v], i) => { const [px, py] = P(u, v); x.beginPath(); x.moveTo(px - 24 + i % 3 * 8, py + 13 - i % 2 * 26); x.quadraticCurveTo(px + 14, py + 8, px, py); x.stroke(); }); x.globalAlpha = 1;
    holes.forEach(([u, v], i) => { const [px, py] = P(u, v); x.fillStyle = i === 8 ? '#c8321f' : '#1d4a38'; x.beginPath(); x.arc(px, py, 9, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = `800 12px ${plain}`; x.fillText(i + 1, px, py + 1); }); const [px, py] = P(.89, .66); x.strokeStyle = '#c8321f'; x.lineWidth = 3; x.beginPath(); x.arc(px, py, 17, 0, 7); x.stroke(); text('dunny', px, py + 28, 14, 60, F3, '#c8321f');
    // (and a great big grey thing, right where the best dirt is. Nobody's ever said what it's for)
    { const [px, py] = P(.43, .15); x.fillStyle = '#7d8488'; x.fillRect(px, py, W * .5, H * .165); x.strokeStyle = '#4b5257'; x.lineWidth = 3; x.strokeRect(px, py, W * .5, H * .165); x.fillStyle = '#6b7276'; for (let i = 1; i < 12; i++) x.fillRect(px + i * W * .5 / 12, py + 3, 2, H * .165 - 6); text('Mummy’s', px + W * .25, py + H * .088, 24, W * .3, F1, '#ffffff'); }
    text('Stage Two: The Back Nine', X + W / 2, Y + 22, 20, W - 40, F1, '#24465a'); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// The place on a map: straight into the map's canvas, the same way round as the road (see drawWarrenMap). popped: there's no ball any more
export function drawResort(ctx, x, z, ppm, dpr, popped, r = ctx.canvas.width / (2 * ppm)) {
  const [a, b] = local(x, z), px = dpr / ppm; if (a + r < 12 || a - r > 108 || b + r < -70 || b - r > 64) return; const ring = (u, v, ra, rb = ra) => { ctx.beginPath(); ctx.ellipse(u, v, ra, rb, 0, 0, Math.PI * 2); ctx.fill(); }, box = (c, u, v, w, h) => { ctx.fillStyle = c; ctx.fillRect(u, v, w, h); };
  ctx.save(); ctx.scale(ppm, ppm); ctx.translate(PLACE.x - x, PLACE.z - z); ctx.transform(CO, -SI, SI, CO, 0, 0);
  box('#4f8f3e', 13, -66, 93, 127.5); ctx.fillStyle = '#7cc95c'; ring(...AT.green, 11, 8); ctx.fillStyle = '#5f9fb8'; ring(...AT.pond, 13.4, 8.6); ctx.fillStyle = '#e0d8c4'; ring(54, 0, 11.5); box('#e0d8c4', 5, -3.8, 42, 7.6); box('#e0d8c4', 20.5, -14.4, 18, 10.7); box('#e0d8c4', 21.4, 3.7, 13.8, 10.5); box('#e0d8c4', 55.5, 9.4, 9, 11.6); box('#2f7f3a', 40, -62, 17, 2);
  box('#f5f2ea', AT.tent[0] - 6, -8.4, 12, 16.8); box('#1d4a38', AT.office[0] - 1.5, AT.office[1] - 3.5, 3, 7);
  if (!popped) { ctx.fillStyle = '#ffffff'; ring(...AT.ball, Math.max(BALL.r, 3.2 * px)); ctx.strokeStyle = '#1d4a38'; ctx.lineWidth = Math.max(.7, 1.3 * px); ctx.stroke(); } else { ctx.fillStyle = '#c8321f'; ring(...AT.ball, Math.max(3.4, 2 * px)); }
  ctx.restore();
}
// Flat pictures out of that sheet. list: [{ id, w, h, m }], m puts it where it goes: facing +z, middle at the origin. part: which bit of it, for the farm names.
function pictures(list, mat) {
  const pos = [], nor = [], uv = [], idx = [], P = new THREE.Vector3(), N = new THREE.Matrix3();
  for (const { id, w, h, m, part, both } of list) {
    let [X, Y, W, H] = PIC[id]; if (part != null) { W /= 3; H /= 2; X += part % 3 * W; Y += part > 2 ? H : 0; } N.getNormalMatrix(m);
    for (const f of both ? [1, -1] : [1]) { const n = pos.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.set(a * f * w / 2, b * h / 2, f * .005).applyMatrix4(m); pos.push(P.x, P.y, P.z); P.set(0, 0, f).applyMatrix3(N).normalize(); nor.push(P.x, P.y, P.z); uv.push((X + (a + 1) / 2 * W) / SHEET[0], 1 - (Y + (1 - b) / 2 * H) / SHEET[1]); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return new THREE.Mesh(g, mat);
}
const put = (a, y, b, q = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(a, y, b), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, q, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));

/* ---------- the pieces ---------- */
// A golf ball on its side of the tee: the dimples are little flat rings of shade, so it looks right from anywhere
export function golfBall(r) {
  const k = new Kit(); k.add(new THREE.SphereGeometry(r, 36, 24), 0xf7f6f1); const n = 340, up = new THREE.Vector3(0, 0, 1), p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 2, a = i * 2.39996, s = Math.sqrt(1 - y * y); p.set(s * Math.cos(a), y, s * Math.sin(a)); e.setFromQuaternion(q.setFromUnitVectors(up, p)); k.add(new THREE.CircleGeometry(r * .062, 8), 0xd3d3cd, p.x * r * 1.003, p.y * r * 1.003, p.z * r * 1.003, e.x, e.y, e.z); }
  return k.mesh();
}
// Once it's been popped: the same skin, thrown over whatever it came down on
export function ballRag(ball, r) {
  const g = ball.geometry.clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, a = Math.atan2(z, x), h = Math.hypot(x, z) + (y < 0 ? -y * .9 : 0), k = r * (.55 + h * .55), f = Math.sin(a * 7) * .1 + Math.sin(a * 13 + 2) * .05; p.setXYZ(i, Math.cos(a) * k * (1 + f), r * (y > 0 ? .42 * y * y - h * .5 : -.5 * h) + Math.sin(a * 9 + h * 6) * r * .05, Math.sin(a) * k * (1 + f)); }
  g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, ball.material); m.castShadow = true; return m;
}
/* The ball's skin again, come down on top of somebody: it hangs off his head. r: how far it spreads, h: how tall he is */
export function drape(r = 4.6, h = 1.86) {
  const N = 72, M = 30, p = [], c = [], ix = []; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const t = j / M, a = i / N * 2 * PI, f = Math.sin(a * 7) * .5 + Math.sin(a * 13 + 2) * .3 + Math.sin(a * 4 + 1) * .4, q = r * t * (1 + f * .11 * t), k = Math.max(0, 1 - q / 1.7), y = .05 + (h - .05) * Math.min(1, k ** 1.5 * 1.12) + Math.abs(f) * .16 * Math.min(1, t * 4) * (1 - t * .7) + (k ? Math.sin(a * 9) * .05 * k * (1 - k) * 4 : 0); p.push(Math.cos(a) * q, y, Math.sin(a) * q);
      const ring = Math.round(q / .62), n = Math.max(1, Math.round(ring * 6.2)), dot = ring && Math.cos(a * n) > .35 && Math.cos(q / .62 * 2 * PI) > .2, g = (dot ? .8 : .96) * (1 - Math.max(0, -f) * .12); c.push(g, g, g * .985); }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; return m;
}
export function buggyKit() {      // a golf buggy. Faces +z, sits on the ground, about 2.4 m long. You sit at x ±.3, z -.28
  const k = new Kit(), W = C.white, B = C.black; k.box(1.14, .16, 2.2, W, 0, .42, 0).box(1.1, .3, .62, W, 0, .56, .86, -.22).box(1.14, .34, .7, W, 0, .6, -.72).box(1.0, .12, .5, 0xd8c7a2, 0, .8, -.32).box(1.0, .42, .1, 0xd8c7a2, 0, 1.05, -.6, -.14).box(1.02, .04, .8, B, 0, .51, .34);
  for (const s of [-1, 1]) { for (const z of [.76, -.72]) k.tube(.23, .17, B, s * .5, .23, z, 0, 0, PI / 2, 14).tube(.12, .18, C.steel, s * .5, .23, z, 0, 0, PI / 2, 10); k.tube(.018, 1.34, C.steel, s * .5, 1.24, .66, -.16, 0, 0, 6).tube(.018, 1.2, C.steel, s * .5, 1.32, -.66, .06, 0, 0, 6).ball(.07, 0xfff4cf, s * .36, .58, 1.12, 1, 1, .5, 8); }
  k.box(1.26, .06, 1.9, C.dark, 0, 1.92, -.04).box(1.2, .03, 1.84, W, 0, 1.96, -.04).tube(.014, .7, B, .3, .935, .3, -1.018, 0, 0, 6).add(new THREE.TorusGeometry(.15, .016, 6, 18), B, .3, 1.13, -.01, .94).tube(.1, .7, 0x3a5f9a, -.22, 1.0, -1.06, -.16, 0, 0, 10).tube(.1, .7, C.red, .2, 1.0, -1.06, -.16, 0, 0, 10);
  for (const [x, a] of [[-.26, .1], [-.2, -.12], [.16, .1], [.24, -.08]]) k.tube(.008, .4, C.steel, x, 1.5, -1.1, -.16, 0, a, 5).box(.03, .05, .08, B, x + a * -.2, 1.7, -1.13); return k;
}
// A flat bit from its four corners, going round
function quad(k, c, color) { const n = new THREE.Vector3().subVectors(c[1], c[0]).cross(new THREE.Vector3().subVectors(c[3], c[0])).normalize(), q = new THREE.Color(color); for (const i of [0, 1, 2, 0, 2, 3]) { k.p.push(c[i].x, c[i].y, c[i].z); k.n.push(n.x, n.y, n.z); k.c.push(q.r, q.g, q.b); } }
function palm(r) {      // in a pot
  const k = new Kit(), V = (x, y, z) => new THREE.Vector3(x, y, z); k.tube(.3, .5, C.white, 0, .25, 0, 0, 0, 0, 14, .4).tube(.36, .03, 0x4a3826, 0, .49, 0, 0, 0, 0, 12); let x = 0, y = .48;
  for (let i = 0; i < 6; i++) { const a = .05 + i * .035; k.tube(.115 - i * .011, .44, i % 2 ? 0x8a6d4a : 0x7a5f3e, x + Math.sin(a) * .2, y + .2, 0, 0, 0, -a, 8); x += Math.sin(a) * .4; y += Math.cos(a) * .4; }
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + r() * .3, l = .4 + r() * .09, ca = Math.cos(a), sa = Math.sin(a); let d = 0, h = 0, tilt = .7 + r() * .3; for (let j = 0; j < 4; j++) { const w0 = [.05, .17, .2, .13][j], w1 = [.17, .2, .13, .01][j], d1 = d + Math.cos(tilt) * l, h1 = h + Math.sin(tilt) * l, at = (D, H, w) => V(x + ca * D - sa * w, y + H - Math.abs(w) * .5, sa * D + ca * w); for (const e of [-1, 1]) quad(k, [at(d, h, 0), at(d1, h1, 0), at(d1, h1, e * w1), at(d, h, e * w0)], (i + j) % 2 ? 0x4d9440 : 0x3f8236); d = d1; h = h1; tilt -= .55; } }
  return k;
}
// Him, in gold, having a swing
function statue(k, a, b, q) {
  const g = C.gold, h = 0xb98722, s = new Kit(); s.box(1.15, 1.15, 1.15, C.white, 0, .57, 0).box(1.35, .12, 1.35, C.off, 0, 1.16, 0).box(1.35, .12, 1.35, C.off, 0, .06, 0); const y = 1.22;
  for (const e of [-1, 1]) s.tube(.1, .92, g, e * .15, y + .46, 0, 0, 0, e * .1, 10, .12).box(.13, .1, .3, h, e * .2, y + .04, .06); s.tube(.18, .62, g, 0, y + 1.2, 0, .1, 0, 0, 12, .23).tube(.19, .08, h, 0, y + .92, 0, 0, 0, 0, 12).ball(.15, g, 0, y + 1.72, .06, .9, 1.1, 1).tube(.27, .02, g, 0, y + 1.82, .06, .1, 0, 0, 16).tube(.15, .12, g, 0, y + 1.89, .06, .1, 0, 0, 12, .13);
  s.tube(.06, .62, g, .27, y + 1.62, .06, .3, 0, -1.0, 8).tube(.055, .56, g, .42, y + 1.86, .1, .2, 0, .5, 8).tube(.06, .66, g, .02, y + 1.6, .2, .5, 0, -1.35, 8).tube(.012, 1.15, h, .02, y + 2.35, -.12, -.5, 0, 1.0, 6).box(.06, .16, .1, h, -.46, y + 2.62, -.4, 0, .4); s.box(.5, .2, .02, h, 0, .72, .59);
  join(k, s, put(a, 0, b, q));
}
function join(k, s, m) { const v = new THREE.Vector3(), n = new THREE.Matrix3().getNormalMatrix(m); for (let i = 0; i < s.p.length; i += 3) { v.fromArray(s.p, i).applyMatrix4(m); k.p.push(v.x, v.y, v.z); v.fromArray(s.n, i).applyMatrix3(n).normalize(); k.n.push(v.x, v.y, v.z); k.c.push(s.c[i], s.c[i + 1], s.c[i + 2]); } }

/* ---------- the lot ----------
   wall(a, y, b, w, h, d, turn) makes something solid. low: a phone short of memory. */
export function buildResort({ scene, wall, low, height }) {
  let messed = false; const root = new THREE.Group(); root.position.set(G0.x, PLACE.y, G0.z); root.rotation.y = G0.yaw; scene.add(root); const r = rng(77), over = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -5, depthWrite: false };      // (the layers go on in order and none of them writes its depth, so they can't flicker through each other)
  const solid = (a, y, b, w, h, d, q = 0) => { const [x, z] = spot(a, b); return wall(x, PLACE.y + y, z, w, h, d, G0.yaw + q); };

  // the ground: turf in mower stripes, the white drive, the green, the sand and the water, one on top of the other
  const flat = new Kit();
  { const p = []; for (let j = 0; j < 23; j++) { const b0 = -67 + j * 5.5, b1 = b0 + 5.5, at = b => { let lo = 60, hi = 60; const s = Math.max(-1, Math.min(1, (b + 4) / 63)), e = Math.pow(1 - Math.pow(Math.abs(s), 6), 1 / 6) * 46; lo -= e * (1 + Math.sin(b * .31) * .02); hi += e * (1 + Math.sin(b * .27 + 2) * .02); return [lo, hi]; }, [l0, h0] = at(b0), [l1, h1] = at(b1); p.push([l0, b0, h0, b0, h1, b1, l1, b1, j % 2 ? C.turf : C.turf2]); } for (const [x0, z0, x1, z1, x2, z2, x3, z3, c] of p) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x0, 0, z0, x3, 0, z3, x2, 0, z2, x0, 0, z0, x2, 0, z2, x1, 0, z1], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); flat.add(g, c, 0, .02, 0); } }
  const disc = (a, b, ra, rb, c, y, n = 30, wob = 0) => { const s = new THREE.CircleGeometry(1, n), p = s.attributes.position; if (wob) for (let i = 1; i < p.count; i++) { const t = Math.atan2(p.getY(i), p.getX(i)), w = 1 + Math.sin(t * 3 + a) * wob + Math.sin(t * 2 + b) * wob; p.setXY(i, p.getX(i) * w, p.getY(i) * w); } flat.add(s, c, a, y, b, -PI / 2, 0, 0, ra, rb, 1); }, strip = (a0, a1, b0, b1, c, y) => flat.add(new THREE.PlaneGeometry(a1 - a0, b1 - b0), c, (a0 + a1) / 2, y, (b0 + b1) / 2, -PI / 2);
  strip(5.2, 47, -3.8, 3.8, C.path, .034); disc(54, 0, 11.5, 11.5, C.path, .034); strip(56, 69, -9.6, 9.6, C.path, .034); strip(20.5, 38.4, -14.4, -3.7, C.path, .034); strip(21.4, 35.2, 3.7, 14.2, C.path, .034); strip(55.5, 64.5, 9.4, 21, C.path, .034); disc(AT.green[0], AT.green[1], 11, 8, C.green, .036, 34, .07); disc(38, -47, 5.4, 3.2, C.sand, .04, 22, .1); disc(63, -46, 4, 2.6, C.sand, .04, 20, .12); disc(AT.ball[0], AT.ball[1], 4.4, 4.4, C.path, .036); disc(AT.pond[0], AT.pond[1], 14.4, 9.4, 0xb9a582, .036, 34, .05); disc(AT.hole[0], AT.hole[1], .13, .13, 0x14181a, .05, 12);
  for (const [a, b] of AT.range) { strip(a - .8, a + .8, b - .8, b + .8, 0x2f7f3a, .045); strip(a - .8, a + .8, b - .84, b - .74, C.white, .047); }
  const ground = new THREE.Mesh(flat.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...over })); ground.receiveShadow = true; ground.renderOrder = 1; root.add(ground);
  const wet = new THREE.Mesh((() => { const s = new THREE.CircleGeometry(1, 34), p = s.attributes.position; for (let i = 1; i < p.count; i++) { const t = Math.atan2(p.getY(i), p.getX(i)), w = 1 + Math.sin(t * 3 + AT.pond[0]) * .05 + Math.sin(t * 2 + AT.pond[1]) * .05; p.setXY(i, p.getX(i) * w * 13.2, p.getY(i) * w * 8.3); } return s.rotateX(-PI / 2); })(), new THREE.MeshLambertMaterial({ color: C.water, emissive: 0x0d3040, ...over, polygonOffsetFactor: -3 })); wet.position.set(AT.pond[0], .05, AT.pond[1]); wet.renderOrder = 2; root.add(wet);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.25, 24).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ color: C.water, emissive: 0x0d3040 })); pool.position.set(54, .42, 0); root.add(pool);

  const k = new Kit(), glow = new Kit(), pics = [], bulb = (a, y, b, s = .07) => glow.ball(s, 0xffffff, a, y, b, 1, 1, 1, 6);
  // the gate, and the name either side of it so you can read it whichever way you're coming
  for (const s of [-1, 1]) { const b = s * 6.4; k.box(1.3, 4.7, 1.3, C.white, 13, 2.35, b).box(1.6, .2, 1.6, C.off, 13, 4.8, b).box(1.5, .3, 1.5, C.off, 13, .15, b).ball(.56, 0xf7f6f1, 13, 5.42, b, 1, 1, 1, 16); solid(13, 2.4, b, 1.3, 4.8, 1.3); bulb(12.2, 3.2, b, .1);
    const q = s * .62 - PI / 2, w = 7.4, a = 16, c = s * 12.4; const M = put(a, 0, c, q); k.add(new THREE.BoxGeometry(w + .5, 2.9, .4).applyMatrix4(M), C.white, 0, 1.45, 0).add(new THREE.BoxGeometry(w + .8, .16, .6).applyMatrix4(M), C.off, 0, 2.96, 0); solid(a, 1.5, c, w + .5, 3, .4, q); pics.push({ id: 'name', w, h: 2.6, m: put(a, 1.5, c, q).multiply(put(0, 0, .21)) }, { id: 'name', w, h: 2.6, m: put(a, 1.5, c, q).multiply(put(0, 0, -.21, PI)) }); }
  k.tube(.04, 11.6, C.gold, 13, 4.62, 0, PI / 2, 0, 0, 8); pics.push({ id: 'soon', w: 6.4, h: .8, m: put(13, 4.18, 0, -PI / 2), both: true }); k.box(.05, 1.26, 1.02, C.white, 12.33, 2, 6.4); pics.push({ id: 'tractor', w: .94, h: 1.18, m: put(12.3, 2, 6.4, -PI / 2) });

  // the marquee: two peaks, open at the front. The canvas and the poles are a piece of their own (kt), because they come down
  const kt = new Kit(), glowT = new Kit(), picT = [], [ta] = AT.tent, HW = 6, HL = 8.4, EV = 3.3; for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(HW * 2, HL, 16, 12).rotateX(-PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = Math.abs(p.getX(i)) / HW, v = Math.abs(p.getZ(i)) / (HL / 2), m = Math.max(u, v); p.setY(i, EV + 3.1 * Math.pow(1 - m, 1.75)); } g.computeVertexNormals(); kt.add(g, v => Math.floor((v.x + 60) / 1.5) % 2 ? C.white : 0xe9efe6, ta, 0, s * HL / 2); kt.tube(.05, 6.5, C.gold, ta, 3.25, s * HL / 2, 0, 0, 0, 8).ball(.16, C.gold, ta, 6.6, s * HL / 2, 1, 1, 1, 10);
    const y = 3.9; glowT.add(new THREE.TorusGeometry(.62, .02, 5, 20), 0xffffff, ta, y, s * HL / 2, PI / 2); kt.add(new THREE.TorusGeometry(.6, .035, 6, 20), C.gold, ta, y - .04, s * HL / 2, PI / 2).add(new THREE.TorusGeometry(.34, .03, 6, 16), C.gold, ta, y + .26, s * HL / 2, PI / 2); for (let i = 0; i < 10; i++) glowT.ball(.055, 0xffffff, ta + Math.cos(i * .628) * .6, y + .07, s * HL / 2 + Math.sin(i * .628) * .6, 1, 1, 1, 6); }
  const frill = (a0, b0, a1, b1) => { const L = Math.hypot(a1 - a0, b1 - b0), n = Math.round(L / .6), q = Math.atan2(-(b1 - b0), a1 - a0); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = a0 + (a1 - a0) * t, z = b0 + (b1 - b0) * t; kt.add(new THREE.CircleGeometry(.33, 5, PI, PI), i % 2 ? C.dark : C.white, x, EV + .02, z, 0, q); if (!low && i % 2) glowT.ball(.045, 0xffffff, x, EV + .02, z, 1, 1, 1, 6); } }, x0 = ta - HW, x1 = ta + HW;
  frill(x0, -HL, x0, HL); frill(x1, -HL, x1, HL); frill(x0, -HL, x1, -HL); frill(x0, HL, x1, HL); for (const a of [x0, x1]) for (const b of [-HL, -2.8, 2.8, HL]) kt.tube(.045, EV, C.white, a, EV / 2, b, 0, 0, 0, 8);
  const side = (w, a, b, q) => { kt.add(new THREE.PlaneGeometry(w, EV, 10, 3), C.white, a, EV / 2, b, 0, q); for (let i = 0; i < 3; i++) { const o = (i - 1) * w / 3.2; for (const e of [-.012, .012]) kt.add(new THREE.PlaneGeometry(w / 5, 1.5), 0xbfd6de, a + Math.cos(q) * o + Math.sin(q) * e, 1.9, b - Math.sin(q) * o + Math.cos(q) * e, 0, q); } }; side(HL * 2, x1, 0, PI / 2); side(HW * 2, ta, -HL, 0); side(HW * 2, ta, HL, 0); const tentSkin = [solid(x1, 1.7, 0, .2, 3.4, HL * 2), solid(ta, 1.7, -HL, HW * 2, 3.4, .2), solid(ta, 1.7, HL, HW * 2, 3.4, .2)], inTent = [];
  for (let i = 0; i < 14; i++) k.add(new THREE.PlaneGeometry(HW * 2, HL / 7), i % 2 ? C.wood : C.wood2, ta, .065, -HL + (i + .5) * HL / 7, -PI / 2);
  // the plans, a table with the model on it, a bar and somewhere to put your feet up
  { const [a, b, q] = AT.plans; picT.push({ id: 'plan', w: 3.0, h: 2.0, m: put(a, 1.75, b, q, -.1) }); kt.add(new THREE.BoxGeometry(3.14, 2.14, .06).applyMatrix4(put(a, 1.75, b, q, -.1)), C.wood2, .06, 0, 0); for (const s of [-1, 1]) kt.tube(.03, 2.4, C.wood2, a + .16, 1.15, b + s * 1.2, 0, 0, .1, 6); inTent.push(solid(a + .2, 1.2, b, .4, 2.4, 3)); }
  const kf = new Kit(); kf.box(1.5, .74, 3.6, C.white, ta - .4, .43, 0).box(1.56, .05, 3.66, C.off, ta - .4, .82, 0).box(1.3, .05, 3.2, C.turf, ta - .4, .87, 0).ball(.16, C.green, ta - .2, .9, .9, 1.4, .3, 1).ball(.18, C.sand, ta - .7, .9, -.4, 1, .2, 1.3).box(.16, .12, .22, C.white, ta - .1, .95, -1.1).ball(.09, 0xf7f6f1, ta - .8, 1.02, 1.2).tube(.03, .08, C.red, ta - .8, .93, 1.2); inTent.push(solid(ta - .4, .43, 0, 1.5, .86, 3.6));
  kf.box(1.0, 1.08, 4.2, C.dark, ta + 3.9, .6, -5.4).box(1.2, .06, 4.4, C.gold, ta + 3.9, 1.16, -5.4); for (let i = 0; i < 9; i++) kf.tube(.04, .28, [0x3f8f6a, 0xc9a24a, 0xb8482f, 0xd8d2c0][i % 4], ta + 4.1, 1.33, -7.1 + i * .42, 0, 0, 0, 8, .025); inTent.push(solid(ta + 3.9, .6, -5.4, 1, 1.2, 4.2));
  kf.box(.9, .4, 2, C.white, ta + 4, .3, 5.2).box(.9, .5, .2, C.white, ta + 4, .6, 4.3, .3).box(.9, .4, 2, C.white, ta + 1.8, .3, 5.2).box(.9, .5, .2, C.white, ta + 1.8, .6, 4.3, .3); inTent.push(solid(ta + 2.9, .3, 5.2, 3.2, .6, 2));

  // the fountain with him in the middle of it
  k.add(new THREE.TorusGeometry(2.45, .26, 8, 28), C.off, 54, .3, 0, PI / 2).tube(2.5, .4, C.white, 54, .2, 0, 0, 0, 0, 28).tube(2.2, .01, 0x2d6f8a, 54, .405, 0, 0, 0, 0, 24); statue(k, 54, 0, -PI / 2); solid(54, .3, 0, 4.4, .6, 4.4); solid(54, 1.6, 0, 1.2, 3.2, 1.2);

  // the tee the ball sits on. (The ball's its own thing: it doesn't stay there for ever)
  { const [a, b] = AT.ball; k.tube(.55, 3.4, C.red, a, 1.7, b, 0, 0, 0, 18, .72).tube(.72, 1.7, C.red, a, 4.25, b, 0, 0, 0, 24, 3.5).tube(3.5, .3, 0xb42a18, a, 5.2, b, 0, 0, 0, 24, 3.6); solid(a, 2.6, b, 1.5, 5.2, 1.5); solid(a, 4.9, b, 5, .9, 5); const q = -2.4; k.add(new THREE.BoxGeometry(2.5, 1.35, .08).applyMatrix4(put(a - 6.2, 1.25, b - 7, q)), C.dark, 0, 0, 0); for (const s of [-1, 1]) k.tube(.05, 1.9, C.steel, a - 6.2 + Math.cos(q) * s * 1.1, .8, b - 7 - Math.sin(q) * s * 1.1, 0, 0, 0, 6); pics.push({ id: 'ball', w: 2.4, h: 1.2, m: put(a - 6.2, 1.25, b - 7, q).multiply(put(0, 0, .045)) }, { id: 'ball', w: 2.4, h: 1.2, m: put(a - 6.2, 1.25, b - 7, q).multiply(put(0, 0, -.045, PI)) }); }

  // the sales office: a donga, whatever he calls it
  { const [a, b] = AT.office; k.box(3, 2.5, 7, 0xe9e6dc, a, 1.6, b).box(3.2, .12, 7.2, C.steel, a, 2.9, b).box(2.6, .3, 6.6, 0x4a5054, a, .2, b).box(.05, 1.9, .85, C.dark, a - 1.52, 1.4, b - 1.4).box(.05, .9, 1.5, 0x9fc0cc, a - 1.52, 1.85, b + 1.4).box(1, .3, 1.2, C.steel, a - 2, .16, b - 1.4).box(.5, .6, .8, C.white, a + 1.7, 2.1, b + 2); pics.push({ id: 'sales', w: 1.2, h: .6, m: put(a - 1.55, 2.5, b + 0, -PI / 2) }); solid(a, 1.5, b, 3, 3, 7); solid(a - 2, .15, b - 1.4, 1, .3, 1.2); }

  // what's out the back: everybody else's name off everybody else's gate
  { const [a, b] = AT.loot; FARMS.forEach((t, i) => { const m = put(a + 5.4 + (i % 3) * .1, .55 + (i > 2 ? .55 : 0), b - 6 + i % 3 * 1.5 + (i > 2 ? .5 : 0), -PI / 2, -.28, (r() - .5) * .3); k.add(new THREE.BoxGeometry(1.5, .64, .05).applyMatrix4(m), 0x5a4632, .03, 0, 0); pics.push({ id: 'farms', part: i, w: 1.44, h: .58, m: m.clone().multiply(put(0, 0, .03)) }); }); k.box(.9, 1.2, 4.6, 0x6d5a45, a + 6, .6, b - 4.4); solid(a + 6, .6, b - 4.4, .9, 1.3, 4.6);
    for (const [c, d] of [[2.2, 5.6], [2.6, 7.1], [3.9, 6.2]]) k.tube(.5, 1.1, 0x2c6f56, a + c, .56, b + d, 0, 0, 0, 14).tube(.51, .04, 0x24594a, a + c, .8, b + d, 0, 0, 0, 14); solid(a + 3, .55, b + 6.3, 2.6, 1.1, 2.6); }
  // the creek, coming in through a bit of poly pipe
  { const [a, b] = AT.pipe; for (let i = 0; i < 7; i++) k.tube(.16, 2.97, C.blue, a - 1 + i * 2.6, .2, b - 1 - i * 1.4, PI / 2, 0, PI / 2 - .494, 10).tube(.2, .16, 0x264d74, a + .3 + i * 2.6, .2, b - 1.7 - i * 1.4, PI / 2, 0, PI / 2 - .494, 10); k.box(1.1, .8, .8, 0xb8482f, a + 1.8, .5, b - 3.6, 0, .5).tube(.24, .7, C.steel, a + 1.8, 1, b - 3.6, PI / 2, 0, .5, 12).tube(.2, .3, 0x1c1d1f, a - 2.2, .22, b - .35, PI / 2, 0, PI / 2 - .494, 10); solid(a + 1.8, .5, b - 3.6, 1.1, 1, .8, .5); for (let i = 0; i < 16; i++) { const t = r() * 6.283, x = AT.pond[0] + Math.cos(t) * 13, z = AT.pond[1] + Math.sin(t) * 8.6; for (let j = 0; j < 4; j++) k.box(.03, .5 + r() * .5, .05, j % 2 ? 0x6f8f3f : 0x5c7c36, x + r() * .5, .35, z + r() * .5, r() * .3, r() * 3, r() * .3); } for (let i = 0; i < 11; i++) { const t = i * .571 + .3; k.ball(.4 + r() * .35, i % 2 ? 0xb8b2a6 : 0xa39d92, AT.pond[0] + Math.cos(t) * 13.9, .1, AT.pond[1] + Math.sin(t) * 9, 1.2, .6, 1, 7); } }
  // hedges in tubs down both sides of the drive, a clubhouse clock nobody's set, and buckets of balls on the range
  for (const [a, b] of AT.range) { k.tube(.16, .3, 0x3a5f9a, a + 1.2, .2, b - .4, 0, 0, 0, 10, .19); for (let i = 0; i < 7; i++) k.ball(.045, 0xf7f6f1, a + 1.2 + (r() - .5) * .22, .36, b - .4 + (r() - .5) * .22, 1, 1, 1, 5); }
  // an earth bank round the other three sides, the sort that keeps the water where it's wanted: it's as far as you can drive
  { const bank = (a, b, len, q) => { const g = new THREE.CylinderGeometry(1.7, 1.7, len, 7, Math.round(len / 5)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = 1 + Math.sin(y * .37 + a) * .08 + Math.sin(y * 1.13 + b) * .07; p.setXYZ(i, p.getX(i) * t + Math.sin(y * .21) * .16, y, p.getZ(i) * t); } g.computeVertexNormals(); k.add(g, 0x84694a, a, -.12, b, PI / 2, 0, q, 1, 1, .78); }; bank(109.4, -3, 139, 0); bank(61, -71.3, 98, PI / 2); bank(61, 65.3, 98, PI / 2);
    bank(-59.4, -3, 139, 0); bank(-39.5, -71.3, 41, PI / 2); bank(-39.5, 65.3, 41, PI / 2); }      // (and round the strip over the road)
  const still = k.mesh(); root.add(still); const sheet = drawSigns(low), sign = new THREE.MeshLambertMaterial({ map: sheet }), board = pictures(pics, sign); root.add(board);
  const lamps = new THREE.Mesh(glow.geometry(), new THREE.MeshBasicMaterial({ color: 0xffe9b8 })); root.add(lamps);

  /* The marquee, up or down. When it's hit it goes over the way it was pushed: every corner of the canvas and the poles has a place to
     end up, draped over whatever's stood on the floor, and slides there in a second or so. */
  const up = kt.mesh(), tentLamps = new THREE.Mesh(glowT.geometry(), lamps.material), tentPics = pictures(picT, sign), inside1 = kf.mesh(); up.material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); root.add(up, tentLamps, tentPics, inside1);
  const TENT = { down: false, t: 0, at: null, full: 0 }, soft3 = [up, tentLamps, tentPics].map(m => (m.geometry.userData.live = true, { m, from: m.geometry.attributes.position.array.slice(), n: m.geometry.attributes.normal.array.slice(), to: null, now: null })), clean = up.geometry.attributes.color.array.slice(), MUD = new THREE.Color(0x3a2410);
  // something wet's landed on the roof: a, b is where, r how far it's spread. Gives back whether it did
  function tentDirt(a, b, r, k = .8) { if (Math.abs(a - ta) > HW + r || Math.abs(b) > HL + r) return false; messed = true; const p = soft3[0].from, c = up.geometry.attributes.color, C = c.array; for (let i = 0; i < p.length; i += 3) { if (p[i + 1] < 2.2) continue; const d = Math.hypot(p[i] - a, p[i + 2] - b) / r; if (d > 1) continue; const q = k * (1 - d * d) * (.72 + .28 * Math.sin(p[i] * 5.1 + p[i + 2] * 7.7)); C[i] += (MUD.r - C[i]) * q; C[i + 1] += (MUD.g - C[i + 1]) * q; C[i + 2] += (MUD.b - C[i + 2]) * q; } c.needsUpdate = true; return true; }
  // k: how full of it the roof is. It hangs down between the poles, and the poles lean in
  function tentSag(k) { if (TENT.down) return; messed = true; TENT.full = k; for (const S of soft3) { const F = S.from, A = S.m.geometry.attributes.position.array; for (let i = 0; i < F.length; i += 3) { const y = F[i + 1]; if (y < 2.6) continue; const u = Math.abs(F[i] - ta) / HW, v = Math.abs(Math.abs(F[i + 2]) - HL / 2) / (HL / 2), m = Math.min(1, Math.max(u, v)), q = k * k * (3 - 2 * k); A[i + 1] = y - q * (1.55 * Math.sin(PI * Math.min(1, m * 1.05)) + .25 * Math.sin(F[i] * 2.3 + F[i + 2] * 1.9) * (1 - m)) - q * .5 * (1 - m); } S.m.geometry.attributes.position.needsUpdate = true; S.now = k ? A.slice() : null; } }
  const lumps = [[ta - .4, 0, 1.1, 2.1, .72], [ta + 3.9, -5.4, .8, 2.3, 1.06], [ta + 2.9, 5.2, 1.9, 1.2, .5]], drape = (a, b, flat) => { let h = .1 + Math.max(0, Math.sin(a * 1.9 + b * .7) * .07 + Math.sin(a * .8 - b * 2.3) * .08); for (const [x, z, ra, rb, t] of lumps) { const d = Math.max(Math.abs(a - x) - ra, Math.abs(b - z) - rb, 0); h = Math.max(h, (flat ? .22 : 1) * t * Math.exp(-d * d * 1.6) + .08); } return h; };
  // va, vb: the way it was pushed. flat: something heavy's gone right over it, so what was in it's gone too
  function tentFall(va, vb) {
    if (TENT.down) return; TENT.down = messed = true; TENT.t = 0; const l = Math.hypot(va, vb) || 1, ca = va / l, cb = vb / l; for (const p of [...tentSkin, ...inTent]) p.alive = false; inside1.visible = false;
    for (const S of soft3) { const F = S.now || S.from, to = S.to = new Float32Array(F.length); for (let i = 0; i < F.length; i += 3) { const a = F[i], y = F[i + 1], b = F[i + 2], r = Math.min(1, y / 6.6), over = y * .62 + r * r * 1.4, w = Math.sin(a * 2.7 + b * 1.3 + y) * .22 * r, x = a + ca * over - cb * w, z = b + cb * over + ca * w; to[i] = x; to[i + 2] = z; to[i + 1] = drape(x, z, true) + r * .09 + (S.m === tentLamps ? .05 : 0) + Math.max(0, Math.sin(x * 3.1 + z * 2.2)) * .06; } }
    for (const L of loose) if (!L.st && Math.abs(L.a - ta) < 6.6 && Math.abs(L.b) < 9) { L.st = 1; L.t = 0; L.part.alive = false; L.va = ca * 1.5; L.vb = cb * 1.5; L.vy = .5; L.wx = 2; L.wz = 1.5; L.wq = 1; L.rx = L.rz = 0; flying.push(L); }
  }
  function tentStep(dt) { if (!TENT.down || TENT.t >= 1.25) return; TENT.t += dt; const u = Math.min(1, TENT.t / 1.25), k = u * u * (3 - 2 * u), puff = Math.sin(u * PI) * .9; for (const { m, from: F0, now, to } of soft3) { const from = now || F0, p = m.geometry.attributes.position, A = p.array; for (let i = 0; i < A.length; i += 3) { const v = k + (1 - k) * k * .5 * (1 - from[i + 1] / 7); A[i] = from[i] + (to[i] - from[i]) * v; A[i + 1] = from[i + 1] + (to[i + 1] - from[i + 1]) * v + puff * (1 - k) * Math.max(0, 1 - Math.abs(from[i] - ta) / 6) * .4; A[i + 2] = from[i + 2] + (to[i + 2] - from[i + 2]) * v; } p.needsUpdate = true; if (u >= 1) { m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); } } }
  function tentUp() { up.geometry.attributes.color.array.set(clean); up.geometry.attributes.color.needsUpdate = true; if (!TENT.down && !TENT.full) return; TENT.down = false; TENT.full = 0; for (const S of soft3) { const { m, from, n } = S; S.now = S.to = null; m.geometry.attributes.position.array.set(from); m.geometry.attributes.normal.array.set(n); m.geometry.attributes.position.needsUpdate = m.geometry.attributes.normal.needsUpdate = true; m.geometry.computeBoundingSphere(); } for (const p of [...tentSkin, ...inTent]) p.alive = true; inside1.visible = true; }
  // has something this big driven into it? (x, z: where, and how far it reaches in front)
  function tentHit(x, z, yaw, v, front, half) { if (TENT.down || Math.abs(v) < 2.2) return false; const q = yaw - G0.yaw, s = Math.sin(q) * Math.sign(v), c = Math.cos(q) * Math.sign(v), [a, b] = local(x, z); for (const e of [-1, 0, 1]) { const A = a + s * (front + .5) + c * half * e, B = b + c * (front + .5) - s * half * e; if (A > ta - HW + .6 && A < ta + HW + .3 && Math.abs(B) < HL + .3) { tentFall(s, c); return true; } } return false; }

  /* the ball, on its tee */
  const ball = golfBall(BALL.r); ball.position.set(AT.ball[0], BALL.up + BALL.r - .15, AT.ball[1]); ball.rotation.set(.3, .4, .2); root.add(ball); const rag = ballRag(ball, BALL.r); rag.position.set(AT.ball[0], 6.6, AT.ball[1]); rag.scale.set(.62, 1.25, .62); rag.visible = false; root.add(rag);
  const skin = [[6.9, 7.2, 3.2], [11.35, 10.6, 5.7], [15.7, 7.2, 3]].map(([y, w, h]) => solid(AT.ball[0], y, AT.ball[1], w, h, w));

  /* the bits that get knocked about: fences, palms, chairs, his drums. x and z in the resort's own metres */
  const kinds = {}, loose = [], add = (kind, a, b, q, o) => { const K = kinds[kind]; const L = { K, i: K.n++, a, b, q, y: o?.y || 0, home: [a, o?.y || 0, b, q], part: null, st: 0, ...o }; loose.push(L); return L; }, kind = (name, geo, o) => kinds[name] = { geo, n: 0, ...o };
  kind('rail', new Kit().box(.14, 1.25, .14, C.white, 0, .62, -1.5).box(.06, .16, 3, C.white, 0, 1.02, 0).box(.06, .16, 3, C.white, 0, .62, 0).box(.18, .06, .18, C.off, 0, 1.27, -1.5).geometry(), { r: 1.55, thin: .3, h: 1.2, heavy: .5, sound: 'wood' });
  kind('lamp', new Kit().tube(.07, .8, C.white, 0, .4, 0, 0, 0, 0, 8, .05).ball(.13, 0xf7f6f1, 0, .9, 0, 1, 1, 1, 8).geometry(), { r: .15, h: .9, heavy: .3, sound: 'thud' }); kind('palm', palm(r).geometry(), { r: .4, h: 1.4, heavy: .8, sound: 'thud' });
  kind('chair', new Kit().box(.44, .04, .44, C.white, 0, .46, 0).box(.44, .5, .03, C.white, 0, .74, -.21, -.1).tube(.018, .46, C.gold, .19, .23, .19, 0, 0, 0, 5).tube(.018, .46, C.gold, -.19, .23, .19, 0, 0, 0, 5).tube(.018, .46, C.gold, .19, .23, -.19, 0, 0, 0, 5).tube(.018, .46, C.gold, -.19, .23, -.19, 0, 0, 0, 5).geometry(), { r: .28, h: .9, heavy: .15, sound: 'wood' });
  kind('table', new Kit().tube(.78, .7, C.white, 0, .37, 0, 0, 0, 0, 14, .66).tube(.68, .03, C.off, 0, .74, 0, 0, 0, 0, 14).tube(.05, .24, C.gold, 0, .87, 0, 0, 0, 0, 8, .03).ball(.12, 0xe58fa0, 0, 1.05, 0, 1, .8, 1, 7).geometry(), { r: .7, h: .75, heavy: .3, sound: 'glass' });
  kind('drum', new Kit().tube(.29, .88, C.blue, 0, .44, 0, 0, 0, 0, 14).tube(.302, .035, 0x264d74, 0, .29, 0, 0, 0, 0, 14).tube(.302, .035, 0x264d74, 0, .59, 0, 0, 0, 0, 14).tube(.27, .02, 0x9fa6aa, 0, .885, 0, 0, 0, 0, 14).geometry(), { r: .31, h: .9, heavy: .7, sound: 'metal' });
  kind('buggy', buggyKit().geometry(), { r: .85, h: 1.9, heavy: .8, sound: 'metal' }); for (const [a, b, q] of AT.buggies) add('buggy', a, b, q);
  for (let b = -64; b < 61; b += 3) { const m = b + 1.5; if (Math.abs(m) < 17.6) continue; const a = 13 + bend(m), q = Math.atan2(bend(b + 3) - bend(b), 3); add('rail', a, m, q); } for (const s of [-1, 1]) for (let a = 15; a < 105; a += 3) add('rail', a, s < 0 ? -66 : 61.5, PI / 2);
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) if (i !== 0) add('lamp', 14.5 + i * 5.4, s * 4.4, 0); for (const a of [17.6, 38.4]) add('palm', a, s * 5.4, r() * 6); add('palm', 66.4, s * 9.4, r() * 6); add('palm', 48, s * 10.4, r() * 6); }
  // his other signs, each a board on two legs with a picture of its own. (Width along b before it's turned, like the fence: q's which way it's facing)
  { const legs = (w, h, y) => { const s = new Kit().box(.05, h + .1, w + .1, C.dark, -.035, y, 0); for (const e of [-.36, .36]) s.tube(.03, y, C.steel, -.05, y / 2, w * e, 0, 0, 0, 6); return s.geometry(); }, o = { thin: .2, heavy: .2, sound: 'metal' }; kind('sign', legs(1.5, 1, 1.3), { r: .8, h: 1.8, ...o }); kind('long', legs(2, .75, 1.15), { r: 1.05, h: 1.5, ...o });
    for (const [id, a, b, q] of [['hire', 36.4, 8.4, PI + .6], ['valet', 54.4, 13, PI + .5], ['range', 38.2, -57.6, -.2], ['pond', 68.4, -32.2, -.5]]) { const wide = id === 'range' || id === 'pond'; add(wide ? 'long' : 'sign', a, b, q - PI / 2, { pic: { id, w: wide ? 2 : 1.5, h: wide ? .75 : 1, y: wide ? 1.15 : 1.3 } }); } }
  for (const [a, b] of [[71.6, -5.6], [72.2, 5.4]]) { add('table', a, b, 0); for (let i = 0; i < 4; i++) { const t = i * 1.571 + .5; add('chair', a + Math.sin(t) * 1.15, b + Math.cos(t) * 1.15, t + PI + (r() - .5) * .3); } }
  { const [a, b] = AT.loot; for (let i = 0; i < 11; i++) { const row = i < 7 ? 0 : 1; add('drum', a + 1.6 + (i - (row ? 7 : 0)) % 4 * .64 + (row ? .32 : 0), b - 1.2 + Math.floor((i - (row ? 7 : 0)) / 4) * .66 + (row ? .3 : 0), r() * 6, { y: row * .895 }); } }
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  for (const n in kinds) { const K = kinds[n]; K.mesh = new THREE.InstancedMesh(K.geo, paint, K.n); K.mesh.castShadow = K.mesh.receiveShadow = true; K.mesh.frustumCulled = false; root.add(K.mesh); }
  // his name's on the drums: three of the front ones have the stencil facing out
  { const [a, b] = AT.loot, L = []; for (const i of [0, 1, 2, 3]) L.push({ id: 'boss', w: .36, h: .18, m: put(a + 1.6 + i * .64, .45, b - 1.2, PI).multiply(put(0, 0, .3)) }); const t = pictures(L, sign); t.name = 'stencil'; root.add(t); kinds.drum.tag = t; }
  for (const L of loose) if (L.pic) { const { id, w, h, y } = L.pic; L.pic = pictures([{ id, w, h, m: put(.012, y, 0, PI / 2) }], sign); L.pic.matrixAutoUpdate = false; root.add(L.pic); }
  const draw = L => { E.set(L.rx || 0, L.q, L.rz || 0, 'YXZ'); L.K.mesh.setMatrixAt(L.i, M.compose(P.set(L.a, L.y, L.b), Q.setFromEuler(E), ONE)); L.K.mesh.instanceMatrix.needsUpdate = true; if (L.pic) { L.pic.matrix.copy(M); L.pic.matrixWorldNeedsUpdate = true; } };
  for (const L of loose) { draw(L); const h = L.K.h; L.part = solid(L.a, L.y + h / 2, L.b, L.K.thin || L.K.r * 1.7, h, L.K.thin ? L.K.r * 2 : L.K.r * 1.7, L.q); L.part.soft = true; }

  /* whatever's driving through: anything loose in its way goes flying. sound(kind, x, z, hard) makes the noise. Gives back how many went. */
  const flying = [];
  function plough(x, z, yaw, vx, vz, box, sound) {
    if (!inside(x, z, 12)) return 0; const [a, b] = local(x, z), q = yaw - G0.yaw, s = Math.sin(q), c = Math.cos(q), va = vx * CO - vz * SI, vb = vx * SI + vz * CO, v = Math.hypot(va, vb); if (v < .8) return 0; let n = 0; const go = (va * s + vb * c) >= 0 ? 1 : -1, reach = .7 + v * .09;
    for (const L of loose) { if (L.st) continue; const da = L.a - a, db = L.b - b; if (da * da + db * db > 90) continue; const f = (da * s + db * c) * go, w = Math.abs(da * c - db * s), wide = L.K.thin ? Math.abs(Math.cos(L.q - q)) * L.K.r * .2 + Math.abs(Math.sin(L.q - q)) * L.K.r : L.K.r; if (f > (go > 0 ? box.front : box.rear) + reach + L.K.r * .4 || f < -1 || w > box.half + wide * .92) continue;
      const k = 1 - .45 * L.K.heavy, side = Math.sign(da * c - db * s) || 1; L.st = 1; L.t = 0; L.part.alive = false; messed = true; L.va = va * k + c * side * v * .16; L.vb = vb * k - s * side * v * .16; L.vy = 1.6 + v * (.2 - .1 * L.K.heavy); L.wx = (Math.cos(L.q) * L.vb + Math.sin(L.q) * L.va) * .7; L.wz = -(Math.cos(L.q) * L.va - Math.sin(L.q) * L.vb) * .7; L.wq = (Math.sin(L.i * 7.3)) * 3; L.rx = L.rz = 0; flying.push(L); n++; sound(L.K.sound, ...spot(L.a, L.b), Math.min(1, .35 + v * .05)); if (L.K.tag) L.K.tag.visible = false; }
    return n;
  }
  function settle(dt) {
    for (let i = flying.length - 1; i >= 0; i--) { const L = flying[i]; L.t += dt; L.vy -= 13 * dt; L.a += L.va * dt; L.b += L.vb * dt; L.y += L.vy * dt; L.rx += L.wx * dt; L.rz += L.wz * dt; L.q += L.wq * dt; const lie = L.K.thin ? .1 : L.K.r * .5, down = L.y < lie;
      if (down) { L.y = lie; L.vy = Math.abs(L.vy) > 1.4 ? Math.abs(L.vy) * .32 : 0; const f = Math.pow(.02, dt); L.va *= f; L.vb *= f; L.wx *= f; L.wz *= f; L.wq *= f; if (Math.hypot(L.va, L.vb) < .6 && !L.vy) { const flat = v => Math.round((v - PI / 2) / PI) * PI + PI / 2, e = 1 - Math.pow(.001, dt); if (L.K.thin) L.rz += (flat(L.rz) - L.rz) * e; else L.rx += (flat(L.rx) - L.rx) * e; if (L.t > 2.6) { L.st = 2; flying.splice(i, 1); } } } draw(L); }
  }
  function tidy() { if (!messed) return; messed = false; tentUp(); flying.length = 0; for (const L of loose) { if (!L.st) continue; [L.a, L.y, L.b, L.q] = L.home; L.st = 0; L.rx = L.rz = 0; L.part.alive = true; draw(L); if (L.K.tag) L.K.tag.visible = true; } }
  // the buggies parked along the drive: somebody's taken them
  const take = () => { messed = true; for (const L of loose) if (L.K === kinds.buggy) { const i = flying.indexOf(L); if (i >= 0) flying.splice(i, 1); L.st = 2; L.y = -9; L.part.alive = false; draw(L); } };

  const sized = 118, mid = spot(60, -4), S = {
    root, ball, rag, lamps, sheet, sign, loose, plough, tidy, skin, popped: false, tent: TENT, tentHit, tentFall, tentDirt, tentSag, take,
    get messy() { return messed; },
    // The ball's up there or it isn't
    pop(on) { S.popped = on; ball.visible = !on; rag.visible = on; for (const p of skin) p.alive = !on; },
    // eye: where the camera is. far: how far you can see. Put away when it's out of sight, and set straight again behind your back.
    step(dt, eye, far, day) { const d = Math.hypot(eye.x - mid[0], eye.z - mid[1]), see = d < far + sized; if (root.visible !== see) root.visible = see; if (!see) { if (messed && !S.hold) tidy(); return; } if (flying.length) settle(dt); tentStep(dt); const n = 1 - Math.max(0, Math.min(1, day)); lamps.material.color.setRGB(.62 + n * .38, .55 + n * .36, .4 + n * .32); wet.material.emissiveIntensity = .4 + .6 * day; },
    pictures: list => pictures(list, sign), put,
  };
  return S;
}
