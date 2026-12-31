// The bits and pieces the games are played with: signs, the tin can rails, the bin and the bowling machine, the rod, the fish, the old
// wrecks and the painted marks on the ground. Everything's made here from simple shapes, coloured by the corner, so a whole prop is
// one mesh and one draw. +z is the way each of them faces.
import * as THREE from 'three';
import { ICONS } from './fun.mjs?v=4';

const PAINT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), N3 = new THREE.Matrix3(), V = new THREE.Vector3(), C = new THREE.Color();

// Shapes stuck together into one. The colour can be a number, or a function of where each corner is.
export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal; M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)); N3.getNormalMatrix(M); if (typeof color === 'number') C.set(color);
    for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); if (typeof color !== 'number') C.set(color(V)); V.applyMatrix4(M); this.p.push(V.x, V.y, V.z); V.fromBufferAttribute(n, i).applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z); this.c.push(C.r, C.g, C.b); }
    return this;
  }
  box(w, h, d, color, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
  tube(r, l, color, x, y, z, rx, ry, rz, n = 12, r2 = r) { return this.add(new THREE.CylinderGeometry(r2, r, l, n), color, x, y, z, rx, ry, rz); }
  ball(r, color, x, y, z, sx = 1, sy = 1, sz = 1, n = 12) { return this.add(new THREE.SphereGeometry(r, n, Math.max(6, n >> 1)), color, x, y, z, 0, 0, 0, sx, sy, sz); }
  // (the lists it was made from are let go of: asked again, it hands out a copy)
  geometry() { if (this.made) return this.made.clone(); const g = this.made = new THREE.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); this.p = this.n = this.c = null; g.computeBoundingSphere(); return g; }
  mesh(shadow = true, mat = PAINT) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = shadow; m.receiveShadow = shadow; return m; }
}
const rng = seed => () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;

/* ---------- the signs: one picture for the lot of them ----------
   list: [{ id, name, icon }]. The first one's the big board by the dunny. Distance markers for the big jump are in the same picture. */
const FAR = [40, 60, 80, 100];
export function makeSigns(list, half) {
  const k = half ? .5 : 1, W = 1024, rows = Math.ceil((list.length - 1) / 4), H = 256 + rows * 128, c = document.createElement('canvas'); c.width = W * k; c.height = H * k;
  const x = c.getContext('2d'); x.scale(k, k); const FONT = 'Barlow, Impact, sans-serif', at = {};
  const pic = (name, px, py, s, col) => { x.save(); x.translate(px, py); x.scale(s / 24, s / 24); x.strokeStyle = col; x.lineWidth = 2.2; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(ICONS[name])); x.restore(); };
  const board = (px, py, w, h) => { x.fillStyle = '#12191e'; x.fillRect(px, py, w, h); x.strokeStyle = '#ffcb48'; x.lineWidth = h > 200 ? 9 : 5; x.strokeRect(px + 8, py + 8, w - 16, h - 16); };
  const fit = (t, size, w) => { x.font = `italic 800 ${size}px ${FONT}`; const m = x.measureText(t).width; if (m > w) x.font = `italic 800 ${Math.floor(size * w / m)}px ${FONT}`; };
  const words = (t, w) => { const a = t.split(' '), lines = []; let l = ''; for (const s of a) { const q = l ? l + ' ' + s : s; if (l && x.measureText(q).width > w) { lines.push(l); l = s; } else l = q; } lines.push(l); return lines; };
  list.forEach((s, i) => {
    const big = i === 0, px = big ? 0 : (i - 1) % 4 * 256, py = big ? 0 : 256 + Math.floor((i - 1) / 4) * 128, w = big ? 512 : 256, h = big ? 256 : 128; board(px, py, w, h); x.textBaseline = 'middle'; at[s.id] = [px / W, py / H, w / W, h / H];
    if (big) { x.fillStyle = '#ffcb48'; x.textAlign = 'center'; fit(s.name.toUpperCase(), 84, w - 60); x.fillText(s.name.toUpperCase(), px + w / 2, py + 84); x.fillStyle = '#fff'; fit(s.line, 40, w - 70); x.fillText(s.line, px + w / 2, py + 146); ['skid', 'can', 'bat', 'fish', 'target', 'crush'].forEach((n, j) => pic(n, px + 58 + j * 68, py + 182, 46, '#ffcb48')); return; }
    pic(s.icon, px + 22, py + 34, 60, '#ffcb48'); x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = `italic 800 38px ${FONT}`; const L = words(s.name.toUpperCase(), 144); const wide = Math.max(...L.map(t => x.measureText(t).width)); if (wide > 146) x.font = `italic 800 ${Math.floor(38 * 146 / wide)}px ${FONT}`; L.forEach((t, j) => x.fillText(t, px + 94, py + 66 + (j - (L.length - 1) / 2) * 36));
  });
  FAR.forEach((d, i) => { const px = 512 + i * 128, py = 0; x.fillStyle = '#f4f1e6'; x.fillRect(px, py, 128, 128); x.fillStyle = '#c8321f'; x.fillRect(px, py + 104, 128, 24); x.fillStyle = '#12191e'; x.textAlign = 'center'; x.textBaseline = 'middle'; fit(d + ' m', 58, 108); x.fillText(d + ' m', px + 64, py + 54); at['m' + d] = [px / W, py / H, 128 / W, 128 / H]; });
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const mat = new THREE.MeshLambertMaterial({ map });
  // a board with that picture on both sides, w by h metres, its bottom edge up metres off the ground, on two star pickets
  // list: [{ id, w, h, up, x, y, z, yaw }]. up: how far off the ground the bottom of it is.
  const stand = list => {
    const kit = new Kit(), pos = [], nor = [], uv = [], idx = [];
    for (const { id, w, h, up, x: X, y: Y, z: Z, yaw } of list) {
      const s = Math.sin(yaw), q = Math.cos(yaw), at2 = (a, b) => [X + a * q + b * s, Z - a * s + b * q], bit = (bw, bh, bd, col, a, y, b) => { const [px, pz] = at2(a, b); kit.box(bw, bh, bd, col, px, Y + y, pz, 0, yaw); };
      for (const e of [-1, 1]) bit(.05, up + h + .12, .05, 0x5d6468, e * w * .36, (up + h + .12) / 2 - .06, 0); bit(w + .06, h + .06, .03, 0x3a4145, 0, up + h / 2, .045);
      const [u, v, du, dv] = at[id]; for (const f of [1, -1]) { const n = pos.length / 3; for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const [px, pz] = at2(a * f * w / 2, f > 0 ? .064 : .026); pos.push(px, Y + up + b * h, pz); nor.push(s * f, 0, q * f); uv.push(u + (a + 1) / 2 * du, 1 - (v + (1 - b) * dv)); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const all = new THREE.Group(); all.add(kit.mesh(), new THREE.Mesh(g, mat)); return all;
  };
  return { stand, FAR, map };
}

/* ---------- tin cans ---------- */
export const CAN_R = .1, CAN_H = .235;
export function canRails(rails) {
  const k = new Kit(), post = 0x6d5a45, wood = 0x8b7357, wood2 = 0x79644c;
  for (const R of rails) { const w = Math.abs(R.at[0]) * 2 + .7, n = 3; for (let i = 0; i < n; i++) k.tube(.07, R.up + .1, post, -w / 2 + .25 + i * (w - .5) / (n - 1), (R.up - .12) / 2, R.out, 0, 0, 0, 8); k.box(w, .05, .26, R === rails[0] ? wood : wood2, 0, R.up - .026, R.out); }
  k.tube(.29, .86, 0x35586b, 3.9, .43, 7.6, 0, 0, 0, 18).tube(.3, .03, 0x2a4655, 3.9, .28, 7.6, 0, 0, 0, 18).tube(.29, .86, 0x7a3b25, -3.9, .43, 7.6, 0, 0, 0, 18).tube(.3, .03, 0x5f2d1c, -3.9, .28, 7.6, 0, 0, 0, 18);      // a drum at each end, that the high ones get thrown up from behind
  return k.mesh();
}
export function canGeometry() {
  const k = new Kit(); k.tube(CAN_R, CAN_H - .02, 0xffffff, 0, 0, 0, 0, 0, 0, 14).tube(CAN_R * .86, .012, 0xb9bec2, 0, CAN_H / 2 - .004, 0, 0, 0, 0, 14).tube(CAN_R * .86, .012, 0xb9bec2, 0, -CAN_H / 2 + .004, 0, 0, 0, 0, 14).tube(CAN_R * 1.004, .075, 0xf2efe6, 0, .012, 0, 0, 0, 0, 14).tube(CAN_R * 1.02, .01, 0xd2d6d8, 0, CAN_H / 2 - .016, 0, 0, 0, 0, 14).tube(CAN_R * 1.02, .01, 0xd2d6d8, 0, -CAN_H / 2 + .016, 0, 0, 0, 0, 14); return k.geometry();
}
// Madman's: brown glass, cream label, no name on it. As tall as the tins, so there's no mistaking the shape for one.
export const stubby = () => new Kit().tube(.066, .15, 0x5a3413, 0, -.043, 0, 0, 0, 0, 14).tube(.066, .05, 0x5a3413, 0, .057, 0, 0, 0, 0, 14, .026).tube(.026, .07, 0x5a3413, 0, .115, 0, 0, 0, 0, 10).tube(.03, .016, 0xd9a200, 0, .155, 0, 0, 0, 0, 10).tube(.0672, .08, 0xf3e7c4, 0, -.045, 0, 0, 0, 0, 14).tube(.0676, .02, 0xb8322a, 0, -.045, 0, 0, 0, 0, 14).mesh();
// The slug gun: a long skinny barrel, a tube under it and a timber stock that's been dropped a few times. Points along +z.
export const slugGun = () => new Kit().tube(.0085, .52, 0x23272a, 0, .012, .4, Math.PI / 2, 0, 0, 10).tube(.012, .3, 0x2c3134, 0, -.012, .28, Math.PI / 2, 0, 0, 10).box(.004, .014, .008, 0x23272a, 0, .026, .65).box(.026, .036, .2, 0x2a2f32, 0, .002, .06).box(.012, .012, .03, 0x2a2f32, 0, .026, .02).box(.034, .042, .27, 0x7b4f2c, 0, -.03, .16).box(.032, .055, .12, 0x7b4f2c, 0, -.035, -.06, .32).box(.034, .1, .2, 0x7b4f2c, 0, -.075, -.2, .12).box(.036, .104, .014, 0x1b1d1f, 0, -.087, -.302, .12).box(.006, .03, .05, 0x23272a, 0, -.052, .03).mesh(false);
export const CAN_COL = [0xb8322a, 0x2f6d4a, 0x2f5f8f, 0xd97a1f, 0x8a8f94];

/* ---------- cricket ---------- */
const bin = (k, body, lid) => k.add(new THREE.CylinderGeometry(.42, .33, .92, 4, 1), body, 0, .52, 0, 0, Math.PI / 4, 0, 1, 1, 1.08).box(.62, .07, .7, lid, 0, 1.01, -.01, -.03).box(.5, .05, .06, lid, 0, 1.0, .36).tube(.1, .07, 0x1c1d1f, -.25, .1, .33, 0, 0, Math.PI / 2, 12).tube(.1, .07, 0x1c1d1f, .25, .1, .33, 0, 0, Math.PI / 2, 12);
const FIELDER = {
  bin: () => bin(new Kit(), 0x3c4d3e, 0xc9a227), drum: () => new Kit().tube(.29, .88, 0x2f5f8f, 0, .44, 0, 0, 0, 0, 18).tube(.302, .035, 0x264d74, 0, .29, 0, 0, 0, 0, 18).tube(.302, .035, 0x264d74, 0, .59, 0, 0, 0, 0, 18).tube(.27, .02, 0x9fa6aa, 0, .885, 0, 0, 0, 0, 18),
  esky: () => new Kit().box(.78, .42, .46, 0xb8322a, 0, .23, 0).box(.8, .1, .48, 0xf0ede4, 0, .48, 0).box(.04, .14, .3, 0xe8e4da, .41, .32, 0).box(.04, .14, .3, 0xe8e4da, -.41, .32, 0),
  chair: () => { const k = new Kit(), c = 0x2f6d4a, s = 0x3a3f43; k.box(.56, .03, .5, c, 0, .45, 0, -.08).box(.56, .55, .03, c, 0, .74, -.27, -.18); for (const a of [-1, 1]) { k.tube(.012, .78, s, a * .28, .37, .02, .66, 0, 0, 6).tube(.012, .78, s, a * .28, .37, 0, -.66, 0, 0, 6).box(.06, .025, .46, 0x24292c, a * .31, .67, .02).tube(.012, .62, s, a * .3, .72, -.26, -.18, 0, 0, 6); } return k; },
};
export function cricketSet() {
  const ball = new Kit().ball(.075, 0xc8e43a, 0, 0, 0, 1, 1, 1, 14).add(new THREE.TorusGeometry(.0755, .006, 5, 20), 0xf4f4e4, 0, 0, 0, .5, .3).mesh();
  const bat = new Kit().box(.108, .56, .035, 0xd9b77c, 0, -.62, 0).box(.108, .5, .022, 0xc7a369, 0, -.6, -.024).tube(.017, .32, 0x20303a, 0, -.19, 0, 0, 0, 0, 10).box(.075, .06, .032, 0xd9b77c, 0, -.34, 0).mesh();
  const stumps = bin(new Kit(), 0x4a5054, 0xa5302a).mesh();
  // What Matt made out of a couple of tyres and a leaf blower. The head tips to where the ball's going, and the lamp says how fast.
  const root = new THREE.Group(), head = new THREE.Group(), f = new Kit(); for (const a of [-1, 1]) f.box(.05, 1.35, .05, 0xd99a00, a * .42, .66, -.18, .12).box(.05, 1.35, .05, 0xd99a00, a * .42, .66, .2, -.14).box(.05, .05, .8, 0x3a4145, a * .42, .06, 0); f.box(.9, .05, .05, 0x3a4145, 0, .5, -.2).box(.9, .05, .05, 0x3a4145, 0, 1.28, 0); f.box(.34, .2, .3, 0x4a5054, 0, .62, -.2); root.add(f.mesh());
  const h = new Kit().box(.12, .1, 1.0, 0x5d6468, -.1, 0, 0).box(.12, .1, 1.0, 0x5d6468, .1, 0, 0).add(new THREE.CylinderGeometry(.34, .1, .4, 12, 1, true), 0xb0b6ba, 0, .42, -.36).tube(.05, .3, 0x202325, 0, .02, -.6, Math.PI / 2); head.add(h.mesh());
  const tyre = () => { const k = new Kit(); k.add(new THREE.TorusGeometry(.21, .085, 8, 20), 0x1c1d1f, 0, 0, 0).tube(.14, .07, 0xc9cdd0, 0, 0, 0, Math.PI / 2, 0, 0, 10).box(.05, .24, .08, 0x5d6468); return k.mesh(); };
  const wheels = [-1, 1].map(s => { const w = tyre(); w.rotation.x = Math.PI / 2; w.position.set(s * .32, .03, .28); head.add(w); return w; });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.075, 12, 8), new THREE.MeshBasicMaterial({ color: 0x2b3236 })); lamp.position.set(.42, 1.42, .05); head.position.set(0, 1.62, 0); root.add(head, lamp);
  const field = {}; for (const id in FIELDER) field[id] = () => FIELDER[id]().mesh();
  return { ball, bat, stumps, machine: { root, head, wheels, lamp }, field };
}
// The rope: a flag every few metres round an arc, from angle a0 to a1 at radius r. where(angle) gives each one's place.
export function ropeFlags(n, where) {
  const k = new Kit(); for (let i = 0; i < n; i++) { const [x, y, z, yaw] = where(i / (n - 1)); k.tube(.018, .7, 0xe8e4da, x, y + .35, z, 0, 0, 0, 6); k.box(.02, .17, .26, i % 2 ? 0xffcb48 : 0xc8321f, x + Math.sin(yaw) * .13, y + .6, z + Math.cos(yaw) * .13, 0, yaw); } return k.mesh(false);
}

/* ---------- fishing ---------- */
export function rodAndFloat() {
  const rod = new Kit().tube(.013, .34, 0x2a2d30, 0, .1, 0, 0, 0, 0, 8).tube(.0095, 1.9, 0x3d2a1c, 0, 1.2, 0, 0, 0, 0, 8, .003).tube(.035, .045, 0x9aa1a6, 0, .16, .055, 0, 0, Math.PI / 2, 12).tube(.006, .07, 0x202325, .045, .16, .055, 0, 0, Math.PI / 2, 6).mesh();
  const float = new Kit().ball(.075, v => v.y > 0 ? 0xf04a2a : 0xf6f4ec, 0, 0, 0, 1, 1.15, 1, 14).tube(.012, .22, 0xf04a2a, 0, .14, 0, 0, 0, 0, 6).mesh(); return { rod, float, tip: 2.12 };
}
const FISHY = { carp: [0xa98a45, 0xd9c48a, .36, .5], yellow: [0x7b7a3f, 0xe0c45a, .4, .45], cod: [0x5f7146, 0xd8d6b0, .36, .6], silver: [0x8d99a0, 0xdfe5e8, .4, .42], cat: [0x5b4c3c, 0xb7a68c, .24, .9] };
// Whatever's come up, hanging by its mouth, about as long as it should be for its weight.
export function catchModel(f, kg) {
  const k = new Kit(), L = f.junk || f.id === 'yabby' ? 1 : .27 * Math.cbrt(kg) + .1, B = FISHY[f.id];
  if (B) {
    const [top, belly, deep, tail] = B, len = 1, g = new THREE.SphereGeometry(.5, 20, 12); const r = rng(7 + f.id.length); const spot = f.id === 'cod' || f.id === 'cat';
    k.add(g, v => spot && r() < .3 && v.z < .1 ? 0x3f4a30 : v.z > .12 ? belly : top, 0, -len / 2, 0, 0, 0, 0, deep * .52, len, deep); for (const s of [-1, 1]) k.ball(.028, 0x14181a, s * deep * .19, -.13, .02).box(.01, .13, .1, top, s * deep * .27, -.36, .06, .3, s * .5);
    k.add(new THREE.ConeGeometry(.2 * tail + .06, .22, 3), top, 0, -len - .04, 0, 0, Math.PI / 2, 0, 1, 1, .1).add(new THREE.ConeGeometry(.13, .42, 3), top, 0, -.46, -deep * .5, .2, Math.PI / 2, 0, .8, 1, .08);
    if (f.id === 'cat') for (const s of [-1, 1]) k.tube(.006, .2, top, s * .05, -.02, .06, .5, 0, s * .8, 4);
  } else if (f.id === 'yabby') { k.ball(.05, 0x4d6072, 0, -.08, 0, .8, 1.5, .8).ball(.035, 0x5a7186, 0, -.17, 0, .9, 1.6, .7); for (const s of [-1, 1]) k.tube(.008, .1, 0x4d6072, s * .05, -.03, .01, 0, 0, s * .7, 5).ball(.026, 0x6c86a0, s * .09, .02, .01, .7, 1.4, .5).tube(.002, .16, 0x7c4a33, s * .02, .05, 0, 0, 0, s * .25, 3); } else if (f.id === 'boot') k.box(.11, .3, .13, 0x4a3524, 0, -.18, -.04).box(.11, .1, .27, 0x4a3524, 0, -.34, .03).box(.12, .03, .29, 0x1f1a16, 0, -.4, .03).box(.115, .03, .135, 0x2f2218, 0, -.04, -.04);
  else if (f.id === 'spanner') k.box(.03, .26, .012, 0xaab1b6, 0, -.2, 0).add(new THREE.TorusGeometry(.032, .012, 6, 14, 4.6), 0xaab1b6, 0, -.04, 0, 0, 0, 2.5).add(new THREE.TorusGeometry(.028, .011, 6, 14), 0xaab1b6, 0, -.355, 0);
  else k.ball(.09, 0x2f5f8f, 0, -.32, 0, 1, 1.3, .9).ball(.062, 0xe0a987, 0, -.17, .01).ball(.06, 0xf1efe6, 0, -.205, .035, .9, 1.1, .7).add(new THREE.ConeGeometry(.066, .17, 12), 0xb8322a, 0, -.05, 0).box(.06, .04, .1, 0x3a2a1c, -.045, -.44, .03).box(.06, .04, .1, 0x3a2a1c, .045, -.44, .03);
  const m = k.mesh(); m.scale.setScalar(L); m.userData.long = L; return m;
}

/* ---------- car crush: old wrecks out of the long grass, soft enough to fold ----------
   Skinned over a row of ribs from nose to tail, so there are plenty of corners to push down. spec is the size, for the wheels. */
const WRECKS = [
  { len: 4.5, wide: 1.74, roof: 1.42, ribs: [[0, .62, .5], [.05, .72, .6], [.24, .84, .72], [.31, .9, .82], [.4, .95, 1.36], [.5, .95, 1.42], [.66, .95, 1.4], [.78, .93, .98], [.94, .9, .9], [1, .78, .62]], glass: [.31, .4, .67, .78], doors: [.36, .54, .71] },          // a sedan
  { len: 4.6, wide: 1.74, roof: 1.46, ribs: [[0, .62, .5], [.05, .72, .6], [.23, .84, .74], [.3, .9, .84], [.39, .95, 1.38], [.5, .95, 1.45], [.74, .95, 1.46], [.9, .94, 1.4], [.98, .9, .92], [1, .84, .6]], glass: [.3, .39, .91, .975], doors: [.35, .53, .71, .89] },              // a wagon
  { len: 4.9, wide: 1.76, roof: 1.5, ribs: [[0, .62, .55], [.05, .74, .7], [.2, .86, .84], [.27, .92, .92], [.36, .95, 1.46], [.46, .95, 1.5], [.54, .95, 1.44], [.57, .94, .92], [.98, .92, .9], [1, .86, .6]], glass: [.27, .36, .54, .565], doors: [.31, .53] },            // a ute
];
const COATS = ['#c9c2ae', '#6f8a94', '#a5482f', '#d0a23a', '#5f7a5c', '#8a8f94', '#e6e0d0', '#4f6a86'];
const PANEL = map => new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, flatShading: true });
// The paint, unrolled: nose to tail across, and up one side, over the roof and down the other. A number sprayed on like a derby car.
function coat(D, i, rand, half, clean) {
  const c = document.createElement('canvas'); c.width = half ? 256 : 512; c.height = c.width / 2; const x = c.getContext('2d'); x.scale(c.width / 512, c.width / 512); const paint = clean ? '#f1f1ec' : COATS[Math.floor(rand() * COATS.length)], X = t => t * 512, Y = u => (u + 1) * 128;
  x.fillStyle = paint; x.fillRect(0, 0, 512, 256); for (let k = 0; k < (clean ? 0 : 90); k++) { x.fillStyle = `rgba(${rand() < .5 ? '255,250,235' : '40,34,28'},${.03 + rand() * .06})`; x.fillRect(rand() * 512, rand() * 256, 20 + rand() * 90, 3 + rand() * 22); }
  const box = (t0, t1, u0, u1, col) => { x.fillStyle = col; x.fillRect(X(t0), Y(u0), X(t1) - X(t0), Y(u1) - Y(u0)); }, [w0, w1, r0, r1] = D.glass, blob = (px, py, r) => { for (let k = 0; k < 9; k++) { x.fillStyle = ['#7a4327cc', '#8d5431b0', '#5e3320c0', '#a4683cb0'][Math.floor(rand() * 4)]; x.beginPath(); x.ellipse(px + (rand() - .5) * r * 1.7, py + (rand() - .5) * r, r * (.2 + rand() * .5), r * (.15 + rand() * .4), rand() * 3, 0, 7); x.fill(); } };
  if (!clean) for (let k = 0; k < 7; k++) blob(rand() * 512, rand() * 256, 14 + rand() * 26); if (!clean) for (const s of [-1, 1]) { blob(X(.18 + rand() * .1), Y(s * .93), 20); blob(X(.75 + rand() * .15), Y(s * .9), 22); }
  x.strokeStyle = '#2a2420'; x.lineWidth = 2.5; for (const s of [-1, 1]) { const y0 = Y(s * .42), y1 = Y(s * .97); for (const t of D.doors) { x.beginPath(); x.moveTo(X(t), y0); x.lineTo(X(t), y1); x.stroke(); } for (let k = 1; k < D.doors.length; k++) { box(D.doors[k - 1] + .012, D.doors[k] - .012, s > 0 ? .445 : -.6, s > 0 ? .6 : -.445, '#1d2529'); x.fillStyle = '#c9ccca'; x.fillRect(X(D.doors[k]) - 17, Y(s * .7) - 2, 11, 4); } box(0, 1, s > 0 ? .95 : -1, s > 0 ? 1 : -.95, '#2b2622'); }
  box(w0, w1, -.35, .35, '#1d2529'); if (r1 > r0) box(r0, r1, -.33, .33, '#1d2529'); if (!clean && rand() < .6) { x.strokeStyle = '#dfe6e8a0'; x.lineWidth = 1.5; const px = X(w0 + (w1 - w0) * .5), py = Y((rand() - .5) * .4); for (let k = 0; k < 9; k++) { const a = rand() * 6.3; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * 20, py + Math.sin(a) * 26); x.stroke(); } }      // stone chip
  x.strokeStyle = '#2a242090'; x.lineWidth = 2; x.strokeRect(X(.045), Y(-.37), X(w0) - X(.06), Y(.37) - Y(-.37)); box(0, .035, -1, 1, '#2e2b29'); box(.965, 1, -1, 1, '#332f2c');
  if (clean) { x.fillStyle = '#1d4a38'; for (const s of [-1, 1]) x.fillRect(X(.06), Y(s * .74) - 3, X(.88), 6); } else { const no = String(2 + Math.floor(rand() * 97)); x.fillStyle = rand() < .5 ? '#f4f1e6' : '#17191a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 800 58px Barlow, Impact, sans-serif'; const put = (t, u, a) => { x.save(); x.translate(X(t), Y(u)); x.rotate(a); x.fillText(no, 0, 0); x.restore(); }; put((w1 + r0) / 2 + (r1 > r0 ? 0 : .06), 0, -Math.PI / 2); put((D.doors[0] + D.doors[1]) / 2 + .03, -.8, Math.PI); put((D.doors[0] + D.doors[1]) / 2 + .03, .8, 0); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t;
}
// clean: just out of the showroom
export function wreck(i, rand, half, clean) {
  const D = WRECKS[i % WRECKS.length], n = 26, pos = [], col = [], uv = [], idx = [], rib = t => { const R = D.ribs; let j = 0; while (j < R.length - 2 && t > R[j + 1][0]) j++; const a = R[j], b = R[j + 1], k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
  const G = 14; for (let q = 0; q <= n; q++) {
    const t = q / n, [w, h] = rib(t), W = D.wide / 2 * (w / .95), z = D.len * (.5 - t), belt = Math.min(h, .92), cab = h - belt > .1;
    for (let j = 0; j <= G; j++) {                       // round the outside: sill, door, waist, roof edge, over the top and down the other side
      const u = j / G * 2 - 1, a = Math.abs(u), s = Math.sign(u) || 1; let x, y; if (a > .62) { x = W; y = .3 + (belt - .3) * (1 - (a - .62) / .38); } else if (a > .4) { const k = 1 - (a - .4) / .22; x = W - (cab ? .2 : .05) * k; y = belt + (h - belt) * k * .96; } else { x = (W - (cab ? .2 : .05)) * a / .4; y = h - .03 * (a / .4) ** 2; }
      pos.push(s * x, y, z); uv.push(t, 1 - j / G); const d = .86 + rand() * .14; col.push(d, d, d);
    }
  }
  const row = G + 1; for (let q = 0; q < n; q++) for (let j = 0; j < G; j++) { const a = q * row + j; idx.push(a, a + 1, a + row, a + 1, a + row + 1, a + row); }
  const cap = (q, flip) => { const c = pos.length / 3, b = q * row; pos.push(0, .55, pos[b * 3 + 2]); col.push(.5, .5, .5); uv.push(q ? .99 : .01, .5); for (let j = 0; j < G; j++) flip ? idx.push(c, b + j + 1, b + j) : idx.push(c, b + j, b + j + 1); }; cap(0, false); cap(n, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const body = new THREE.Mesh(g, PANEL(coat(D, i, rand, half, clean))); body.castShadow = body.receiveShadow = true;
  const k = new Kit(), wb = D.len * .29, rib0 = rib(0)[1], rib1 = rib(1)[1]; for (const a of [-1, 1]) for (const b of [-1, 1]) k.tube(.3, .19, 0x1b1b1c, a * (D.wide / 2 - .07), .27, b * wb + .1, 0, 0, Math.PI / 2, 14).tube(.17, .2, clean || rand() < .5 ? 0x8d9294 : 0x7d4a2c, a * (D.wide / 2 - .07), .27, b * wb + .1, 0, 0, Math.PI / 2, 10); k.box(D.wide - .3, .16, D.len - .5, 0x231f1c, 0, .32, 0);
  k.box(D.wide * .72, .11, .1, 0x9da2a3, 0, .4, D.len / 2 + .02).box(D.wide * .8, .11, .1, 0x9da2a3, 0, .42, -D.len / 2 - .02); for (const a of [-1, 1]) k.ball(.085, 0xe8e4d2, a * .42, rib0 + .02, D.len / 2 - .01, 1.2, 1, .5).box(.2, .1, .04, 0xa3301f, a * .5, rib1 - .02, -D.len / 2 - .01);
  g.userData.live = true;      // (it gets squashed and painted by writing straight into its lists: see slim.mjs)
  const under = k.mesh(), root = new THREE.Group(); root.add(body, under); return { root, body, len: D.len, wide: D.wide, tall: D.roof, home: g.attributes.position.array.slice(), paint: g.attributes.color.array.slice() };
}

/* ---------- painted on the ground ----------
   Rings, strips and lines that follow the ground. height(x, z) is how high it is there. */
export function paintRings(cx, cz, rings, height) {
  const pos = [], col = [], idx = [], add = (r0, r1, color) => { const n = 48, m = Math.max(1, Math.ceil((r1 - r0) / 1.2)); C.set(color); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const b = pos.length / 3; for (const [q, e] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) { const a = q / n * Math.PI * 2, r = r0 + (r1 - r0) * e / m, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; pos.push(x, height(x, z) + .05, z); col.push(C.r, C.g, C.b); } idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } };
  for (const [a, b, c] of rings) add(a, b, c); return painted(pos, col, idx);
}
export function paintStrips(list, height) {      // each: four corners going round, and a colour
  const pos = [], col = [], idx = []; for (const [q, color, cut = 6] of list) { C.set(color); for (let i = 0; i < cut; i++) { const b = pos.length / 3; for (const [u, v] of [[i / cut, 0], [i / cut, 1], [(i + 1) / cut, 0], [(i + 1) / cut, 1]]) { const x = (q[0][0] * (1 - u) + q[1][0] * u) * (1 - v) + (q[3][0] * (1 - u) + q[2][0] * u) * v, z = (q[0][1] * (1 - u) + q[1][1] * u) * (1 - v) + (q[3][1] * (1 - u) + q[2][1] * u) * v; pos.push(x, height(x, z) + .05, z); col.push(C.r, C.g, C.b); } idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } return painted(pos, col, idx);
}
const LINE = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
function painted(pos, col, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, LINE); m.renderOrder = 1; return m; }
