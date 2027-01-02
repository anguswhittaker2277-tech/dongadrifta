// Things people hold or wear for a scene: a radio, binoculars, an umbrella, a waiter's napkin, a bell and a tray. Whoever's got one of them has it
// the whole mission, and it only shows while they're doing what it's for. So nothing's ever left stuck to somebody, or hanging in mid air.
import * as THREE from 'three';
import { Kit } from './fun-props.mjs?v=5';
import { toChest } from './hands.mjs?v=3';

const PI = Math.PI, HP = PI / 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Kits {
  constructor(G) { this.G = G; this.map = new Map(); }
  // key's own, and what it is. when(s): is it out? (s: what they're up to, which is n.sy). make: puts it on them, the first time it's asked for
  get(key, what, when, make) { const id = key + ' ' + what; let q = this.map.get(id); if (!q) { this.map.set(id, q = { key, when, o: make() }); q.o.visible = false; } q.when = when; return q.o; }
  // in a hand: which one (R, L) and how it's held. It stays in that hand for as long as it's out, whatever the rest of them's doing
  hand(key, what, J, how, when, make, r, at) { const o = this.get(key, what, when, () => this.G.give(key, J, how, this.G.prop(make()), r, at, true)), s = this.G.who(key).sy, H = s.has ||= {}; H[J] = { o, how: Array.isArray(how) ? [...how] : [how] }; return H[J]; }
  step() { for (const { key, o, when } of this.map.values()) { const s = this.G.S0.ppl.get(key)?.sy; o.visible = !!s && !!when(s); } }
}

/* ---------- what there is ---------- */
// a two-way radio, held by the bottom with the aerial up; binoculars, looked through along z; a bell for dinner; a round tray
export const handset = () => new Kit().box(.062, .135, .036, 0x1d2126, 0, 0, 0).box(.046, .045, .006, 0x3a4249, 0, -.015, .02).box(.046, .026, .006, 0x9fd66b, 0, .04, .02).tube(.007, .13, 0x14171a, .02, .13, 0, 0, 0, 0, 7, .004).tube(.009, .018, 0xe0a63a, -.014, .075, 0, 0, 0, 0, 8).mesh(false);
export const glasses = () => { const k = new Kit(); for (const s of [-1, 1]) k.tube(.027, .085, 0x23282c, s * .034, 0, .03, HP, 0, 0, 12, .034).tube(.02, .05, 0x15181b, s * .034, 0, -.035, HP, 0, 0, 12).tube(.029, .006, 0x3f5f86, s * .034, 0, .075, HP, 0, 0, 12); return k.box(.03, .022, .05, 0x23282c, 0, .004, .01).mesh(false); };
export const bell = () => new Kit().tube(.011, .075, 0x6b4526, 0, .005, 0, 0, 0, 0, 9).ball(.014, 0x6b4526, 0, .046, 0, 1, 1, 1, 8).tube(.043, .062, 0xe2b64a, 0, -.066, 0, 0, 0, 0, 16, .016).tube(.046, .008, 0xf0cf74, 0, -.1, 0, 0, 0, 0, 16).ball(.011, 0x8a6a2c, 0, -.104, 0, 1, 1, 1, 7).mesh(false);
// what: something stood on the tray
export const tray = what => { const k = new Kit().tube(.17, .01, 0xc6ccd0, 0, 0, 0, 0, 0, 0, 22).tube(.175, .016, 0xdfe4e6, 0, .004, 0, 0, 0, 0, 22, .178); what?.(k); return k.mesh(false); };
export const coffee = k => k.tube(.055, .008, 0xffffff, 0, .012, 0, 0, 0, 0, 16).tube(.026, .055, 0xffffff, 0, .042, 0, 0, 0, 0, 14, .034).tube(.03, .004, 0x3a1f0e, 0, .068, 0, 0, 0, 0, 14).box(.008, .03, .026, 0xffffff, .042, .044, 0);
// champagne. And a tartan rug for over somebody's knees when they're sat down: along their lap, round their knees and down the front. (0 is where they're sat, and they're facing z)
export const bubbly = () => new Kit().tube(.03, .006, 0xe6eef0, 0, -.1, 0, 0, 0, 0, 9).tube(.005, .09, 0xe6eef0, 0, -.055, 0, 0, 0, 0, 6).tube(.012, .1, 0xe9cd7a, 0, .04, 0, 0, 0, 0, 9, .027).tube(.027, .03, 0xe6eef0, 0, .105, 0, 0, 0, 0, 9, .029).mesh(false);
export function rug() {
  const W = 16, L = 30, lap = .4, r = .075, bend = r * HP, far = .96, p = [], C = new THREE.Color(), at = (i, j) => { const u = (i / W - .5) * .62, s = j / L * far, side = Math.max(0, Math.abs(u) - .2), dip = .035 * Math.exp(-((u / .055) ** 2)); let y, z; if (s < lap) { y = .14 - dip - side * .8; z = .07 + s; } else if (s < lap + bend) { const q = (s - lap) / r; y = .14 - r * (1 - Math.cos(q)) - dip * Math.cos(q) - side * .8; z = .07 + lap + r * Math.sin(q) - dip * .7 * Math.sin(q); } else { const d = s - lap - bend; y = .14 - r - d - side * .8; z = .07 + lap + r - dip * .7 - d * .1 + .012 * Math.sin(u * 30) * d; } return [u, y, z]; };
  for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); p.push(...a, ...c, ...b, ...a, ...d, ...c, ...a, ...b, ...c, ...a, ...c, ...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); const band = v => { const q = ((v % .155) + .155) % .155; return q < .05 ? 0 : q > .088 && q < .1 ? 2 : 1; };
  return new Kit().add(g, v => { const a = band(v.x + .6), b = band(v.y > .07 && v.z < .47 ? v.z : .6 - v.y); return C.setHex(a === 2 || b === 2 ? 0xd9bb58 : a && b ? 0x8f2a31 : a || b ? 0x553134 : 0x1f3d2b).getHex(); }).mesh(false);
}
// a white cloth over one forearm
const napkin = () => new Kit().box(.13, .17, .01, 0xffffff, 0, -.15, .052).box(.01, .17, .2, 0xf3f1ea, -.064, -.15, -.045).box(.01, .165, .15, 0xe9e6dc, .064, -.15, -.02).mesh(false);
// An umbrella: the handle's at the bottom and the rest of it goes up y. open(k): from shut (0) to all the way up (1). r: how big
export function brolly(r = .74, a = 0xd8322a, b = 0xfdfaf2) {
  const g = new THREE.Group(), n = 8, k = new Kit(); g.add(new Kit().tube(.011, 1.02, 0x2b2f33, 0, .46, 0, 0, 0, 0, 8).tube(.017, .12, 0x6b4526, 0, 0, 0, 0, 0, 0, 9).tube(.006, .07, 0xd9a534, 0, 1.0, 0, 0, 0, 0, 6, .002).mesh(false));
  for (let i = 0; i < n; i++) { const t0 = i / n * 2 * PI, t1 = (i + 1) / n * 2 * PI, P = [], p = (t, u) => [Math.cos(t) * r * u, -.3 * r * u * u, Math.sin(t) * r * u]; for (const [u0, u1] of [[0, .34], [.34, .68], [.68, 1]]) for (const [A, B, C] of [[[t0, u0], [t1, u1], [t0, u1]], [[t0, u0], [t1, u0], [t1, u1]]]) { const q = [p(...A), p(...B), p(...C)]; P.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[1]); } const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); s.computeVertexNormals(); k.add(s, i % 2 ? a : b, 0, 0, 0); }
  const top = g.top = k.mesh(false); top.position.y = .98; g.add(top); g.open = u => { const c = .1 + .9 * u; top.scale.set(c, 1 + (1 - u) * 1.6, c); }; g.open(1); g.hold = { at: V(-.2, .2, .25), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-.17, 0, -.2)), way: 1, L: 0, R: 0, e: [.7, -.75, -.1] }; return g;
}

/* ---------- putting them on people ---------- */
// (each of these gives back whatever there is to change about it later)
export const radioed = (K, key) => K.hand(key, 'radio', 'L', ['tin', .92], s => s.pose === 'radio', handset, [0, 0, 0], [0, .04, 0]);
export const spying = (K, key) => { K.get(key, 'spyglass', s => s.pose === 'spy', () => { const o = K.G.prop(glasses()); o.position.set(0, .17, .2); K.G.own(key).head.add(o); return o; }); K.get(key, 'hung', s => s.pose !== 'spy', () => { const o = K.G.prop(glasses()); o.position.set(0, .2, .2); o.rotation.set(HP * .86, 0, 0); K.G.own(key).torso.add(o); return o; }); };
// s.brolly: it's up, s.bell: it's in his hand, s.tray: he's carrying something in on it
export function waiting(K, key, size) {
  const P = K.G.own(key), s = K.G.who(key).sy; K.get(key, 'napkin', s => s.pose === 'wait', () => { const o = K.G.prop(napkin()); P.elL.add(o); return o; }); const u = K.get(key, 'brolly' + (size || ''), s => s.brolly === (size || 1) && /wait|brolly/.test(s.pose), () => { const o = K.G.prop(brolly(size)); o.position.copy(o.hold.at); o.quaternion.copy(o.hold.q); P.torso.add(o); return o; });
  K.hand(key, 'bell', 'R', [RING, 0], s => s.pose === 'ring', bell); s.has = null; s.up = u.hold; return u;
}
const RING = (P, s, t, o) => { t.at.set(.25, .34 + .012 * o, .33); t.f.set(-.3, .25, .9).normalize(); t.p.set(-.95, 0, -.3); t.e.set(.75, -.65, -.1); t.part = 'bar'; return ['fist', 1]; };
const SHOUT = (P, s, t) => { toChest(P, s, 'head', t.at.set(.068, .03, .155)); t.f.set(-.12, .3, .94); t.p.set(-.98, 0, -.12); t.e.set(.72, -.69, .1); t.part = 'palm'; return ['flat', .7]; };

export const HELD = {
  // having a look through the binoculars, and talking into the radio
  spy: (Q, t) => { Object.assign(Q, { L: 'peek', R: 'peek', headX: 0, torsoX: .04, torsoY: Math.sin(t * .5) * .1 }); return [0, 0]; },
  radio: (Q, t) => { Object.assign(Q, { L: ['tin', .92], shRx: .02, shRz: -.17, elR: -.34, headX: .03 }); return [0, 0]; },
  // waiting on people, with the napkin over his arm: what's in the other hand's up to what he's been given. Ringing for dinner. And only under an umbrella
  wait: (Q, t, k, m) => { Object.assign(Q, { shLx: -.3, shLz: .16, elL: -1.42, haL: [0, 0, 0], gL: 'fist' }); if (m.brolly) { Q.R = ['stick', m.up]; } else if (m.tray) Q.R = 'offer'; else Object.assign(Q, { shRx: .04, shRz: -.14, elR: -.2 }); Q.headX = .03; return [-.35, 0]; },
  ring: (Q, t) => { Object.assign(Q, { shLx: -.3, shLz: .16, elL: -1.42, R: [RING, Math.sin(t * 22)], headX: -.04 }); return [-.35, 0]; },
  brolly: (Q, t, k, m) => { Object.assign(Q, { shLx: 0, shLz: .14, elL: -.2, headX: -.06 }); if (m.brolly) Q.R = ['stick', m.up]; return [0, 0]; },
  // both hands round his mouth, yelling at something up in the air; and something long held down by his side
  shout: Q => { Object.assign(Q, { L: SHOUT, R: SHOUT, headX: -.32, torsoX: -.1 }); return [0, 0]; },
  // sat there with a drink in his hand
  toast: Q => { Object.assign(Q, { L: 'thigh', R: ['tin', 0], headX: .02 }); return [0, 0]; },
  rest: (Q, t, k) => { Object.assign(Q, { shLx: k ? -.25 : .02, shLz: .15, elL: k ? -.9 : -.2, R: 'torch' }); return [0, 0]; },
};
