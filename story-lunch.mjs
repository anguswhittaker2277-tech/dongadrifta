// Crispin's long lunch, and what lands on it. The table and everything on it, the ice swan, a cheque the size of a door, the fireworks
// and the posh dunny, all made here from simple shapes. And the muck: it comes out of the crop duster in lumps, it falls the way
// something heavy falls, and it stays where it lands. What happens with it all is in story-eye.mjs.
//
// Everything's measured the resort's way (see story-place.mjs): a is metres off the road, b is metres along it towards Warren.
import * as THREE from 'three';
import { Kit } from './fun-props.mjs?v=5';
import { unslim } from './slim.mjs?v=2';
import * as PL from './story-place.mjs?v=5';

const PI = Math.PI, HP = PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), ease = k => k * k * (3 - 2 * k), noise = a => { const s = Math.sin(a * 12.9898) * 43758.5453; return s - Math.floor(s); };
export const MUD = 0x3a2410;
const GOLD = 0xd9a534, WHITE = 0xf7f5ee, SILVER = 0xc6ccd0, mud = new THREE.Color(MUD);

export const TABLE = { a: 48, b: -37, half: 5.1, w: 1.15, h: .77 };
// where each of them sits, and which way they're facing: four down each side
export const SEATS = [-3.75, -1.25, 1.25, 3.75].flatMap(d => [[TABLE.a - 1.02, TABLE.b + d, HP], [TABLE.a + 1.02, TABLE.b + d, -HP]]);
// the board with the plans on it, whoever's talking about it, the flute, the cheque, the fireworks, and the dunny with which way its door looks
export const SPOT = { board: [48, -29.7, PI], crispin: [46.55, -30.5], clip: [49.75, -30.4], flute: [53.6, -33.9], cheque: [51.3, -40.9, -HP - .25], rack: [84, 26, -2.4], loo: [73.5, -31.5, -.85] };

/* ---------- getting it dirty ---------- */
// Things that are coloured by the corner can be made brown a bit at a time, wherever it lands on them. Their corners have to be where they are in the resort
export class Dirt {
  constructor() { this.list = []; }
  add(mesh) { const g = unslim(mesh.geometry); g.computeBoundingBox(); this.list.push({ g, box: g.boundingBox, was: g.attributes.color.array.slice() }); return mesh; }
  // at a, b, that far out from there, k: how thick it is in the middle
  land(a, b, r, k = .9) {
    for (const { g, box } of this.list) {
      if (a < box.min.x - r || a > box.max.x + r || b < box.min.z - r || b > box.max.z + r) continue; const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array;
      for (let i = 0; i < P.length; i += 3) { const d = Math.hypot(P[i] - a, P[i + 2] - b) / r; if (d > 1) continue; const q = k * (1 - d * d) * (.45 + .55 * Math.abs(Math.sin(P[i] * 7.3 + P[i + 2] * 5.1 + P[i + 1] * 9))) * (.55 + .45 * Math.abs(N[i + 1])); C[i] += (mud.r - C[i]) * q; C[i + 1] += (mud.g - C[i + 1]) * q; C[i + 2] += (mud.b - C[i + 2]) * q; }
      g.attributes.color.needsUpdate = true;
    }
  }
  clean() { for (const { g, was } of this.list) { g.attributes.color.array.set(was); g.attributes.color.needsUpdate = true; } }
}
// the same for something that moves about: all over it, in blotches. from: how it looked to begin with
export function grub(mesh, k) { mesh.traverse(m => { if (!m.isMesh || !m.geometry.attributes.color || m.userData.clean) return; const c = unslim(m.geometry).attributes.color, A = m.userData.was ||= c.array.slice(), P = m.geometry.attributes.position.array, C = c.array; for (let i = 0; i < C.length; i += 3) { const n = .5 + .5 * Math.sin(P[i] * 6.1 + P[i + 1] * 4.7) * Math.sin(P[i + 2] * 5.3 + P[i + 1] * 7.9 + 1), q = clamp(k * 1.5 - n * .55, 0, .95); C[i] = A[i] + (mud.r - A[i]) * q; C[i + 1] = A[i + 1] + (mud.g - A[i + 1]) * q; C[i + 2] = A[i + 2] + (mud.b - A[i + 2]) * q; } c.needsUpdate = true; }); }

/* ---------- the table ---------- */
const cloth = (k, a, b, w, l, h) => {      // (a white cloth with a fall down every side of it, and plenty of corners so it can get dirty a bit at a time)
  const W = v => WHITE, top = new THREE.PlaneGeometry(w, l, 5, 48).rotateX(-HP); k.add(top, W, a, h, b);
  const fall = (len, n, x, z, q) => { const g = new THREE.PlaneGeometry(len, .46, n, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = .23 - p.getY(i), u = p.getX(i); p.setZ(i, (.02 + .045 * (Math.sin(u * 9) * .6 + Math.sin(u * 15 + 1) * .4)) * y / .46 + y * .06); } g.computeVertexNormals(); k.add(g, v => v.y < -.2 ? 0xe3d3a6 : WHITE, x, h - .23, z, 0, q); };
  fall(l, 60, a + w / 2, b, HP); fall(l, 60, a - w / 2, b, -HP); fall(w, 8, a, b + l / 2, 0); fall(w, 8, a, b - l / 2, PI);
};
const glass = (k, a, y, b, full = true) => k.tube(.03, .006, 0xe6eef0, a, y + .003, b, 0, 0, 0, 6).tube(.005, .09, 0xe6eef0, a, y + .05, b, 0, 0, 0, 3).tube(.012, .1, full ? 0xe9cd7a : 0xdfe9ec, a, y + .145, b, 0, 0, 0, 6, .027).tube(.027, .03, 0xe6eef0, a, y + .208, b, 0, 0, 0, 6, .029);
function food(k) {
  const { a: A, b: B, h: H } = TABLE;
  for (const [a, b, q] of SEATS) {      // a plate, a napkin, a knife and a fork, two glasses, and a card with their name on it
    const s = Math.sign(a - A), x = A + s * .36; k.tube(.145, .012, WHITE, x, H + .008, b, 0, 0, 0, 14, .15).tube(.148, .004, GOLD, x, H + .013, b, 0, 0, 0, 14).tube(.118, .006, 0xffffff, x, H + .016, b, 0, 0, 0, 12).box(.1, .012, .17, 0x1d4a38, x, H + .008, b - s * .25).box(.19, .006, .016, SILVER, x, H + .006, b + s * .19).box(.19, .006, .016, SILVER, x, H + .006, b + s * .225); glass(k, x - s * .2, H, b + s * .13); glass(k, x - s * .25, H, b + s * .05, false);
    for (let i = 0; i < 5; i++) { const t = i * 1.257; k.ball(.027, 0x8c8880, x + Math.cos(t) * .07, H + .024, b + Math.sin(t) * .07, 1.25, .45, .9, 5).ball(.016, 0xd9d6cc, x + Math.cos(t) * .07, H + .033, b + Math.sin(t) * .07, 1.2, .5, .9, 4); } k.ball(.02, 0xf2d93c, x, H + .03, b, 1, .8, 1, 7);
  }
  // oysters on ice, one lobster each end, a cheese with a slice out of it, and a bit of a garden down the middle
  for (const d of [-2.5, 2.5]) { k.tube(.3, .03, SILVER, A, H + .02, B + d, 0, 0, 0, 24, .33).tube(.28, .03, 0xdcecf2, A, H + .045, B + d, 0, 0, 0, 20, .24); for (let i = 0; i < 12; i++) { const t = i / 12 * 2 * PI; k.ball(.042, 0x7d7a72, A + Math.cos(t) * .21, H + .07, B + d + Math.sin(t) * .21, 1.3, .4, .85, 6).ball(.026, 0xded9cd, A + Math.cos(t) * .21, H + .084, B + d + Math.sin(t) * .21, 1.2, .45, .85, 5); } }
  for (const d of [-4.5, 4.45]) { const R = 0xd2391c; k.tube(.26, .02, SILVER, A, H + .015, B + d, 0, 0, 0, 22); for (let i = 0; i < 6; i++) k.ball(.062 - i * .005, R, A, H + .07, B + d - .02 - i * .055, 1, .8, .9, 9); k.ball(.075, R, A, H + .08, B + d + .1, 1, .8, 1.5, 10); for (const s of [-1, 1]) { k.tube(.014, .2, R, A + s * .1, H + .08, B + d + .2, HP, 0, s * .7, 6).ball(.05, R, A + s * .17, H + .08, B + d + .29, .75, .5, 1.4, 8).tube(.003, .34, R, A + s * .05, H + .12, B + d + .3, 1.2, 0, s * .3, 4); for (let i = 0; i < 4; i++) k.tube(.007, .13, R, A + s * .1, H + .05, B + d + .1 - i * .05, 0, 0, s * 1.1, 4); } }
  k.tube(.19, .11, 0xe8b93a, A, H + .075, B + 1.55, 0, .3, 0, 20).tube(.192, .1, 0xc8641e, A, H + .075, B + 1.55, 0, .3, 0, 20, .191).tube(.24, .016, 0x94693e, A, H + .012, B + 1.55, 0, 0, 0, 20); for (let i = 0; i < 4; i++) k.ball(.05, 0x5f2a52, A + .12 - i * .07, H + .05, B + 1.22 + (i % 2) * .05, 1, 1, 1, 7); k.ball(.09, 0xb9803c, A, H + .05, B - .95, .8, .6, 1.9, 9).ball(.09, 0xc28b45, A + .1, H + .05, B - .85, .8, .6, 1.7, 9);
  for (const d of [-3.3, 3.25]) { k.tube(.05, .02, GOLD, A, H + .01, B + d, 0, 0, 0, 12, .03).tube(.011, .42, GOLD, A, H + .22, B + d, 0, 0, 0, 8); for (const s of [-1, 0, 1]) k.tube(.007, .2, GOLD, A, H + .36 + (s ? 0 : .04), B + d + s * .08, s * 1.1, 0, 0, 6).tube(.011, .16, 0xfbf6e6, A, H + .5 + (s ? -.03 : .05), B + d + s * .16, 0, 0, 0, 7).ball(.012, 0xffb638, A, H + .6 + (s ? -.03 : .05), B + d + s * .16, .8, 1.8, .8, 6); }
  for (const d of [-.55, .6]) for (let i = 0; i < 9; i++) { const t = i * 2.4, r = .05 + .012 * i; k.ball(.04, [0xe7a7bd, 0xf4f0e6, 0xd96f8e][i % 3], A + Math.cos(t) * r, H + .12 + (i % 3) * .03, B + d + Math.sin(t) * r, 1, .8, 1, 7); }
  // champagne, in a tower
  for (let t = 0, y = H; t < 4; t++) { const n = 4 - t; for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) glass(k, A + (i - (n - 1) / 3) * .075, y, B - 1.75 + (j + i / 2 - (n - 1) / 2) * .085); y += .222; }
}
function gear(k) {
  // the board the plans are on, on three legs; and a golf umbrella, stuck in the grass over whoever's got the flute
  { const [a, b, q] = SPOT.board, M = PL_put(a, 1.42, b, q, -.12); k.add(new THREE.BoxGeometry(1.9, 1.3, .04).applyMatrix4(M), 0x94693e, 0, 0, 0); for (const s of [-1, 1]) k.tube(.022, 2.1, 0x94693e, a - s * .62, 1.0, b - .02, .09, 0, s * .1, 7); k.tube(.022, 2, 0x94693e, a, .95, b + .42, -.36, 0, 0, 7).box(1.5, .05, .1, 0x94693e, a, .78, b - .09); }
  { const [a, b] = SPOT.flute, n = 8, r = 1.32, y = 2.72; k.tube(.017, 2.8, 0x2b2f33, a + .34, 1.4, b + .1, 0, 0, 0, 8).tube(.02, .1, GOLD, a + .34, 2.84, b + .1, 0, 0, 0, 8, .005); for (let i = 0; i < n; i++) { const t0 = i / n * 2 * PI, t1 = (i + 1) / n * 2 * PI, g = new THREE.BufferGeometry(), P = []; for (const [u0, u1] of [[0, .5], [.5, 1]]) { const p = (t, u) => [Math.cos(t) * r * u, -.44 * u * u, Math.sin(t) * r * u]; P.push(...p(t0, u0), ...p(t1, u1), ...p(t0, u1), ...p(t0, u0), ...p(t1, u0), ...p(t1, u1)); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); k.add(g, i % 2 ? 0x1d4a38 : WHITE, a + .34, y, b + .1); } }
}
const PL_put = (a, y, b, q = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(a, y, b), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, q, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));

// a swan, made of ice. It's only got the head on for now
function swan() {
  const I = v => v.y > .2 ? 0xeaf7fd : 0xbfe2f0, k = new Kit(), { a, b, h } = TABLE, y = h + .05; k.tube(.36, .02, SILVER, a, h + .012, b, 0, 0, 0, 24, .4); k.ball(.24, I, a, y + .15, b, .92, .72, 1.5, 16).ball(.13, I, a, y + .24, b - .33, .7, .55, 1.2, 10);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.ball(.2 - i * .018, I, a + s * (.17 + i * .012), y + .2 + i * .035, b - .05 - i * .07, .22, .78, 1.15, 10);
  let p = [0, .24, .27]; const N = [[0, .36, .36], [0, .48, .385], [0, .6, .35], [0, .72, .285], [0, .82, .26]]; N.forEach((q, i) => { const d = Math.hypot(q[1] - p[1], q[2] - p[2]); k.tube(.062 - i * .005, d * 1.25, I, a, y + (p[1] + q[1]) / 2, b + (p[2] + q[2]) / 2, Math.atan2(q[2] - p[2], q[1] - p[1]), 0, 0, 10, .057 - i * .005); p = q; });
  const m = new Kit(); m.ball(.07, I, 0, .05, .03, .85, .85, 1.25, 12).tube(.032, .13, 0xffe0a8, 0, .035, .15, HP, 0, 0, 8, .008); return { body: k, head: m, at: [a, y + .84, b + .262] };
}
// eight gold chairs, all in the one go, that can go over one at a time
class Chairs {
  constructor(G, root) {
    const k = new Kit(), g = 0xcf9f3a; k.box(.43, .05, .42, WHITE, 0, .455, 0).box(.45, .03, .44, g, 0, .425, 0); for (const s of [-1, 1]) for (const t of [-1, 1]) k.tube(.014, t < 0 ? .96 : .42, g, s * .195, t < 0 ? .48 : .21, t * .19, 0, 0, 0, 7); k.box(.42, .05, .025, g, 0, .93, -.19).box(.42, .03, .02, g, 0, .6, -.19); for (const s of [-1, 0, 1]) k.box(.026, .3, .016, g, s * .1, .76, -.19);
    this.m = new THREE.InstancedMesh(k.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), SEATS.length); this.m.castShadow = true; this.m.frustumCulled = false; root.add(this.m); this.list = SEATS.map(([a, b, q]) => ({ a: a + Math.sin(q) * -.02, b, q, y: 0, tip: 0, to: 0, v: 0, k: 0 })); this.c = new THREE.Color(); this.list.forEach((c, i) => this.draw(c, i));
  }
  draw(c, i) { M4.compose(V1.set(c.a, c.y + Math.sin(Math.abs(c.tip)) * .2, c.b), Q1.setFromEuler(E1.set(-c.tip, c.q, 0, 'YXZ')), ONE); this.m.setMatrixAt(i, M4); this.m.setColorAt(i, this.c.setHex(0xffffff).lerp(mud, c.k)); this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true; }
  // over it goes, backwards
  over(i, v = 1) { const c = this.list[i]; if (c.to) return; c.to = HP * .97; c.v = v; }
  dirty(a, b, r, k) { this.list.forEach((c, i) => { if (Math.hypot(c.a - a, c.b - b) < r && c.k < k) { c.k = k; this.draw(c, i); } }); }
  step(dt) { this.list.forEach((c, i) => { if (c.tip >= c.to) return; c.v += 9 * dt; c.tip = Math.min(c.to, c.tip + c.v * dt); c.a -= Math.sin(c.q) * dt * .7; c.b -= Math.cos(c.q) * dt * .7; this.draw(c, i); }); }
}

/* ---------- the cheque, and what it says on the fireworks ---------- */
const CHEQUE = [0, 0, 1024, 448], CHEESE = [0, 448, 1024, 64];
function paper(half) {
  const c = document.createElement('canvas'), k = half ? .5 : 1; c.width = 1024 * k; c.height = 512 * k; const x = c.getContext('2d'); x.scale(k, k); const posh = 'Georgia, "Times New Roman", serif', hand = '"Segoe Script", "Bradley Hand", "Snell Roundhand", cursive', T = (t, px, py, s, col, font = posh, al = 'left', w = 900) => { x.fillStyle = col; x.textAlign = al; x.textBaseline = 'alphabetic'; x.font = `${font === hand ? '' : 'italic 700 '}${s}px ${font}`; const m = x.measureText(t).width; if (m > w) x.font = x.font.replace(s + 'px', Math.floor(s * w / m) + 'px'); x.fillText(t, px, py); }, L = (x0, y0, x1) => { x.strokeStyle = '#2b5a48'; x.lineWidth = 2; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y0); x.stroke(); };
  x.fillStyle = '#e8f2e4'; x.fillRect(0, 0, 1024, 448); x.strokeStyle = '#bfdcc4'; x.lineWidth = 1.5; for (let i = 0; i < 26; i++) { x.beginPath(); for (let u = 0; u <= 1024; u += 16) x.lineTo(u, 20 + i * 17 + Math.sin(u * .022 + i * .6) * 16); x.stroke(); } x.strokeStyle = '#1d4a38'; x.lineWidth = 10; x.strokeRect(14, 14, 996, 420); x.lineWidth = 3; x.strokeRect(27, 27, 970, 394);
  T('The Bank of Far Too Much', 56, 92, 46, '#1d4a38', posh, 'left', 560); T('No. 000001', 968, 84, 28, '#1d4a38', posh, 'right'); T('Pay', 56, 176, 32, '#1d4a38'); T('Crispin', 150, 172, 52, '#20305e', hand); L(126, 186, 968); T('the sum of', 56, 250, 32, '#1d4a38'); T('Ten million dollars', 232, 246, 50, '#20305e', hand, 'left', 420); L(216, 260, 660); x.fillStyle = '#fffdf2'; x.fillRect(690, 208, 280, 66); x.strokeStyle = '#1d4a38'; x.lineWidth = 3; x.strokeRect(690, 208, 280, 66); T('$10,000,000', 830, 256, 42, '#20305e', posh, 'center', 262);
  T('For', 56, 364, 30, '#1d4a38'); T('golf', 122, 360, 46, '#20305e', hand); L(110, 372, 420); L(600, 372, 968); x.strokeStyle = '#20305e'; x.lineWidth = 5; x.lineJoin = x.lineCap = 'round'; x.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60; x.lineTo(630 + t * 290, 346 + Math.sin(t * 34) * 24 * (1 - t) - t * 14); } x.stroke(); T('Signed', 604, 402, 22, '#1d4a38');
  x.fillStyle = '#c8321f'; x.fillRect(0, 448, 1024, 64); T('FOR THE CHEESE COURSE', 512, 496, 46, '#fff6dc', posh, 'center', 960); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const sheet = ([X, Y, W, H], w, h, n = 1, m = 1) => { const g = new THREE.PlaneGeometry(w, h, n, m), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (X + u.getX(i) * W) / 1024, 1 - (Y + (1 - u.getY(i)) * H) / 512); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(u.count * 3).fill(1), 3)); return g; };

/* ---------- the lot, set out ready ---------- */
const M4 = new THREE.Matrix4(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), E1 = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1), S1 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export class Lunch {
  constructor(G) {
    this.G = G; const root = this.root = new THREE.Group(); root.position.set(PL.PLACE.x, PL.PLACE.y, PL.PLACE.z); root.rotation.y = PL.PLACE.yaw; root.updateMatrixWorld(true); this.own = []; const own = m => { this.own.push(m); return m; };
    this.dirt = new Dirt(); { const k = new Kit(); cloth(k, TABLE.a, TABLE.b, TABLE.w, TABLE.half * 2, TABLE.h); food(k); gear(k); this.table = this.dirt.add(k.mesh()); root.add(this.table); }
    { const s = swan(), ice = own(new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: .84, shininess: 110, specular: 0x8fb9c9, emissive: 0x1b3a46 })); this.swan = this.dirt.add(s.body.mesh(true, ice)); this.swanHead = s.head.mesh(true, ice); this.swanHead.position.set(...s.at); root.add(this.swan, this.swanHead); }
    this.chairs = new Chairs(G, root); own(this.chairs.m.material); this.plans = G.GOLF.place.pictures([{ id: 'plan', w: 1.8, h: 1.2, m: PL_put(SPOT.board[0], 1.42, SPOT.board[1], SPOT.board[2], -.12).multiply(PL_put(0, 0, .026)) }]); this.plans.userData.clean = true; root.add(this.plans);
    // (what it's drawn on is kept as well. A phone packs a picture up small once it's been left alone for a bit, and lets go of that, and there's more to be drawn on it: see spoil)
    const pic = this.map = own(paper(G.lite)); this.sheet = pic.image; const ink = own(new THREE.MeshLambertMaterial({ map: pic, vertexColors: true }));
    // the cheque's stood on the ground on its own two feet, facing +z
    { const c = this.cheque = new THREE.Group(), k = new Kit().box(2.66, 1.2, .03, WHITE, 0, .78, -.02).box(.06, .26, .46, 0x94693e, -.9, .13, 0).box(.06, .26, .46, 0x94693e, .9, .13, 0), f = new THREE.Mesh(sheet(CHEQUE, 2.6, 1.14, 22, 10), ink); f.position.set(0, .78, .002); f.castShadow = true; c.add(k.mesh(), f); root.add(c); this.place(c, SPOT.cheque); }
    this.rack = this.fireworks(ink); this.place(this.rack, SPOT.rack); root.add(this.rack); this.loo = this.throne(); this.place(this.loo, SPOT.loo); root.add(this.loo); this.over = 0; this.sunk = 0; G.prop(root);
  }
  place(o, [a, b, q = 0]) { o.position.set(a, 0, b); o.rotation.set(0, q, 0); }
  // rockets for when the cheese comes out: a row of them leaning on a rail, tubes behind, and the sign. Faces +z
  fireworks(ink) {
    const g = new THREE.Group(), k = new Kit(), W = 0x94693e; k.box(3, .1, .9, W, 0, .3, 0).box(.1, .3, .9, W, -1.4, .15, 0).box(.1, .3, .9, W, 1.4, .15, 0).box(3, .07, .07, W, 0, 1.15, -.12).box(.07, .9, .07, W, -1.45, .75, -.12).box(.07, .9, .07, W, 1.45, .75, -.12); const C = [0xd8322a, 0x2f6fd0, 0xf0b429, 0x3aa356, 0x9a4bc0];
    for (let i = 0; i < 11; i++) { const x = -1.25 + i * .25, c = C[i % 5]; k.tube(.008, 1.5, 0xd8c08c, x, 1.02, .1 - .0, -.2, 0, 0, 5).tube(.05, .36, c, x, 1.62, -.03, -.2, 0, 0, 10).tube(.052, .05, 0xf7f5ee, x, 1.55, -.015, -.2, 0, 0, 10).tube(.055, .13, c, x, 1.86, -.08, -.2, 0, 0, 10, .002); } for (let i = 0; i < 10; i++) k.tube(.075, .46, i % 2 ? 0x22262a : 0x3a4045, -1.2 + i * .265, .58, -.3, .06, 0, 0, 10); k.box(.34, .26, .24, 0x22262a, 1.1, .48, .3).ball(.05, 0xe5352b, 1.1, .63, .3, 1, .6, 1, 8);
    const s = new THREE.Mesh(sheet(CHEESE, 2.6, .2), ink); s.position.set(0, .47, .455); g.add(k.mesh(), s); return g;
  }
  // somewhere to sit for people who own a yacht. The hinge it goes over on is the bottom of its back, so inside it's all stood forward of that. Faces +z
  throne() {
    const g = new THREE.Group(), body = this.looBody = new THREE.Group(), k = new Kit(), W = WHITE, D = 0x1d4a38; body.position.z = -.66; g.add(body); k.box(1.3, .1, 1.3, 0xddd8cb, 0, .05, .66).box(1.2, 2.15, 1.2, W, 0, 1.17, .66).box(1.38, .09, 1.38, GOLD, 0, 2.28, .66).box(1.2, .1, 1.2, W, 0, 2.37, .66); for (const s of [-1, 1]) for (const t of [0, 1]) k.tube(.055, 2.14, 0xfffdf6, s * .6, 1.17, .06 + t * 1.2, 0, 0, 0, 12).ball(.075, GOLD, s * .6, 2.25, .06 + t * 1.2, 1, 1, 1, 10).ball(.075, GOLD, s * .6, .14, .06 + t * 1.2, 1, .7, 1, 10);
    k.box(.82, 1.9, .01, 0x0c0a09, 0, 1.1, 1.262).box(.9, .05, .06, GOLD, 0, 2.08, 1.27).box(.05, 1.95, .06, GOLD, -.43, 1.12, 1.27).box(.05, 1.95, .06, GOLD, .43, 1.12, 1.27); k.tube(.3, .1, GOLD, 0, 2.5, .66, 0, 0, 0, 18, .34); for (let i = 0; i < 8; i++) { const t = i / 8 * 2 * PI; k.tube(.06, .2, GOLD, Math.cos(t) * .31, 2.62, .66 + Math.sin(t) * .31, 0, 0, 0, 6, .004).ball(.03, 0xc8321f, Math.cos(t) * .33, 2.5, .66 + Math.sin(t) * .33, 1, 1, 1, 6); } k.ball(.24, 0x8c2433, 0, 2.58, .66, 1, .8, 1, 12);
    const red = new Kit().box(1, .05, 2.6, 0xa8243a, 0, .055, 1.95).mesh(); red.userData.clean = true; g.add(red); const sign = this.G.GOLF.place.pictures([{ id: 'loo', w: .46, h: .575, m: PL_put(.41, 1.55, .045) }]); sign.userData.clean = true; const door = this.looDoor = new THREE.Group(); door.position.set(-.41, 0, 1.27); door.add(new Kit().box(.82, 1.9, .05, D, .41, 1.1, 0).ball(.035, GOLD, .73, 1.05, .05, 1, 1, 1, 8).box(.14, .05, .02, 0xc8321f, .67, 1.2, .03).mesh(), sign); body.add(k.mesh(), door); return g;
  }
  // over it goes, on its back, into the pond. k: how far over, and sunk: how far under (metres)
  tip(k, sunk = 0) { this.over = k; this.sunk = sunk; this.looBody.rotation.x = -HP * k; this.looBody.position.set(0, .02 - sunk, -.66 - k * .5); }
  // the cheque, with a bucketful of it down the front. It's drawn on, so you can still read round the edges
  spoil() {
    if (this.spoilt) return; this.spoilt = true; const x = this.sheet.getContext('2d'); x.save(); x.beginPath(); x.rect(0, 0, 1024, 448); x.clip();
    [[560, 318, 118], [196, 336, 92], [352, 152, 62], [930, 150, 74], [724, 412, 66], [958, 350, 52], [60, 190, 46]].forEach(([px, py, r], j) => { for (const [k, hex] of [[1, '#3b2410'], [.84, '#573717']]) { x.fillStyle = hex; x.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60 * 2 * PI, q = r * k * (.8 + .12 * Math.sin(t * 5 + j) + .09 * Math.sin(t * 9 + j * 2) + .3 * Math.max(0, Math.sin(t * 7 + j * 3)) ** 7); x.lineTo(px + Math.cos(t) * q, py + Math.sin(t) * q * .86); } x.fill(); for (let i = 0; i < 3; i++) { const u = px + (i - 1) * r * .46, w = r * (.1 + .05 * noise(i + j)) * k, l = r * (.9 + 1.5 * noise(i * 3 + j + 5)); x.fillRect(u - w, py, w * 2, l); x.beginPath(); x.arc(u, py + l, w * 1.35, 0, 7); x.fill(); } } for (let i = 0; i < 9; i++) { const t = noise(i + j * 9) * 2 * PI, d = r * (1.05 + noise(i + 40 + j) * .6); x.beginPath(); x.arc(px + Math.cos(t) * d, py + Math.sin(t) * d, 2 + noise(i + j + 70) * 9, 0, 7); x.fill(); } }); x.restore(); this.map.needsUpdate = true;
  }
  // its door, k: how far open
  door(k) { this.looDoor.rotation.y = -1.95 * k; }
  // give it all back
  clear() { for (const o of this.own) o.dispose(); this.own = []; this.sheet = null; }
}

/* ---------- the muck ----------
   What's poured goes out as bucketfuls, twenty a second. Each one's worked out properly and does something where it lands (hit tells you
   about it); round each of them there's a dozen lumps, for looks, and those land where it does. H(a, b): how high the top of whatever's there is */
let MIST = null;
const blot = half => {      // (one splat, flat on the ground)
  const n = half ? 64 : 128, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.scale(n / 128, n / 128); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i <= 64; i++) { const t = i / 64 * 2 * PI, r = 34 + Math.sin(t * 5 + 1) * 6 + Math.sin(t * 11) * 5 + Math.max(0, Math.sin(t * 7 + 2)) ** 6 * 16; x.lineTo(64 + Math.cos(t) * r, 64 + Math.sin(t) * r); } x.fill(); for (let i = 0; i < 22; i++) { const t = noise(i) * 2 * PI, d = 40 + noise(i + 9) * 20; x.beginPath(); x.arc(64 + Math.cos(t) * d, 64 + Math.sin(t) * d, 1.2 + noise(i + 30) * 4, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const BROWNS = [0x3a2410, 0x4b2f14, 0x5c3c1b, 0x6a4a24, 0x46401a], RATE = 20;
export class Muck {
  constructor(G, mist, H) {
    const lite = this.lite = G.lite; Object.assign(this, { G, H, hit: null, acc: 0, mistT: 0, pails: [], puffs: [], i: 0, si: 0, ri: 0 }); MIST ||= mist;
    const n = this.n = lite ? 260 : 620, rest = this.rest = lite ? 70 : 220, all = n + rest, g = new THREE.SphereGeometry(1, lite ? 6 : 8, lite ? 4 : 6); this.mat = new THREE.MeshLambertMaterial({ emissive: 0x0d0803 }); const m = this.m = new THREE.InstancedMesh(g, this.mat, all); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = false; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.r = new Float32Array(n); this.y = new Float32Array(n); this.life = new Float32Array(n); this.st = new Uint8Array(n); M4.makeScale(0, 0, 0); const c = new THREE.Color(); for (let i = 0; i < all; i++) { m.setMatrixAt(i, M4); m.setColorAt(i, c.setHex(BROWNS[i % 5])); }
    const s = this.sn = lite ? 110 : 260; this.tex = blot(lite); this.flat = new THREE.MeshLambertMaterial({ map: this.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); const f = this.f = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-HP), this.flat, s); f.frustumCulled = false; f.renderOrder = 4; f.receiveShadow = true; for (let i = 0; i < s; i++) { f.setMatrixAt(i, M4); f.setColorAt(i, c.setHex(BROWNS[i % 3])); } f.count = 0; G.prop(m); G.prop(f);
  }
  // a stain on the ground, that big
  stain(x, z, r) { const i = this.si++ % this.sn; this.f.count = Math.min(this.sn, this.si); M4.compose(V1.set(x, this.G.h(x, z) + .05, z), Q1.setFromAxisAngle(UP, Math.random() * 6.3), S1.set(r * rnd(.8, 1.3), 1, r * rnd(.8, 1.3))); this.f.setMatrixAt(i, M4); this.f.instanceMatrix.needsUpdate = true; }
  lump(x, y, z, vx, vy, vz, r, floor, life = 9) { const i = this.i; this.i = (i + 1) % this.n; const a = i * 3; this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.v[a] = vx; this.v[a + 1] = vy; this.v[a + 2] = vz; this.r[i] = r; this.y[i] = floor; this.life[i] = life; this.st[i] = 1; }
  // how high it'll be when it gets down, and how long that takes: from y, going that fast
  fall(x, y, z, vx, vy, vz) { let t = 1, h = 0; for (let i = 0; i < 4; i++) { h = this.top(x + vx * t, z + vz * t); t = (vy + Math.sqrt(Math.max(0, vy * vy + 19.6 * (y - h)))) / 9.8; } return [t, h]; }
  top(x, z) { const [a, b] = PL.local(x, z), h = this.H?.(a, b); return h === undefined || h === null ? this.G.h(x, z) : h; }
  // open: a tankful coming out from there, dt's worth of it, at that speed. wide: how far out along the wings. pow: how much of it gets there (from up high, hardly any)
  pour(dt, at, yaw, v, pow = 1, wide = 3.4) {
    this.acc += dt * RATE; const c = Math.cos(yaw), s = Math.sin(yaw); while (this.acc >= 1) { this.acc--; const k = this.acc / RATE, x = at.x - v.x * k, y = at.y - .9 - v.y * k, z = at.z - v.z * k, vx = v.x * .9, vy = v.y - 3.2, vz = v.z * .9, [t, h] = this.fall(x, y, z, vx, vy, vz), stay = h < this.G.h(x + vx * t, z + vz * t) + 1.2 ? 9 : 1.9; this.pails.push({ x: x + vx * t, z: z + vz * t, y: h, t, pow }); const n = this.lite ? 8 : 17;
      for (let i = 0; i < n; i++) { const w = rnd(-wide, wide), e = rnd(-.9, .9), r = (.07 + Math.random() ** 2.4 * .2) * (.45 + .55 * pow); this.lump(x + c * w + s * e * 1.4, y + rnd(-.5, .4), z - s * w + c * e * 1.4, vx + c * w * .12 + rnd(-.9, .9), vy + rnd(-1.6, 1), vz - s * w * .12 + rnd(-.9, .9), r, h, stay); }
    }
    if ((this.mistT -= dt) <= 0) { this.mistT = this.lite ? .05 : .022; this.puff(at.x + c * rnd(-wide, wide), at.y - rnd(1, 1.8), at.z - s * rnd(-wide, wide), v.x * .6, -7, v.z * .6, rnd(1.6, 2.8), rnd(.7, 1.15)); }
  }
  // the brown fog that comes down with it, and what goes up when it lands
  puff(x, y, z, vx, vy, vz, size, life, k = .62, hex = BROWNS[1 + Math.floor(Math.random() * 3)]) { if (!MIST || this.puffs.length > (this.lite ? 26 : 70)) return; const s = this.G.bangs.puff(MIST); s.material.rotation = Math.random() * 6; s.material.color.setHex(hex); s.material.opacity = 0; s.position.set(x, y, z); this.puffs.push({ s, t: 0, life, size, vx, vy, vz, k }); }
  // one that's landed: lumps jump out of it, and it leaves a mark
  burst(x, y, z, pow = 1) {
    const n = Math.round((this.lite ? 3 : 7) * pow); for (let i = 0; i < n; i++) { const t = Math.random() * 6.3, v = rnd(1.2, 4.6); this.lump(x + Math.cos(t) * rnd(0, 2), y + .1, z + Math.sin(t) * rnd(0, 2), Math.cos(t) * v, rnd(1.8, 5), Math.sin(t) * v, rnd(.05, .15), y, rnd(.5, 1)); }
    if (pow > .3) this.puff(x + rnd(-1.5, 1.5), y + .5, z + rnd(-1.5, 1.5), rnd(-1, 1), rnd(.8, 2), rnd(-1, 1), rnd(1.8, 3.2), rnd(.5, .9), .42); const g = this.G.h(x, z); if (y < g + .2) { this.stain(x + rnd(-1.5, 1.5), z + rnd(-1.5, 1.5), rnd(2, 4.2)); if (!this.lite) this.stain(x + rnd(-3, 3), z + rnd(-3, 3), rnd(.9, 2)); }
  }
  step(dt) {
    for (let i = this.pails.length - 1; i >= 0; i--) { const p = this.pails[i]; if ((p.t -= dt) > 0) continue; this.pails.splice(i, 1); p.y = this.top(p.x, p.z); this.burst(p.x, p.y, p.z, p.pow); const [a, b] = PL.local(p.x, p.z); this.hit?.(p, a, b); }
    const { p, v, r, y, life, st, m } = this, eye = this.G.camera.position; let any = false; for (let i = 0; i < this.n; i++) {
      if (!st[i]) continue; any = true; const a = i * 3; if ((life[i] -= dt) <= 0) { st[i] = 0; M4.makeScale(0, 0, 0); m.setMatrixAt(i, M4); continue; } v[a + 1] -= 9.8 * dt; p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt;
      // (down: some of it stays there in a dollop. If what it was going to land on stops short of here, it's got further to go)
      if (v[a + 1] < 0 && p[a + 1] < y[i] + r[i] * .3) { if (life[i] > 2 && i % 3 === 0) { const h = this.top(p[a], p[a + 2]); if (h < y[i] - .08) { y[i] = h; continue; } M4.compose(V1.set(p[a], h + r[i] * .1, p[a + 2]), Q1.setFromAxisAngle(UP, i), S1.set(r[i] * 1.35, r[i] * .42, r[i] * 1.12)); m.setMatrixAt(this.n + this.ri++ % this.rest, M4); } st[i] = 0; M4.makeScale(0, 0, 0); m.setMatrixAt(i, M4); continue; }
      const sp = Math.hypot(v[a], v[a + 1], v[a + 2]); Q1.setFromUnitVectors(UP, V2.set(v[a] / sp, v[a + 1] / sp, v[a + 2] / sp)); const k = Math.min(.55, sp * .03), q = r[i] * Math.min(1, Math.max(.12, (V1.set(p[a], p[a + 1], p[a + 2]).distanceTo(eye) - 1.2) / 6)); M4.compose(V1, Q1, S1.set(q * (1 - k * .25), q * (1 + k), q * (1 - k * .25)));      // (smaller the closer they get to your face: they’re the size of a plate)
       m.setMatrixAt(i, M4);
    } if (any) m.instanceMatrix.needsUpdate = true;
    for (let i = this.puffs.length - 1; i >= 0; i--) { const q = this.puffs[i], u = (q.t += dt) / q.life; if (u >= 1) { this.G.bangs.gone(q.s); this.puffs.splice(i, 1); continue; } q.s.position.x += q.vx * dt; q.s.position.y += q.vy * dt; q.s.position.z += q.vz * dt; q.s.scale.setScalar(q.size * (.5 + u * .9)); q.s.material.opacity = q.k * Math.min(1, u * 6) * (1 - u); }
  }
  // lumps left lying about are swept up (rest: leave those, and only stop what's in the air)
  clean() { this.pails.length = 0; M4.makeScale(0, 0, 0); for (let i = 0; i < this.n + this.rest; i++) { if (i < this.n) this.st[i] = 0; this.m.setMatrixAt(i, M4); } this.m.instanceMatrix.needsUpdate = true; this.si = this.ri = this.f.count = 0; }
  clear() { for (const q of this.puffs) this.G.bangs.gone(q.s); this.puffs = []; this.m.dispose(); this.f.dispose(); this.mat.dispose(); this.flat.dispose(); this.tex.dispose(); }
}

/* ---------- fireworks ---------- */
// What comes out of one when it goes off: a ball of coloured stars that spread, slow down and drop
export class Stars {
  constructor(G) { this.G = G; const n = this.n = G.lite ? 560 : 1500, g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3).fill(-1e4); this.c = new Float32Array(n * 3); this.b = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.t = new Float32Array(n); this.l = new Float32Array(n).fill(1); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3).setUsage(THREE.DynamicDrawUsage)); const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 32; const w = x.createRadialGradient(16, 16, 0, 16, 16, 16); for (const [k, h] of [[0, '#fff'], [.38, '#fffd'], [.6, '#fff5'], [1, '#fff0']]) w.addColorStop(k, h); x.fillStyle = w; x.fillRect(0, 0, 32, 32); this.tex = new THREE.CanvasTexture(c); this.mat = new THREE.PointsMaterial({ map: this.tex, size: G.lite ? .95 : .8, vertexColors: true, transparent: true, depthWrite: false }); this.m = new THREE.Points(g, this.mat); this.m.frustumCulled = false; this.m.visible = false; this.i = 0; this.on = 0; G.prop(this.m); this.col = new THREE.Color(); }
  one(x, y, z, vx, vy, vz, hex, life) { const i = this.i, a = i * 3; this.i = (i + 1) % this.n; this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.v[a] = vx; this.v[a + 1] = vy; this.v[a + 2] = vz; this.col.setHex(hex); this.b[a] = this.col.r; this.b[a + 1] = this.col.g; this.b[a + 2] = this.col.b; this.t[i] = this.l[i] = life; this.on = Math.max(this.on, life); }
  burst(x, y, z, hex, n = this.G.lite ? 42 : 90, v = 15) { const low = y < this.G.h(x, z) + 3.5; for (let i = 0; i < n; i++) { let u = Math.random() * 2 - 1; if (low) u = Math.abs(u); const t = Math.random() * 6.3, r = Math.sqrt(1 - u * u), k = v * (.75 + Math.random() * .3); this.one(x, y, z, Math.cos(t) * r * k, u * k, Math.sin(t) * r * k, i % 5 ? hex : 0xfff4cf, rnd(.7, 1.25)); } }
  step(dt) {
    if (this.on <= 0) return; this.on -= dt; const e = Math.exp(-2.4 * dt); this.m.visible = this.on > 0; for (let i = 0; i < this.n; i++) { if (this.t[i] <= 0) continue; const a = i * 3; if ((this.t[i] -= dt) <= 0) { this.p[a + 1] = -1e4; continue; } this.v[a] *= e; this.v[a + 1] = this.v[a + 1] * e - 5 * dt; this.v[a + 2] *= e; this.p[a] += this.v[a] * dt; this.p[a + 1] += this.v[a + 1] * dt; this.p[a + 2] += this.v[a + 2] * dt; const k = Math.min(1, this.t[i] / this.l[i] * 1.6); this.c[a] = this.b[a] * k; this.c[a + 1] = this.b[a + 1] * k; this.c[a + 2] = this.b[a + 2] * k; }
    this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true;
  }
  clear() { this.mat.dispose(); this.tex.dispose(); }
}
export const COLOURS = [0xff3b30, 0x2f8bff, 0xffc53a, 0x35d06a, 0xc05bff, 0xff6fae];
// one of them on its stick, to go up (or sideways). Points along +z
export function rocket(i) { const c = [0xd8322a, 0x2f6fd0, 0xf0b429, 0x3aa356, 0x9a4bc0][i % 5]; return new Kit().tube(.008, 1.5, 0xd8c08c, 0, 0, -.55, HP, 0, 0, 5).tube(.06, .36, c, 0, 0, .1, HP, 0, 0, 9).tube(.066, .14, c, 0, 0, .35, HP, 0, 0, 9, .002).mesh(false); }
// where the next lot's going to land: a thin white ring, and it goes red when that's somewhere worth landing
export function sight(G) {
  const k = [], ring = (r0, r1, n, a0 = 0, a1 = 2 * PI) => k.push(new THREE.RingGeometry(r0, r1, n, 1, a0, a1)); ring(3.1, 3.3, 48); for (let i = 0; i < 4; i++) ring(3.3, 4.3, 2, i * HP - .035, .07); ring(0, .2, 14); const P = [], I = []; for (const g of k) { const o = P.length / 3; P.push(...g.attributes.position.array); for (const i of g.index.array) I.push(i + o); g.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.rotateX(-HP);
  const m = G.prop(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide }))); m.renderOrder = 30; m.visible = false; return m;
}
