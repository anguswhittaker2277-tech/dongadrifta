// Night Shift. You're out after pigs in the wheat with Madman when White Suit's men turn up to burn it, and his nan's shotgun is all there is between
// them and it (till you've got one of theirs). The ride on the back of the ute's in story-pigs.mjs; then it's the Steves with torches, the gunfight round
// the header and the bins, Steve from Grounds, and what the plane had in its tank. The fire's in story-fire.mjs and the men with guns are in story-guns.mjs. What G can do is in syHost
// in index.html, as it is for the rest of the story (see story-acts.mjs).
import * as THREE from 'three';
import { voice, shot, must, pick, play, place, Quips } from './story.mjs?v=9';
import * as FP from './fun-props.mjs?v=5';
import * as PL from './story-place.mjs?v=5';
import { PERCH, perch } from './seats.mjs?v=8';
import { Blaze, Slop } from './story-fire.mjs?v=5';
import { Crew, CAN, BOX } from './story-guns.mjs?v=2';
import { Pigs, hunt, stampede } from './story-pigs.mjs?v=4';
import { LANE, ROOM, GEAR, along, left, paddock } from './story-paddock.mjs?v=1';
import { Kits, radioed, rug, bubbly } from './story-kit.mjs?v=1';

const PI = Math.PI, HP = PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a), face = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]), any = L => L[Math.floor(Math.random() * L.length)];
function* tick() { return yield dt => dt || false; }
const madman = voice('madman'), dazza = voice('dazza'), steve = voice('steve'), big = voice('bigsteve'), crispin = voice('crispin'), simon = voice('simon'), angus = voice('angus'), dima = voice('dima'), grounds = voice('grounds');
const V = new THREE.Vector3(), W = new THREE.Vector3();

/* ---------- where it all is: the corner of the paddock nearest Angus's (what's still standing there, and what's been left lying about, is in story-paddock.mjs) ---------- */
const WEST = -HP, EDGE = z => 32.8 + (z - 299) * .199;      // (the fence down that side's twelve metres past this)
const YOU = [51.4, 350.9], HIM = [51.4, 352.7], LAMP = [49.6, 351.8], UTE = [60.2, 356.5, .22], CALL = [21, 476];      // (HIM: sat on the esky)
const FROM = [[13, 470], [39, 472], [65, 476], [-21, 452], [-37, 418], [-39, 384], [75, 452], [-31, 350]];      // (out in the dark, where they come from)

/* ---------- how people hold themselves ---------- */
const hold = (t, at, f, p, e, part = 'bar') => { t.at.set(...at); t.f.set(...f); t.p.set(...p); t.e.set(...e); t.part = part; return ['fist', 1]; };
// a burning stick, held up out in front, and tipped down into the wheat (o: how far). And something heavy by its handle
const SACK = [(P, s, t) => hold(t, [.05, .2, .45], [-.9, 0, .4], [-.4, -.2, -.9], [.6, -.75, -.2]), 0], TORCH = (P, s, t, o = 0) => hold(t, [.2 - o * .06, .34 - o * .42, .42 + o * .12], [-.1, -.1 - o * .5, 1], [-1, 0, -.1], [.7, -.7, -.2]), LUG = (P, s, t) => hold(t, [.17, -.42, .05], [0, -.35, .94], [-1, 0, 0], [.5, .1, -.85]);
const sip = t => { const u = (t % 7.5) / 7.5; return u < .62 ? 0 : Math.sin((u - .62) / .38 * PI) ** .7; };
export const POSES = {
  // down low with their hands over their heads
  duck: Q => { Object.assign(Q, { L: 'crown', R: 'crown', torsoX: .62, headX: .3, hipL: -1.15, hipR: -.75, kneeL: 1.6, kneeR: 1.5 }); Q.bodyY -= .24; },
  // on the esky with a cold one
  camp: (Q, t, k, m, n) => { perch(n.P, n.s || .9, PERCH.bench, Q); if (n.root) Q.bodyY += .78; Object.assign(Q, { L: 'thigh', R: ['tin', k ? 0 : sip(t)], headX: k ? -.05 : -.12 * sip(t) - .02 }); return [0, 0]; },
  // having a look at where his watch was
  watch: Q => { Object.assign(Q, { L: [(P, s, t) => hold(t, [0, .2, .33], [-.96, .05, .25], [0, -.5, -.85], [.75, -.6, .1]), 0], headX: .42, shRz: -.16, elR: -.24 }); },
  // having a leak, with his back to you. Somebody puts a light on him, and he stops
  leak: (Q, t, k, m) => { const o = m.froze ? .05 : 0; Q.L = Q.R = [(P, s, d) => hold(d, [.05, -.3 + o, .2], [-.35, -.55, .75], [-.95, 0, -.3], [.85, -.2, -.5]), 0]; Object.assign(Q, { torsoX: m.froze ? .02 : -.05, headX: m.froze ? 0 : .28 }); return [0, 0]; },
  // beating at it with a wet sack
  beat: (Q, t) => { const w = Math.sin(t * 6.5); Object.assign(Q, { shLx: -1.7 - w * .9, shRx: -1.7 - w * .9, shLz: -.12, shRz: .12, elL: -.35, elR: -.35, gL: 'fist', gR: 'fist', torsoX: .35 - w * .3, hipL: -.4, hipR: .15, kneeL: .5, kneeR: .3, headX: .1 }); return [0, 0]; },
};

/* ---------- things ---------- */
const esky = () => new FP.Kit().box(.62, .34, .38, 0x2f6fb5, 0, .19, 0).box(.64, .07, .4, 0xf3f5f6, 0, .39, 0).box(.2, .025, .05, 0xd9dee0, 0, .435, 0).tube(.022, .5, 0xd9dee0, 0, .3, .205, 0, 0, HP, 8);
// A bag of grain, the long white sort they lie down the paddock when the silos are full. L long, and folded under at both ends with a bit of timber across it
const bag = L => {
  const A = Math.round(L * 2.6), R = 12, W = A + 1, p = [], id = [], half = L / 2, wob = (u, j) => 1 + .022 * Math.sin(u * 3.9 + 1) + .016 * Math.sin(u * 9.7 + j * .8) + .012 * Math.sin(u * 17 + j * 2.1);
  for (let i = 0; i <= A; i++) { const u = (i / A - .5) * L, e = clamp((half - Math.abs(u) - .35) / 1.15, 0, 1), k = Math.sqrt(1 - (1 - e) ** 2), w = .55 + .68 * k, h = .05 + 1.13 * k; for (let j = 0; j <= R; j++) { const t = j / R * PI, c = Math.cos(t), v = Math.sin(t), f = e > 0 ? wob(u, j) : 1; p.push(Math.sign(c) * Math.abs(c) ** .78 * w * f, v ** .72 * h * f - .03, u); } }
  for (let i = 0; i < A; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; id.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); const C = new THREE.Color(), D = new THREE.Color(0xa3916c);
  const k = new FP.Kit().add(g, v => C.set(Math.abs(v.x) < .1 && v.y > .9 ? 0xbfd0c6 : 0xe4e6e0).lerp(D, clamp(.75 - v.y * 1.5, 0, .7) + .05 * Math.sin(v.z * 7 + v.x * 5)).getHex()); for (const e of [1, -1]) k.box(1.3, .05, .09, 0x8d6b42, 0, .07, e * (half - .2)); return k;
};
// three big woven bags of seed for next year, on pallets
const seed = () => {
  const k = new FP.Kit(), C = new THREE.Color(), D = new THREE.Color(0xa08a62); for (let i = -1; i < 2; i++) {
    const g = new THREE.SphereGeometry(1, 16, 12), q = g.attributes.position, pw = (v, e) => Math.sign(v) * Math.abs(v) ** e; for (let j = 0; j < q.count; j++) q.setXYZ(j, pw(q.getX(j), .42), pw(q.getY(j), .5), pw(q.getZ(j), .42)); g.computeVertexNormals(); const z = i * 1.06, yaw = i * .09 + .04;
    k.add(g, v => C.set(0xdcdacd).lerp(D, clamp(.1 - v.y * .35, 0, .5)).getHex(), 0, .68, z, 0, yaw, 0, .5, .53, .5); k.tube(.13, .16, 0xcfcdbf, .02, 1.25, z, .2, 0, .1, 10, .17); for (const a of [1, -1]) for (const b of [1, -1]) k.box(.05, .3, .012, 0x2b4c8c, a * .36, 1.26, z + b * .36, b * .3, yaw, -a * .25);
    for (const y of [.13, .02]) for (let j = -2; j < 3; j++) k.box(y > .1 ? .1 : 1.05, .022, y > .1 ? 1.05 : .1, 0x9a7a4c, y > .1 ? j * .235 : 0, y, z + (y > .1 ? 0 : j * .235)); for (const a of [1, 0, -1]) k.box(.09, .09, 1.05, 0x86683e, a * .46, .075, z);
  } return k;
};
const lantern = () => new FP.Kit().tube(.085, .05, 0x2f5a3c, 0, .03, 0, 0, 0, 0, 14).tube(.075, .04, 0x2f5a3c, 0, .27, 0, 0, 0, 0, 14, .05).tube(.006, .24, 0x9aa1a5, .07, .15, 0, 0, 0, 0, 6).tube(.006, .24, 0x9aa1a5, -.07, .15, 0, 0, 0, 0, 6);
const torch = () => new FP.Kit().tube(.017, .62, 0x6b4a2c, 0, .1, 0, 0, 0, 0, 8).tube(.045, .17, 0x3a3128, 0, .42, 0, 0, 0, 0, 10, .05).ball(.05, 0x2a231d, 0, .5, 0, 1, .7, 1, 10);
const sack = () => new FP.Kit().box(.34, .62, .05, 0x9a7f55, 0, -.3, 0).box(.36, .1, .07, 0x7f6843, 0, -.58, 0, .2);
const parcel = () => new FP.Kit().box(.4, .26, .3, 0xb98a55, 0, 0, 0).box(.41, .05, .31, 0xe9ddc2, 0, .02, 0).box(.12, .08, .012, 0xffffff, .1, .06, .152);

// Steve from Grounds: a welder's mask, a big apron and gloves
export const mask = (T, P) => {
  const add = (at, k) => { const m = k.mesh(false); m.userData.keep = true; at.add(m); return m; }; add(P.head, new FP.Kit().tube(.145, .3, 0x2b3a2a, 0, .045, .012, 0, 0, 0, 16, .15).box(.18, .085, .02, 0x0b1a10, 0, .075, .155).box(.2, .105, .012, 0x51624b, 0, .075, .15).ball(.15, 0x2b3a2a, 0, .19, .008, 1, .5, 1, 16));
  add(P.torso, new FP.Kit().box(.36, .5, .02, 0x5a4326, 0, .12, .215, -.06).box(.04, .22, .02, 0x3b2c18, .13, .42, .17, -.5).box(.04, .22, .02, 0x3b2c18, -.13, .42, .17, -.5));
};

/* ---------- the lot of it: the paddock, the fire, whoever's in it, and Madman with a wet sack ---------- */
class Night {
  constructor(G) {
    this.G = G; paddock(G.wheat); const lite = G.lite, B = this.blaze = new Blaze(G, G.wheat, { ...ROOM, wind: [.35, .5], life: BURN[1] }); B.fire.rate = BURN[0]; B.fire.pick((x, z) => !left(x, z)); this.leaks = []; this.kits = new Kits(G); this.rags = {};
    this.crew = new Crew(G, { about: this.parked(), keys: Array.from({ length: 13 }, (_, i) => 'steve' + (i + 1)), blaze: B, on: { got: (id, fresh) => this.got(id, fresh), dead: (b, head, how) => this.lost(b, head, how), say: (what, b) => this.chat(what, b), hurt: () => { this.crew.truce = false; }, chuck: () => (/shotgun|sawn/.test(G.armed?.gun) ? CHUCK : CHUCK2).say(G, G.t, true) }, wall: (x, z) => x > EDGE(z) + 15 || z < 323 }); this.pigs = new Pigs(G, B.fire); this.pigs.about = this.crew.about; this.park = UTE; G.box(false);
    this.t = 0; this.heads = 0; this.torches = []; this.shot = 0; this.mate = null; this.quiet = 0; this.lit = -9; this.star = 0; this.was = 1; this.kit = FRESH(); this.held = 'shotgun';
    // the camp
    const put = (o, x, z, yaw = 0, y = 0) => { G.prop(o); o.position.set(x, G.h(x, z) + y, z); o.rotation.y = yaw; return o; }; this.esky = put(esky().mesh(), ...HIM, WEST); this.esky.scale.setScalar(1.1); this.lamp = put(lantern().mesh(false), ...LAMP); const glow = put(new THREE.Mesh(new THREE.SphereGeometry(.052, 12, 8).scale(1, 1.6, 1), new THREE.MeshBasicMaterial({ color: 0xffd58a, fog: false })), ...LAMP, 0, .15); glow.userData.own = true;
    const e = new FP.Kit(); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .34 + (i % 5) * .13, up = i % 3; e.tube(.033, .118, i % 4 ? 0xc9ced2 : 0x2f6d4a, HIM[0] + Math.cos(a) * r - .1, up ? .035 : .06, HIM[1] + .85 + Math.sin(a) * r * .8, up ? HP : 0, 0, up ? a : 0, 10); } put(e.mesh(false), 0, 0);
  }
  // The gear, and what's solid about it. (A machine's own shape stops you and what you fire, but not what they do, so there's something round the outside of it that does both)
  parked() {
    const { G, blaze: { fire: F } } = this, L = [], put = (m, x, z, yaw = 0) => { m.castShadow = m.receiveShadow = G.high; G.prop(m); m.position.set(x, G.h(x, z), z); m.rotation.y = yaw; return m; };
    const add = o => { const M = G.solid(o); L.push(M); if (M.r) F.mow(o.x, o.z, M.r + .9); else for (let u = -M.hl; u < M.hl + 1; u += 1.5) for (let w = -M.hw; w < M.hw + 1; w += 1.5) F.mow(o.x + Math.min(u, M.hl) * M.s + Math.min(w, M.hw) * M.c, o.z + Math.min(u, M.hl) * M.c - Math.min(w, M.hw) * M.s, 1.7); return M; };
    const ahead = (x, z, yaw, f, o) => add({ x: x + Math.sin(yaw) * f, z: z + Math.cos(yaw) * f, yaw, steel: true, ...o }), pour = (p, n) => { if (this.leaks.length < 7) this.leaks.push({ p: p.clone().addScaledVector(n, .04), n: n.clone(), t: rnd(2.5, 4.5) }); };
    G.bins(GEAR.bins); for (const [x, z] of GEAR.bins) add({ x, z, r: 1.99, tall: 3.45, steel: true, skin: true });
    for (const [x, z, yaw, long] of GEAR.bags) { put(bag(long).mesh(), x, z, yaw); add({ x, z, yaw, hl: long / 2 - .5, hw: 1.16, tall: 1.13, top: true, skin: true, hit: pour }); } for (const [x, z, yaw] of GEAR.seed) { put(seed().mesh(), x, z, yaw); add({ x, z, yaw, hl: 1.6, hw: .54, tall: 1.2, top: true, skin: true, hit: pour }); }
    const H = GEAR.header, T = GEAR.tractor, M = GEAR.mother, [tx, tz] = T; G.parkAt('evion', ...H); ahead(...H, 1.25, { hl: 4.15, hw: 1.88, tall: 4.2 }); ahead(...H, 6.55, { hl: 1.15, hw: 3.5, tall: 1.3 });
    G.parkAt('tractor', ...T); ahead(...T, 1.8, { hl: 3.35, hw: 2.08, tall: 3 }); const s = Math.sin(T[2]), c = Math.cos(T[2]); G.tool('finch', tx - s * 1.45, tz - c * 1.45, T[2]); ahead(tx - s * 1.45, tz - c * 1.45, T[2], -6.08, { hl: 4.22, hw: 1.98, tall: 3.85, push: false }); G.tool('walkabout', ...M); ahead(...M, -13.63, { hl: 11.77, hw: 2.35, tall: 3.85, push: false });
    return L;
  }
  /* ---------- every step of it ---------- */
  step(dt) {
    const { G, blaze: B, crew: C } = this; this.t += dt; C.step(dt); this.pigs.step(dt); this.kits.step(); if (this.glass) this.glass.how[1] = G.S0.said === 'crispin' ? .1 : sip(this.t + 3) * .92;
    for (const T of [...this.torches]) this.burnTorch(T, dt); for (const b of C.list) if (b.up && b.gun.id && b.gun.id !== 'flamer') { b.n.P.head.getWorldPosition(V); const f = b.st === 'aim' ? 1 : 0; B.spot(V.x + Math.sin(b.n.yaw) * .13, V.y + .17, V.z + Math.cos(b.n.yaw) * .13, .5 + f * .6, .62 + f * .3, [.78, .9, 1]); }
    if (this.lamp.visible) B.lamps.push([LAMP[0], G.h(...LAMP) + .5, LAMP[1], .32, 0, true]); this.madman(dt); G.beam(!G.S0.scene || this.sweep, this.sweep ? .4 : this.far); if (G.S0.scene && this.key) this.light(); if (this.jet > 0) this.squirt(dt); B.step(dt);
    // crickets, till the shooting starts
    (this.bugs ||= G.hum('crickets', 40)).at(G.camera.position, this.loud ? 0 : .3);
    // in the thick of it yourself
    if (!G.S0.scene && !G.S0.end && (this.lit -= dt) <= 0) { this.lit = .2; const p = G.me; if (B.near(p.x, p.z, .62)) { G.singe(G.dodging ? 1.4 : 3.6); if (!(this.ow > this.t)) { this.ow = this.t + 9; G.toast('You’re standing in it', 1.6); } } }
    if (!G.S0.scene && !G.S0.end && !this.far) { const p = G.me, off = Math.max(-84 - p.x, p.x - 97, 298 - p.z, p.z - 506); this.gone = off > 0 ? (this.gone || 0) + dt : 0; if (this.gone > 14) G.fail('You left them to it'); else if (this.gone > 0 && Math.floor(this.gone / 4) !== Math.floor((this.gone - dt) / 4)) G.toast('The wheat’s back that way', 2.4); }
    const n = G.armed?.shots || 0, bang = n > this.shot; this.shot = n; if (bang) this.onshot?.(); for (const q of [...this.leaks]) { if ((q.t -= dt) <= 0) { this.leaks.splice(this.leaks.indexOf(q), 1); continue; } for (let i = 34 * dt * Math.min(1, q.t) + Math.random(); i >= 1; i--) G.part('grain', q.p.x, q.p.y, q.p.z, .7, q.n.x * rnd(.5, 1.1) + rnd(-.2, .2), q.n.y * .8 + rnd(-.2, .3), q.n.z * rnd(.5, 1.1) + rnd(-.2, .2)); }
    if (!this.over && B.fire.standing < KEEP) { this.over = true; G.fail('The wheat’s gone'); }
  }
  // showing off, in the scene he turns up in
  squirt(dt) { const n = this.G.S0.ppl.get('grounds'); if (!n || !n.P.gun) return; this.jet -= dt; (this.hiss ||= this.G.hum('jet', 20)).at(n.pos, this.jet > .15 ? 1.1 : 0); const t = this.t, u0 = Math.min(1, (1.6 - this.jet) * 3), b = this.crew?.list.find(q => q.K.boss), a = n.yaw + (b?.rel ?? .9), k = Math.min(1, dt * 12); if (b) { b.low -= b.low * k; b.rel += (1.15 - b.rel) * k; b.pit += (.12 - b.pit) * k; } n.P.gun.getWorldPosition(V); for (let i = 0; i < 9; i++) { const u = (t * 1.9 + i / 9) % 1, r = .8 + u * 6 * u0; this.blaze.flame(V.x + Math.sin(a) * r, V.y - .3 + u * u * .9, V.z + Math.cos(a) * r, .35 + u * 1.7, .5 + u * 2.1, 1 - u * .45, i * 1.7, i === 4 ? 1.1 : 0); } }
  light() { const { G, key: { who, k, c, up } } = this, p = G.camera.position; let x = 0, z = 0; for (const w of who) { const q = w === 'dazza' ? G.me : G.who(w).pos; x += q.x / who.length; z += q.z / who.length; } const dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz) || 1; G.lamp([x + (dx * 2.2 + dz * 2.6) / l, (up ? up() : G.h(x, z)) + 3, z + (dz * 2.2 - dx * 2.6) / l], 44 * k, c); }      // (off to one side and up a bit: straight on, all you see of Madman's sunnies is two white squares)
  get burnt() { return clamp((1 - this.blaze.fire.standing) / (1 - KEEP), 0, 1); }

  /* ---------- torches ---------- */
  // Somebody with a torch in one hand, and maybe a can of petrol in the other
  give(b, can) {
    const { G } = this, T = { b, o: G.give(b.key, 'R', [TORCH, 0], G.prop(torch().mesh(false)), [0, 0, 0], [0, .02, 0]), tip: 0, up: true }; b.torch = T; this.torches.push(T); b.act = Q => { if (T.off) return false; Q.R = [TORCH, T.tip]; if (T.swing > 0) { const u = 1 - T.swing / .5; Object.assign(Q, { R: null, shRx: u < .45 ? -2.9 : -2.9 + (u - .45) * 4.6, shRz: -.1, elR: -.3, torsoY: .5 - u, gR: 'fist' }); } if (b.can) Q.L = LUG; if (T.tip > .2 && b.n.sp < .3) Q.torsoX = .32 * T.tip; return true; };
    if (can) { b.can = true; b.gas = 16; b.tank = G.give(b.key, 'L', LUG, G.prop(CAN().mesh(false)), [0, 0, 0], [0, -.2, 0]); b.TT = { on: () => b.up && b.gas > 0, at: v => b.tank.getWorldPosition(v), r: .24, tall: .06, hot: () => false, shot: (p, d) => this.crew.tanked(b, p, d), b }; this.crew.targets.push(b.TT); } return b;
  }
  burnTorch(T, dt) {
    if (T.off) return; const { G, blaze: B } = this, b = T.b; if (T.up) { T.o.updateWorldMatrix(true, false); V.set(0, .47, 0).applyMatrix4(T.o.matrixWorld); T.swing = Math.max(0, (T.swing || 0) - dt); if (b.n.root.visible) B.flame(V.x, V.y - .06, V.z, .34, .62, 1, b.ph, .5); if (!b.up) this.dropTorch(T); return; }
    // on the ground, till it's burnt out
    if ((T.left -= dt) <= 0) { this.torches.splice(this.torches.indexOf(T), 1); T.o.visible = false; return; } B.flame(T.x, T.y, T.z, .4, .5, Math.min(1, T.left), 3, .28 * Math.min(1, T.left));
  }
  dropTorch(T) { const { G, blaze: B } = this, p = T.b.n.pos, o = T.o; T.up = false; G.scene.attach(o); T.x = p.x + rnd(-.5, .5); T.z = p.z + rnd(-.5, .5); T.y = G.h(T.x, T.z) + .06; o.position.set(T.x, T.y, T.z); o.rotation.set(HP - .06, rnd(0, 6), 0); if (T.b.can && T.b.tank.parent !== G.scene) { G.scene.attach(T.b.tank); T.b.tank.position.set(T.x + .4, T.y + .12, T.z + .2); T.b.tank.rotation.set(0, 0, HP); if (T.b.how === 'boom' || T.b.gas <= 0) T.b.tank.visible = false; } if (T.b.hush) T.left = .6; else { T.left = 5; B.fire.light(T.x, T.z, .8); } }

  /* ---------- Madman, on the fire ---------- */
  // He puts it out where it's nearest the camp: enough to keep it off you, and not enough to do your job for you
  madman(dt) {
    const M = this.mate, { G, blaze: B } = this; if (!M || G.S0.scene || G.S0.end) return; const n = G.who('madman'), s = n.sy, F = B.fire; M.t += dt; if ((M.look -= dt) <= 0) { M.look = 1.2; let best = null, low = 1e9; for (const a of F.alight) { const x = F.X[a], z = F.Z[a], d = Math.hypot(x - M.home[0], z - M.home[1]) + Math.hypot(x - n.pos.x, z - n.pos.z) * .6; if (d < low) { low = d; best = [x, z]; } } M.to = best && Math.hypot(best[0] - M.home[0], best[1] - M.home[1]) < 46 ? best : null; }
    const to = M.to || M.home, dx = to[0] - n.pos.x, dz = to[1] - n.pos.z, d = Math.hypot(dx, dz) || .1; if (M.sack) M.sack.visible = true; if (d > (M.to ? 1.9 : .8)) { s.pose = ''; const e = s.path?.at(-1); if (!e || Math.hypot(e[0] - to[0], e[1] - to[1]) > 2.6) { const q = this.crew.about.out({ x: n.pos.x + dx * (1 - 1.5 / d), z: n.pos.z + dz * (1 - 1.5 / d) }); G.walk('madman', this.crew.about.path(n.pos.x, n.pos.z, q.x, q.z), 3.4, { thru: true }); } } else if (M.to) { s.path = null; s.face = Math.atan2(dx, dz); s.pose = 'beat'; if ((M.hit = (M.hit || 0) - dt) <= 0) { M.hit = .95; F.douse((x, z) => Math.hypot(x - to[0], z - to[1]) < 1.5); B.smoke(to[0], G.h(...to) + .6, to[1], 1, 2.2, { glow: 0, grey: .34 }); G.sfx('thud', n.pos, .3, 1.7, 8); } } else { s.path = null; s.pose = 'puffed'; }
  }
  // which way he was last heard of, for whoever's after him
  toMadman(b) { const n = this.G.who('madman'); return Math.atan2(n.pos.x - b.n.pos.x, n.pos.z - b.n.pos.z); }

  /* ---------- what gets said ---------- */
  // you've got hold of one of theirs
  got(id, fresh) {
    const { G } = this; if (!fresh) return; if (!this.two) { this.two = true; G.also((function* () { yield 1.9; G.toast(G.pc ? 'G swaps guns' : 'Tap the gun’s name to swap guns', 2.8); })()); }
    if (id === 'nailer' && !this.nails) { this.nails = true; G.also((function* () { yield () => !G.talking(); G.line(NAILS.who, NAILS.text); })()); } else if (this.crew.up.length) this.chat('took', any(this.crew.up));
  }
  chat(what, b) { const q = SAID[what]; if (!q || this.G.talking() && what !== 'found') return; const l = q.lines[q.i++ % q.lines.length], t = this.t; if (t - (q.at ?? -99) < (q.gap || 7) || t - (this.spoke ?? -99) < 2.2) { q.i--; return; } q.at = this.spoke = t; const who = b && l.who === 'steve' ? b.key : null; this.G.line(l.who, l.text, { ...l, ...(who ? { as: who } : {}), vol: b ? clamp(1.1 - b.n.pos.distanceTo(this.G.me) / 60, .35, .95) : .95 }); }
  lost(b, head, how) { if (b.torch) b.hush ||= how === 'hit'; if (head) this.heads++; if (how !== 'ran') this.G.bill('Steves, second hand', 0); this.on?.(b, head, how); const left = this.crew.up; if (left.length && how !== 'ran') { const q = left.filter(o => o.n.pos.distanceTo(b.n.pos) < 34); if (q.length && Math.random() < .6) this.chat(head ? 'head' : 'down', any(q)); } }
  clear() { this.crew.clear(); this.pigs.clear(); this.blaze.dispose(); for (const h of this.hums || []) h.stop(); }
}
const KEEP = .34, BURN = [.14, [11, 9]];      // (this much of it left, and it wasn't worth getting out of bed for. And how quick it goes: see CropFire)
let N = null;
function night(G) {
  G.locked = true; if (!N || N.G !== G) { N = G.night = new Night(G); G.after = () => { if (N) { const n = N; N = null; n.clear(); } G.lamp(null); G.WPN.clod.m.material.color.setHex(0x6b5136); }; }
  G.also((function* () { for (;;) { const dt = yield* tick(); N?.step(dt); } })()); return N;
}
const quips = (L, gap) => ({ lines: L, i: 0, gap });
const SAID = {
  who: quips([steve('Who’s there? Steve?'), steve('Steve? Is that you, Steve?'), steve('Hello?')], 4), found: quips([steve('That’s not Steve!'), steve('Found him!'), steve('He’s over here!'), steve('Oi! Private wheat!'), steve('There’s the bloke!')], 6),
  down: quips([steve('They’ve shot Steve!'), steve('Which one?'), steve('Steve’s down!'), steve('Steve’s down as well!'), steve('That was my lift home!'), steve('I liked Steve!')], 5), took: quips([steve('He’s got Steve’s gun!'), steve('That’s company property!'), steve('I signed for that!'), steve('Oi! He hasn’t done the training!')], 7), head: quips([steve('Oh, that’s gone everywhere!'), steve('He had a good head on him, Steve.'), steve('Where’s the rest of Steve?')], 9),
  reload: quips([steve('Reloading!'), steve('Cover me, Steve!'), steve('How do you open this?'), steve('Has anyone got any bullets?')], 8), bomb: quips([steve('Room service!'), steve('Catch!'), steve('This one’s a bit warm!'), steve('Mind your eyebrows!')], 6), burning: quips([steve('I’m on fire! I’m on fire!'), steve('Is this covered? Is this covered?'), steve('Stop, drop and… what’s the third one?')], 5),
  crawl: quips([steve('Not the face! It’s for modelling!'), steve('I’m only casual!'), steve('Tell the agency… I quit.'), steve('I want my mum. And a lawyer.'), steve('Is there a form for this?')], 5), leak: quips([grounds('That’s not supposed to hiss.')], 30), armour: quips([grounds('That tickles.'), grounds('Is that all you’ve got?')], 9), burst: quips([grounds('Hold still! I’m edging!'), grounds('Burn, ya little dandelion!'), grounds('That’s what you get for walking on it!'), grounds('You’re a weed! You’re all weeds!'), grounds('Keep off the grass!')], 8),
};
// You, with the shotgun, and whatever you've picked up since. What you've got stays what it was between one bit and the next. kit: what's in each of them, and what's in your pockets for it
const FRESH = () => ({ shotgun: [6, 36] });
function arm(G) { G.arm({ gun: N.kit[N.held] ? N.held : 'shotgun', count: true, kit: N.kit, blood: true, roll: true, empty: 'Empty. Grab one of theirs', targets: () => N.crew.targets }); N.shot = G.armed.shots; }
function disarm(G) { if (G.armed?.guns) { N.kit = G.carried; N.held = G.armed.gun; } G.disarm(); }
// (never with less than that for the shotgun)
const atLeast = n => { const q = N.kit.shotgun ||= [6, 0]; q[0] = Math.max(q[0], 6); q[1] = Math.max(q[1], n); };
const wheat = G => ['Wheat burnt', () => N ? N.burnt : 0];
// your gun's empty, or near enough, and nothing's happening: Reload's a button on a phone
function* loader(G) { const low = () => { const g = G.armed.gun, W = G.guns[g]; return G.WPN.mag[g] < W.mag * (W.auto ? .3 : .6); }; for (;;) { yield () => G.armed && G.short() && !G.reloading && !G.S0.scene && low(); const got = G.btn('Reload', () => !!G.armed && G.short() && !G.reloading, 'good'); try { yield () => got() ? (G.reload(), true) : !G.armed || !G.short() || G.reloading; } finally { got.off(); } yield .2; } }
// put back the way it'd be if you'd just done the last bit
const SINGED = [[24, 355, 5], [0, 362, 7], [-11, 376, 9], [4, 394, 9], [29, 394, 6], [21, 404, 5]];
function singed(G, spots) { for (const [x, z, r] of spots) N.blaze.fire.gone(x, z, r); }
// who the light's on in a scene: from over the camera's shoulder, so whoever's talking has got a face (how much, and what colour)
const KEY = (who, k = .5, c = 0xffe2b0, up) => () => { N.key = who && { who, k, c, up }; if (!who) N.G.lamp(null); };

// A wet sack to beat it out with. They've got one each, and it's put away when it isn't wanted
function rag(k, on = true) { const { G, rags: R } = N; if (!R[k] && on) R[k] = G.give(k, 'R', SACK, G.prop(sack().mesh(false)), [0, 0, 0], [0, -.04, 0], true); if (R[k]) R[k].visible = on; return R[k]; }
/* Crispin's come out to see it burn. He's not getting out of the buggy: he's got a rug over his knees and a glass of something, and there's a Steve to drive him. They're pulled up next to Big Steve on the far side
   of the wheat, out of it all, and that's where you see him when he's talking */
const SEE = [CALL[0] - 2.7, CALL[1] + .5], stand = (w, x, z, yaw) => { w.st.pos.set(x, N.G.h(x, z), z); w.st.yaw = yaw; w.root.rotation.set(0, yaw, 0); };
function audience(w, drv = 'steve12') {
  const { G, kits: K } = N; G.mend(w); w.root.visible = true; stand(w, ...SEE, PI); G.seat(drv, w.v, -1); G.seat('crispin', w.v, 0).sy.pose = 'toast'; for (const k of [drv, 'crispin']) { const n = G.who(k); n.sy.out = true; n.root.visible = true; }
  K.get('crispin', 'rug', s => s.pose === 'toast', () => { const o = G.prop(rug()); w.root.add(o); o.position.set(-.3, .935, -.456); return o; }); N.glass = K.hand('crispin', 'bubbly', 'R', ['tin', 0], s => s.pose === 'toast', bubbly); N.seen = [w, drv];
}
// along it goes. way(u): where it is and which way it's facing, for u from 0 to 1
const trundle = (way, secs) => { const { G } = N, [w] = N.seen; stand(w, ...way(0)); G.also((function* () { const h = G.hum('cart', 26); try { for (let t = 0; t < secs && N?.seen?.[0] === w;) { t += yield* tick(); stand(w, ...way(Math.min(1, t / secs))); h.at(w.st.pos, .7, 1.2); } } finally { h.stop(); } })()); };
// turned round and away home, left-handed
const homeward = u => { const d = (u ** 1.5) * 40, r = 4.2, q = Math.min(2.25, d / r), e = Math.max(0, d - 2.25 * r); return [SEE[0] - r * (1 - Math.cos(q)) - Math.sin(q) * e, SEE[1] - r * Math.sin(q) - Math.cos(q) * e, PI + q]; };
const nobody = () => { if (!N.seen) return; const [w, drv] = N.seen; N.seen = N.glass = null; w.root.visible = false; N.G.free('crispin'); N.G.free(drv); };

/* ================================================================
   1. Most pigs wins. Off the back of the ute, once round what's left of the wheat
   ================================================================ */
const P0 = along(4), HEAD = face(P0, along(9)), by = (f, l) => [P0[0] + Math.sin(HEAD) * f + Math.cos(HEAD) * l, P0[1] + Math.cos(HEAD) * f - Math.sin(HEAD) * l], up = (f, l, y) => { const [x, z] = by(f, l); return [x, y, z]; };      // (where the ute's waiting. by: that far in front of it, and that far off to its left)
const WATCH = [madman('Night shift. Best job on the farm.'), dazza('Yeah.', { gap: .4 }), madman('White Suit reckons something else might go missing.'), madman('Not on my watch.', { gap: .9 }), madman('…Someone’s pinched me watch.', { gap: .5 })];
const HEAR = [madman('Hear that? Pigs.', { gap: .3 }), dazza('Yeah?', { gap: .3 }), madman('Three acres they’ve had this week. And they don’t even chew.', { gap: .3 })];
const GIFT = [madman('Here. Me nan’s shotgun. She shot a postman with this.'), madman('You know how to use one?')], WILL = pick({
  Yeah: [madman('Course you do. Loud end towards the pigs.')], Nah: [madman('It’s easy. If it’s loud, you’re doing it right.')], Mate: [madman('Don’t get soppy. It’s only a shotgun.')] });
const RULES = [madman('You get on the back. I’ll drive.', { gap: .2 }), madman('Dogs have got the night off. They’re in a union now.', { gap: .3 }), madman('Most pigs wins. Loser guts ’em.', { gap: .5 })], TEN = madman('That’s eleven. After ten they don’t count.', { gap: .4 });

const handed = G => { G.who('madman').sy.arms = null; G.gunOn('madman', null); };

function* pigs(G) {
  G.time(22.9); G.dogs(false); G.dead = 'You carked it. The pigs didn’t'; night(G); const H = N.pigs, both = (a, b) => { G.me0(...by(5.2, a), HEAD + b, ''); G.put('madman', ...by(5.2, -a), HEAD - b); }, aboard = () => { N.key = null; G.lamp(null); H.clear(); handed(G); G.seat('madman', 'ute', -1); G.tray(0, -.55); G.view(HEAD, .1); };
  N.far = true; G.clear([LANE], 7); G.car('ute', ...P0, HEAD); both(.66, 0); G.music(null); yield .2;
  yield* play(G, [place('The wheat paddock', 'Nearly eleven at night'), KEY(['dazza', 'madman'], .62), shot('at', up(12.6, 3.9, 2.7), up(4.2, .3, 1.35), { to: [up(9.6, 2.6, 1.8), up(4.9, .1, 1.4)], secs: 7, fov: 40 }), .8, WATCH[0], WATCH[1], shot('close', 'madman', { turn: .5 }), WATCH[2], WATCH[3], G => { G.pose('madman', 'watch'); }, .5, WATCH[4],
    // something in the wheat, and you can only see where it is by what it's pushing over
    KEY(null), G => { G.pose('madman', ''); H.send([by(25, -25), by(17, -14), by(25, -11), by(48, -12)], { sp: 4.6, wide: true, wake: 2.4 }); G.squeal(V.set(...up(20, -15, 1)), 'fa_grunt0', 1.5, .9, 40); }, shot('at', up(1.1, 1.9, 2.6), up(24, -9, .4), { to: [up(1.5, 1.7, 2.5), up(26, -9.5, .4)], secs: 4, fov: 40 }), 1.3, G => { G.squeal(V.set(...up(25, -11, 1)), 'fa_snort', 1.5, .9, 40); }, HEAR[0], HEAR[1],
    KEY(['madman'], .5), shot('close', 'madman', { turn: .5 }), HEAR[2], G => { both(.72, -.95); G.gunOn('madman', 'shotgun'); const n = G.who('madman'), o = { id: 'shotgun', pit: -.5, rel: .5, low: .75, u: 0 }; n.sy.arms = Q => { G.gunPose(n.P, o, Q); return true; }; }, KEY(['dazza', 'madman'], .55), shot('two', 'dazza', 'madman'), ...GIFT, WILL, .2, G => { handed(G); }, shot('close', 'madman'), RULES[0], RULES[1],
    must(G => G.black(aboard)), KEY(['madman'], .5), shot('car', 'ute', [1.75, 1.95, 4.5], [-.16, 1.7, .6], { fov: 36 }), .3, RULES[2], G => { G.tin(G.who('madman').P.head.getWorldPosition(new THREE.Vector3()).toArray()); }, .6, TEN, G => { G.sfx('crankDiesel', G.VEH.ute.state.pos, .9, 1, 18); }, .7]);
  aboard(); G.arm({ gun: 'shotgun', count: true, ammo: 194, blood: true, empty: 'Out of shells', targets: () => H.targets }); G.WPN.mag.shotgun = 6; G.also(loader(G)); yield* hunt(G, N); G.disarm(); N.kit = FRESH(); N.held = 'shotgun';
}

/* ================================================================
   2. Skinny pig. Then the hunt: six of them, in the wheat, with torches
   ================================================================ */
const WIN = madman('You win. I was driving, so it doesn’t count.', { gap: .3 }), LOSE = madman('I win. You’re gutting ’em.', { gap: .3 }), MORE = madman('Swing the light round. There’s always one more.', { gap: .2 });
const PIG = [madman('Pig.'), madman('Another pig.'), madman('Skinny pig.', { gap: .4 })], OINK = [steve('…Oink.', { as: 'steve1', gap: .5 }), madman('That’s not a pig.', { gap: .3 }), dazza('Nah.', { gap: .3 })], LEAK = [steve('Steve! Have you finished? We’ve got a field to burn!', { as: 'steve2', vol: .7 }), steve('Coming, Steve!', { as: 'steve1', gap: .4 })];
const DARK = madman('Turn the light off!', { gap: .2 }), MANY = [madman('How many’s that?'), dazza('Yeah.', { gap: .3 }), madman('That many?', { gap: .4 })];
const ROLL = [
  place('The other side of the wheat', 'Same time'), shot('at', [CALL[0] + 4.1, 1.75, CALL[1] - 2.6], [CALL[0] + .1, 1.25, CALL[1] + .9], { to: [[CALL[0] + 3.3, 1.6, CALL[1] - 2.3], [CALL[0] + .1, 1.3, CALL[1] + .9]], secs: 8, fov: 42 }), .5,
  big('Right, settle down. Roll call. Steve?'), steve('Here.', { as: 'steve1' }), big('Steve?'), steve('Here.', { as: 'steve2', rate: .92 }), big('Steve?'), steve('He’s parking the buggy.', { as: 'steve3', rate: 1.08, gap: .1 }),
  // and here he is now, and look who he's brought
  G => { trundle(u => [SEE[0], SEE[1] + 15 * (1 - u) ** 1.8, PI], 2.8); }, KEY(['crispin'], .5), shot('at', [SEE[0] + 2, 1.5, SEE[1] - 3.7], [SEE[0] - .05, 1.15, SEE[1]], { fov: 36 }), 2.5, G => { G.face('bigsteve', 'crispin'); }, shot('close', 'crispin', { side: -1, tall: .8 }), crispin('Steven. Why can I not see a fire?'), KEY(['bigsteve'], .42), shot('close', 'bigsteve'), big('Just doing the safety briefing, sir.'),
  KEY(['crispin'], .5), shot('over', 'bigsteve', 'crispin', { back: 1.1, side: .6 }), crispin('Burn the wheat, Steven. A man with no crop sells cheap.', { gap: .3 }), KEY(null), G => { G.face('bigsteve', .35); },
  shot('over', 'steve2', 'bigsteve', { back: 1.9, side: -.95, fov: 32 }), big('You heard him. This end’s hot. That end’s you. Questions?'), shot('at', [CALL[0] - 1.5, 1.6, CALL[1] - 1.7], [CALL[0] + .45, 1.35, CALL[1] + 1.4], { fov: 46 }), .2, steve('Is this double time?', { as: 'steve2', rate: .92 }), shot('close', 'bigsteve'), .2, big('It’s arson, Steve. It’s a flat rate.', { gap: .2 }),
];
const NOW = [madman('They’re gonna burn the wheat!'), madman('That’s the whole bloody year, that is!', { gap: .2 }), madman('Pig season’s over, Dazza. It’s Steve season.', { gap: .3 }), madman('Go on. I’ll cover ya from h—', { over: true })];
const RIGHT = [madman('I’m right! I meant that!'), madman('You do the Steves! I’ll do the fire!')], HUM = [steve('It smells like toast.', { as: 'steve2' }), steve('Ow. Ow. That’s the hot end.', { as: 'steve4' }), steve('I did a hospitality course for this.', { as: 'steve3' }), steve('Mine’s gone out. Has anyone got a light?', { as: 'steve5' }), steve('Do we do the whole lot, or just round the edges?', { as: 'steve6' }), steve('Are we lighting it, or watering it?', { as: 'steve1' }), steve('My nan’s got one of these.', { as: 'steve3' })];
const CHUCK = new Quips([madman('Shells! Catch!'), madman('More shells! Try and hit something!')], 1), CHUCK2 = new Quips([madman('Here, more bullets! Catch!'), madman('More bullets! Try and hit something!')], 1);
const MATE = new Quips([madman('That’s it! Get off me bloody wheat!'), madman('I’m using beer over here! Full ones!'), madman('One less! Keep going!'), madman('Mind the crop! That’s this year’s wages, that!'), madman('You’re a natural, Dazza!'), madman('Get that one! He looks like a Steve!')], 13), SNUCK = new Quips([madman('Ha! Never heard ya!'), steve('Steve? You’ve gone quiet.')], 8);

// where each of them starts, which way he's working, and whether he's got petrol with him
const BEAT = [[28, 350, 1, 0], [25, 369, 1, 0], [1, 357, 1, 1], [-6, 383, 1, 0], [30, 404, -1, 1], [-15, 404, -1, 1]], PEE = [34.5, 360.2, -1.75];

const EYE = [50.2, 1.95, 351.6], pan = (a, b, secs) => shot('at', EYE, a, { to: [EYE, b], secs, fov: 18 });      // (right in front of where you're stood with the light, and the camera goes where that goes)

function* post(G, fresh) {
  G.time(23.6); G.dogs(false); G.dead = 'You carked it. The Steves didn’t'; night(G); const C = N.crew, H = N.pigs, won = N.tally; N.far = false; N.tally = null; G.music(null); C.hold = true;
  const men = BEAT.map(([x, z], i) => N.give(C.add('torch', x, z, { key: 'steve' + (i + 1), yaw: -HP }), BEAT[i][3])), one = men[0]; C.live = false;
  const far = [[1, 350], [8, 353], [-5, 357], [9, 358], [3, 365], [-9, 352]], line = [[.2, 1.5], [1.3, 1.3], [-.9, 1.6]], put = L => men.forEach((b, i) => { if (L[i]) G.put(b.key, L[i][0], L[i][1], rnd(-1, 1)); });
  G.also((function* () { for (;;) { const dt = yield* tick(); if (!N.stroll) continue; for (const b of men) { if (b.wait) continue; b.n.sy.think = null; if (!b.n.sy.path && b.n.sy.pose !== 'leak') G.walk(b.key, [b.n.pos.x + rnd(-2, 2), b.n.pos.z + rnd(-7, 7)], 1.1, { thru: true }); } } })());
  const back = () => { N.stroll = N.sweep = one.torch.off = one.wait = men[1].wait = false; one.torch.o.visible = true; nobody(); men.forEach((b, i) => { const [x, z, way] = BEAT[i]; G.put(b.key, x, z, way > 0 ? 0 : PI); b.n.sy.think = dt => C.think(b, dt); b.n.root.visible = true; }); };
  // everybody where they were when the ute stopped: Madman on the esky, you with the light, a couple that got away, and one of them having a leak
  const sit = () => { G.tray(); G.home('ute', ...UTE); N.kit = FRESH(); N.held = 'shotgun'; H.clear(); G.me0(...YOU, WEST + .12, ''); G.put('madman', ...HIM, WEST, 'camp'); put(far); N.stroll = true; one.torch.off = true; one.torch.o.visible = one.n.root.visible = false; };
  G.also((function* () { for (;;) { const dt = yield* tick(), n = one.n; if (N.sweep && n.sy?.pose === 'leak' && !n.sy.froze) for (let i = 70 * dt + Math.random(); i >= 1; i--) G.part('grain', n.pos.x + Math.sin(n.yaw) * .2, n.pos.y + .8, n.pos.z + Math.cos(n.yaw) * .2, .42, Math.sin(n.yaw) * 1.7 + rnd(-.06, .06), .7, Math.cos(n.yaw) * 1.7 + rnd(-.06, .06)); } })());
  yield .1; if (fresh) { sit(); yield .15; }
  yield* play(G, [...(fresh ? [] : [G => G.black(sit)]), place('The camp', 'By what’s left of the wheat'), shot('at', [57.6, 3.1, 350.4], [41, 1.15, 352.8], { to: [[55.4, 2.15, 351.2], [41, 1.25, 353.4]], secs: 7, fov: 44 }), .8, ...(won ? [won[0] > won[1] ? WIN : LOSE] : []), MORE,
    // the light goes round: one pig, another pig…
    G => { N.sweep = true; G.sfx('tin', G.me, .3, 1.5, 6); G.put('steve1', ...PEE, 'leak'); one.n.root.visible = true; H.pose(1, 45.9, 366.2, -2.4); H.pose(2, 42.8, 361.4, .9); }, shot('at', EYE, [45.9, .6, 366.2], { fov: 18 }), .6, PIG[0], .15, pan([45.9, .6, 366.2], [42.8, .55, 361.4], .9), 1, PIG[1], .15, pan([42.8, .55, 361.4], [34.7, .95, 360.2], 1.2), 1.5, PIG[2],
    G => { one.n.sy.froze = 1; G.mind('steve1', 'dazza'); }, .5, shot('at', [37.5, 1.5, 357.9], [34.5, 1.25, 360.2], { fov: 34 }), .5, OINK[0], KEY(['dazza', 'madman'], .5), shot('at', [47.4, 1.45, 351.5], [51.4, 1.18, 351.8], { fov: 42 }), OINK[1], OINK[2], KEY(['steve1'], .5), // his mate's come back for him
    G => { men[1].wait = one.wait = true; G.put('steve2', 29.4, 363.9, face([29.4, 363.9], PEE)); G.mind('steve1', 'steve2'); }, shot('at', [37.1, 1.75, 358.6], [30.6, 1.3, 363], { fov: 34 }), .3, LEAK[0], G => { one.n.sy.froze = 0; G.pose('steve1', ''); G.face('steve1', 'steve2'); }, KEY(['steve1'], .5), shot('at', [31.6, 1.6, 358.1], [34.5, 1.25, 360.2], { fov: 38 }), LEAK[1], G => { G.mind('steve1', null); G.walk('steve1', [[31, 364], [24, 380]], 2.3, { thru: true }); G.walk('steve2', [[25, 370], [18, 384]], 2, { thru: true }); }, .5,
    KEY(['dazza', 'madman'], .42), shot('at', [47.4, 1.45, 351.5], [51.4, 1.18, 351.8], { fov: 42 }), DARK, G => { N.sweep = false; H.clear(); G.sfx('tin', G.me, .3, 1.2, 6); KEY(null)(); }, .3, shot('at', [54, 1.95, 353.8], [1, 1.5, 357], { to: [[53.6, 1.9, 353.8], [1, 1.5, 357]], secs: 5, fov: 24 }), .9, MANY[0], KEY(['dazza'], .4), shot('close', 'dazza', { side: -1 }), MANY[1], KEY(['madman'], .4), shot('close', 'madman', { turn: .4 }), MANY[2],
    G => G.black(function* () { N.stroll = false; KEY(null)(); one.torch.off = false; one.torch.o.visible = true; G.put('bigsteve', CALL[0], CALL[1], .35, 'clip'); audience(G.bugs(1)[0]); stand(N.seen[0], SEE[0], SEE[1] + 15, PI); men.forEach((b, i) => { b.n.sy.path = null; const [a, c] = line[i] || [2.6 + i * .3, 2.4 + i * .5], x = CALL[0] + a * 1.05, z = CALL[1] + c * 1.15; G.put(b.key, x, z, PI + .1); G.face(b.key, 'bigsteve'); }); }), ...ROLL,
    must(G => G.black(function* () { KEY(null)(); G.free('bigsteve'); nobody(); back(); N.blaze.fire.light(-12, 373, 1.4); N.blaze.fire.light(4, 394, 1.4); G.me0(...YOU, WEST + .9, ''); G.put('madman', HIM[0] - .9, HIM[1] + .1, WEST - 1.2); G.face('madman', 'dazza'); })), shot('over', 'dazza', 'madman'), .3, NOW[0], NOW[1],
    KEY(['dazza', 'madman'], .34, 0xffc98a), shot('two', 'dazza', 'madman'), NOW[2], G => { G.sfx('g_reload', G.me, .9, 1, 8); }, .3,
    // back on the esky to cover you, and straight off the back of it
    KEY(null), G => { G.put('madman', ...HIM, WEST, 'camp'); }, shot('at', [48.4, 1.3, 355], [51.8, .75, 352.7], { fov: 42 }), .2, NOW[3], 1.35, G => tip(G, true), 1.5]);
  N.key = null; G.lamp(null); if (men[0].n.sy.think == null || N.stroll) back(); H.clear(); G.meUp(); G.view(WEST + .15, .06); if (!N.tipped) tip(G, false); yield* creep(G, men);
}
// over he goes, esky and all
function tip(G, slow) {
  N.tipped = true; const c = N.esky, s = G.who('madman').sy, y = G.h(...HIM), lay = a => { c.rotation.set(-a, WEST, 0, 'YXZ'); c.position.set(HIM[0] + .21 * (1 - Math.cos(a)), y + .21 * Math.sin(a), HIM[1]); }; if (!slow) { lay(HP); return; }
  G.also((function* () { let a = 0, v = .6; while (a < HP) { const dt = yield* tick(); v += 7 * dt; a = Math.min(HP, a + v * dt); lay(a); s.low = a / 1.6; } G.sfx('thud', G.who('madman').pos, .9, .9, 8); G.tin([HIM[0], .5, HIM[1]]); })());
}

function* creep(G, men) {
  const C = N.crew, B = N.blaze, t0 = N.t; arm(G); C.hold = false; let alarm = 0; men.forEach((b, i) => { b.alert = false; b.mind = arson(b, BEAT[i], i); });
  const wake = (b, plan) => { if (b.alert || !b.up) return; b.alert = true; b.t = 0; b.plan = plan || (alarm % 3 === 1 ? 'spree' : 'charge'); alarm++; b.cd = .4; N.chat('found', b); for (const o of men) if (o !== b && o.up && !o.alert && o.n.pos.distanceTo(b.n.pos) < 26) o.wary = Math.min(.95, (o.wary || 0) + .5); }; N.wake = wake;
  N.onshot = () => { for (const b of men) if (b.up && !b.alert) { const d = b.n.pos.distanceTo(G.me); if (d < 34) wake(b); else b.wary = Math.min(.9, (b.wary || 0) + .4); } };
  N.on = (b, head, how) => { if (how === 'hit' && !b.alert) { N.quiet++; SNUCK.say(G, G.t); } else MATE.say(G, G.t); const left = men.filter(q => q.up).length; if (!left) G.slow(1.3); };
  // Madman gets himself up, and gets a sack
  G.also((function* () { yield 2.2; G.put('madman', HIM[0] + 1.6, HIM[1] + .4, WEST, 'puffed'); tip(G, false); G.line(RIGHT[0].who, RIGHT[0].text); yield () => !G.talking(); yield .3; N.mate = { t: 0, look: 0, home: [44, 356], sack: rag('madman') }; G.line(RIGHT[1].who, RIGHT[1].text); yield () => !G.talking(); yield 6; for (const l of HUM) { yield () => !G.talking() && men.some(b => b.up && !b.alert); const b = men.find(q => q.up && !q.alert && q.key === l.as) || men.find(q => q.up && !q.alert); if (b) G.line('steve', l.text, { as: b.key, vol: clamp(1.15 - b.n.pos.distanceTo(G.me) / 55, .3, .95) }); yield 9; } })());
  G.also(loader(G));
  // bent double in the wheat, they won't see you till you're nearly on top of them
  G.also((function* () { let k = 0, told = 0; try { for (;;) { const dt = yield* tick(), p = G.me; N.hid = B.fire.at(p.x, p.z) === 1 && !men.some(b => b.up && b.alert); k += ((N.hid ? .34 : 0) - k) * Math.min(1, dt * 7); G.low(k < .004 ? 0 : k); if (N.hid && !told && N.t > t0 + 3.6) { told = 1; G.toast('Keep in the wheat and they won’t see you', 2.8); } } } finally { G.low(0); N.hid = false; } })());
  // from behind, and not a sound
  G.also((function* () { const near = () => men.find(b => b.up && !b.alert && b.n.pos.distanceTo(G.me) < 2.3 && Math.abs(wrap(Math.atan2(G.me.x - b.n.pos.x, G.me.z - b.n.pos.z) - b.n.yaw)) > 1.5); for (;;) { yield () => near(); const got = G.btn('Knock him out', () => !!near(), 'good'); let b = null; try { yield () => { const q = near(); if (!q) return true; b = q; return got(); }; } finally { got.off(); } if (near() === b && b) { b.hush = true; G.sfx('m_punch', b.n.pos, 1, .85, 9); G.shake(.3); C.die(b, Math.sin(b.n.yaw), Math.cos(b.n.yaw), { how: 'hit', k: .7 }); } yield .3; } })());
  G.tags(men.map(b => () => b.up && (men.filter(q => q.up).length < 3 || N.stale > 22) ? [b.n.pos.x, b.n.pos.y + 2.3, b.n.pos.z] : null)); let had = 6;
  G.goal('Stop the Steves burning the wheat', { small: () => men.filter(b => b.up).length + ' left', bar: wheat(G), urgent: () => N.burnt > .7 }); G.toast(G.pc ? 'Walk up behind one, or let him have it. R reloads' : 'Walk up behind one, or let him have it', 3.4);
  for (;;) { const dt = yield* tick(), n = men.filter(b => b.up).length; N.stale = n === had ? (N.stale || 0) + dt : 0; had = n; if (!n) break; }
  N.onshot = null; N.on = null; G.goal(null); yield 2.1;
}
// What they're like when they think nobody's about, and what they do about it when they find out
function arson(b, [x, z, way], i) {
  const G = N.G, C = N.crew, B = N.blaze, leg = [[x, z + way * 13], [x - 7, z + way * 15], [x - 7, z - way * 2], [x, z]]; let q = 0, next = 2.5 + i * 1.3, tipT = 0, lit = 0, said = 0; b.wary = 0;
  return (b, dt, d, to) => {
    const n = b.n, p = n.pos, T = b.torch; T.tip += ((tipT > 0 ? 1 : 0) - T.tip) * Math.min(1, dt * 6); if (!b.alert) {
      const a = Math.abs(wrap(to - n.yaw)), quick = (G.F.speedH || 0) > 3.4; let k = 0; const eye = N.hid ? 6 : 17; if (d < eye && a < .9 && C.sees(b)) k = d < eye * .3 ? 3 : 1.5 * (1 - d / (eye * 1.3)); if (quick && d < 10) k = Math.max(k, 1.1 - d / 14); b.wary = clamp(b.wary + (k || -.16) * dt, 0, 1);
      if (b.wary > .45 && said <= 0 && k) { said = 9; N.chat('who', b); } said -= dt; if (b.wary >= 1) N.wake(b); if (b.wary > .45) { G.still(n, dt); C.turn(b, to, 1.6, dt); return; }
      if (tipT > 0) { G.still(n, dt); if ((tipT -= dt) < .55 && !lit) { lit = 1; B.fire.light(p.x + Math.sin(n.yaw) * 1.1, p.z + Math.cos(n.yaw) * 1.1, 1.1); } return; } if ((next -= dt) <= 0) { next = rnd(9, 13); tipT = 1.5; lit = 0; return; }
      const [lx, lz] = leg[q % 4], l = C.toward(b, lx, lz, 1.25, dt, 4); if (l < 1) q++; if (B.near(lx, lz, 2)) q++; return;
    }
    // he's seen you. He'll either come at you with it, or run about lighting whatever he can
    tipT = 0; if (b.plan === 'spree') { if (!b.aim || Math.hypot(b.aim[0] - p.x, b.aim[1] - p.z) < 1.2) { const h = to + PI + rnd(-1.1, 1.1); b.aim = [p.x + Math.sin(h) * 9, p.z + Math.cos(h) * 9]; b.runs = (b.runs || 0) + 1; B.fire.light(p.x, p.z, 1); if (b.runs > 4 || C.wall(...b.aim) || b.aim[0] < -72) b.plan = 'charge'; } C.toward(b, b.aim[0], b.aim[1], 4.4, dt); return; }
    if (T.swing > 0) { G.still(n, dt); C.turn(b, to, 6, dt); if (T.swing < .24 && !b.done) { b.done = true; if (d < 2.2 && !G.dodging && !G.fell) { G.cop(12, Math.sin(to), Math.cos(to)); for (let j = 0; j < 9; j++) G.part('spark', G.me.x, G.me.y + 1.2, G.me.z, .5, rnd(-3, 3), rnd(1, 4), rnd(-3, 3)); } } return; }
    if (d < 1.75 && b.cd <= 0) { T.swing = .5; b.done = false; b.cd = 1.35; G.sfx('m_swish', p, .8, .8, 8); } else if (d > 1.4) C.toward(b, G.me.x, G.me.z, 4.7, dt); else { G.still(n, dt); C.turn(b, to, 6, dt); }
  };
}

/* ================================================================
   3. So have we. Twelve of them, with whatever was in the golf bags, a delivery, and whatever else was in the wheat
   ================================================================ */
const SEND = [big('Steve, come in. Steve?', { gap: .5 }), big('…Steve?', { gap: .3 })], RUDE = [crispin('What is that banging?'), big('It’s the locals, sir. They’ve got a gun.'), crispin('How rude.', { gap: .3 }), crispin('So have we.', { gap: .2 })], BRUISE = crispin('Steve, take me home. I bruise easily.', { gap: .1 });
const SHOUT = [big('Attention! You are trespassing on your own land!', { gap: .4 }), dazza('Nah.')], TOLD = [madman('They’ve got guns! Who gives a Steve a gun?'), madman('Get behind something! Not me!')], NAIL = [steve('Why’ve I got a nail gun?', { as: 'steve9', gap: .25 }), big('We ran out of guns, Steve.', { gap: .3 })];
const GRAB = madman('Grab his gun! He’s not using it!'), NAILS = madman('That’s a nail gun. They’ve brought a bloody nail gun.');
const BOSSY = new Quips([big('That’s coming out of your deposit!'), big('Go left! Your other left!'), big('Spread out! Not that far!'), big('Somebody cover Steve!'), big('Who parked there?'), big('There’s no overtime for dying!')], 15), ESK = [madman('They’ve shot the esky! They’ve SHOT the ESKY!'), madman('Not the esky, ya animals!')];
const SI = { hi: simon('Good evening! Somebody has ordered ammunition?'), sorry: simon('Excuse me, please. Thank you. Excuse me.'), mate: steve('Sorry, mate.'), hold: steve('Hold fire! Delivery!'), sign: simon('Please sign here.'), slow: simon('Otherwise I must leave it with a neighbour.'), ta: simon('Danke. Do not be shot, please. It is bad for the reviews.'), left: simon('No signature. I leave it with the neighbour. Good night!'), cheers: steve('Cheers, mate!'), on: steve('Right. Where were we?') };
const WAVES = [['pistol', 'nailer', 'pump'], ['smg', 'sign', 'bomb', 'revolver'], ['rifle', 'sawn', 'smg', 'bomb', 'rifle']];

function* fight(G, fresh) {
  if (fresh) { G.time(23.9); G.dogs(false); G.dead = 'Shot by a bloke called Steve'; night(G); singed(G, SINGED.slice(0, 5)); tip(G, false); G.home('ute', ...UTE); G.stand(47.5, 370, PI + .5); G.put('madman', 44, 358, PI, 'puffed'); N.mate = { t: 0, look: 0, home: [44, 356], sack: rag('madman') }; yield .1; } else { night(G); atLeast(30); }
  const C = N.crew, B = N.blaze; N.loud = true; disarm(G); G.dead = 'Shot by a bloke called Steve'; G.me0(); C.hold = true; const [bx, bz] = CALL, [best, ...bugs] = G.bugs(3); bugs.forEach((w, i) => stand(w, bx + 3.4 + i * 3.1, bz + 3.2 + i * .8, PI - .3 - i * .25));
  const crowd = ['steve7', 'steve8', 'steve9', 'steve10'], stage = () => { audience(best); G.put('bigsteve', bx, bz, PI + .25, 'radio'); radioed(N.kits, 'bigsteve'); G.face('bigsteve', PI + .25); crowd.forEach((k, i) => { G.put(k, bx + 1.6 + i * .85, bz + 1.5 + (i % 2) * .7, PI + .2); G.face(k, PI + .2); }); }; 
  yield* play(G, [G => G.black(function* () { stage(); KEY(['bigsteve'], .5)(); }), place('The other side of the wheat', 'Somebody’s late back'), shot('at', [bx + 1.9, 1.65, bz - 3.1], [bx + .7, 1.2, bz + .5], { to: [[bx + 1.4, 1.55, bz - 2.5], [bx + .5, 1.25, bz + .4]], secs: 6, fov: 40 }), .4, ...SEND,
    KEY(['crispin'], .5), G => { G.pose('bigsteve', 'hips'); G.face('bigsteve', 'crispin'); }, shot('close', 'crispin', { side: -1, tall: .8 }), RUDE[0], KEY(['bigsteve'], .42), shot('close', 'bigsteve'), RUDE[1], KEY(['crispin'], .5), shot('over', 'bigsteve', 'crispin', { back: 1.1, side: .6 }), RUDE[2], RUDE[3],
    // out of the golf bags they come
    G => { G.face('bigsteve', .2); for (const [i, k] of crowd.entries()) { const n = G.who(k), o = { id: ['pistol', 'shotgun', 'nailer', 'smg'][i], pit: 0, rel: 0, low: 1, u: 0 }; G.gunOn(k, o.id); n.sy.arms = Q => { o.low = Math.max(0, o.low - .025); G.gunPose(n.P, o, Q); return true; }; } G.sfx('g_reload', G.who('steve8').pos, .9, .9, 10); G.sfx('g_reload', G.who('steve7').pos, .9, 1.15, 10); }, KEY(crowd, .8), shot('group', crowd, { from: PI + .2, turn: .12, up: -.15 }), 1.3,
    // and he's not stopping for that
    KEY(['crispin'], .5), shot('close', 'crispin', { tall: .8, side: -1 }), BRUISE, G => { trundle(homeward, 6); }, shot('at', [bx + .9, 1.9, bz - 5.4], [bx - 3.6, .9, bz - .6], { to: [[bx + .6, 1.9, bz - 5], [bx - 8, .9, bz - 2.4]], secs: 2.6, fov: 44 }), 2.3, KEY(['steve9'], .7), shot('close', 'steve9', { turn: -.35 }), .2, NAIL[0], KEY(['bigsteve'], .42), shot('close', 'bigsteve'), NAIL[1],
    G => { G.face('bigsteve', PI + .2); G.pose('bigsteve', 'shout'); }, KEY(['bigsteve', ...crowd], .8), shot('at', [bx - 1.5, 1.35, bz - 2.1], [bx + .2, 1.35, bz + .2], { fov: 36 }), SHOUT[0], KEY(['dazza'], .3, 0xffb070), shot('close', 'dazza'), SHOUT[1], .3, must(G => G.black(function* () { KEY(null)(); for (const k of crowd) { const n = G.who(k); n.sy.arms = null; G.gunOn(k, null); G.free(k); } nobody(); G.free('bigsteve'); }))]);
  KEY(null)(); for (const k of crowd) if (G.S0.ppl.get(k)) { G.who(k).sy.arms = null; G.gunOn(k, null); G.free(k); } G.meUp(); G.view(Math.atan2(31 - G.me.x, 442 - G.me.z), .05); arm(G); C.hold = false; G.music('convoy'); G.also(loader(G)); nobody(); G.free('bigsteve');
  let wave = 0, dead = 0; const all = WAVES.flat().length, heads0 = N.heads; N.on = (b, head, how) => { dead++; if (Math.random() < .5) MATE.say(G, G.t); if (dead === all) { G.slow(1.4); } }; N.mate ||= { t: 0, look: 0, home: [44, 356], sack: rag('madman') };
  G.also((function* () { yield .8; for (const l of TOLD) { G.line(l.who, l.text); yield () => !G.talking(); yield .3; } G.toast(G.pc ? 'Space while you’re moving rolls you out of the way' : 'Roll gets you out of the way', 3.6); for (;;) { yield 9; BOSSY.say(G, G.t); } })());
  // the first one of them that drops his
  G.also((function* () { yield () => C.loot.some(q => q.gun && q.t > .5) && !G.talking(); G.line(GRAB.who, GRAB.text); })());
  // one through the esky
  G.also((function* () { yield () => wave > 0 && C.shots > 14 && !G.talking(); G.spray(HIM[0], G.h(...HIM) + .4, HIM[1], .5); G.sfx('g_ric', V.set(HIM[0], .5, HIM[1]).clone(), .7, 1, 20); for (const l of ESK) { G.line(l.who, l.text); yield () => !G.talking(); yield .4; } })());
  G.tags([() => null]); const men = () => C.up.filter(b => b.st !== 'scoot'); G.tags(Array.from({ length: 6 }, (_, i) => () => { const L = men(), b = L[i]; return b && (L.length < 3 && wave >= WAVES.length || N.stale > 24) ? [b.n.pos.x, b.n.pos.y + 2.3, b.n.pos.z] : null; }));
  const goal = () => G.goal('Hold them off', { small: () => `${all - dead} to go`, bar: wheat(G), urgent: () => G.F.hp < 30 }); goal();
  // out of the dark, a few at a time. Nobody's ever just there
  const come = function* (kinds) { const me = G.me, S = FROM.filter(([x, z]) => Math.hypot(x - me.x, z - me.z) > 46 && !B.near(x, z, 3)).sort(() => Math.random() - .5); for (const [i, k] of kinds.entries()) { let b = null; const [x, z] = S[i % Math.min(3, S.length)] || FROM[0]; while (!(b = C.add(k, x + rnd(-3, 3), z + rnd(-3, 3), { loot: undefined }))) yield .5; b.cd = rnd(0, 1); b.alert = true; yield rnd(.4, 1.2); } };
  for (; wave < WAVES.length;) {
    yield* come(WAVES[wave++]); if (wave === WAVES.length) G.also(bolt(G)); let had = -1; N.stale = 0; const at = wave === 2 ? 2 : 1, slow = G.t + 80; yield dt => { const n = men().length; N.stale = n === had ? (N.stale || 0) + dt : 0; had = n; return n <= (wave === WAVES.length ? 0 : at) || G.t > slow && n < 4 && wave < WAVES.length; };
    if (wave === 2) yield* parcelFor(G, goal); else if (wave < WAVES.length) yield 1.2;
  }
  yield () => !C.up.length; N.on = null; G.goal(null); G.music(null); yield 2.4;
}
// Whatever's been living in there has had enough of it, and it's all coming out at once, between you and them. It doesn't much care who's in the way
const BOLT = madman('Here come the rest of ’em! Get out of the road!'), TROD = [steve('Pig! PIG! That’s a PIG!'), steve('It went straight through me!')];
function* bolt(G) {
  const C = N.crew, H = N.pigs; yield 6; yield () => !G.talking(); G.line(BOLT.who, BOLT.text); G.sfx('fa_squeal', V.set(0, 1, 391).clone(), 1, .9, 60); yield .6; let n = 0; H.on = {}; const me = G.me, L = C.up, off = L.length ? clamp(L.reduce((t, b) => t + b.n.pos.z, 0) / L.length - me.z, -15, 15) : 11, want = clamp(me.z + (Math.abs(off) < 8 ? off < 0 ? -8 : 8 : off), 346, 436), z = [0, 3, -3, 6, -6, 9, -9, 13, -13, 18, -18].map(d => want + d).find(q => q > 342 && q < 442 && Math.abs(q - me.z) > 5 && C.about.clear(me.x - 50, q, me.x + 24, q, 1)) ?? want, gone = (a, p, r) => Math.hypot(p.x - a.pos.x, p.z - a.pos.z) < r;
  yield* stampede(G, H, [Math.max(-74, me.x - 50), z - 1], [Math.min(72, me.x + 24), z + 1], G.lite ? 5 : 6, a => {
    const s = Math.sin(a.yaw), c = Math.cos(a.yaw); for (const b of C.list) if (b.up && !b.K.boss && gone(a, b.n.pos, 1.5)) { C.die(b, s, c, { how: 'pig', k: 1.7 }); G.sfx('thud', a.pos, 1, .8, 22); const l = TROD[n++ % 2], q = C.up[0]; if (q && !G.talking()) G.line('steve', l.text, { as: q.key }); }
    if (!a.o.got && !G.dodging && !G.fell && gone(a, me, 1)) { a.o.got = true; G.cop(9, s, c); G.shake(.5); G.sfx('thud', me, 1, .8, 12); }
  });
}
// Somebody has ordered ammunition. They all stop for him. He's only doing his job
function* parcelFor(G, goal) {
  const C = N.crew, at = () => G.me, back = [64, 330]; let x = 65, z = 348; if (!G.hidden(x, z, 60)) [x, z] = [64, 326]; const n = G.put('simon', x, z, PI), box = parcel().mesh(false); n.P.torso.add(box); box.position.set(0, .06, .4); n.sy.arms = Q => { Q.L = Q.R = ['box', [.21, .05, .4]]; return n.sp > .3 || !!box.parent; }; N.simon = box;
  const near = () => Math.hypot(n.pos.x - at().x, n.pos.z - at().z), go = dt => { const e = n.sy.path?.at(-1); if (!e || Math.hypot(e[0] - at().x, e[1] - at().z) > 3) { const d = near() || 1, q = C.about.out({ x: at().x + (n.pos.x - at().x) / d * 1.5, z: at().z + (n.pos.z - at().z) / d * 1.5 }); G.walk('simon', C.about.path(n.pos.x, n.pos.z, q.x, q.z), 4.6, { thru: true }); } return near() < 2.4; };
  G.also((function* () { yield () => near() < 26; yield () => !G.talking(); G.line(SI.hi.who, SI.hi.text); C.truce = true; const b = C.up[0]; yield () => !G.talking(); if (b) G.line('steve', SI.hold.text, { as: b.key }); yield () => !G.talking(); G.line(SI.sorry.who, SI.sorry.text); yield () => !G.talking(); if (C.up[0]) G.line('steve', SI.mate.text, { as: C.up[0].key }); })());
  C.easy *= .5; let t = 0; yield dt => (t += dt) > 30 || go(dt); n.sy.path = null; G.face('simon', 'dazza'); yield () => !G.talking(); C.truce = true; G.line(SI.sign.who, SI.sign.text); G.goal('Sign for it', { to: [n.pos.x, n.pos.z], r: 1.6, bar: wheat(G) });
  const got = G.btn('Sign for it', () => near() < 3.6, 'good'); let left = 16, told = false, ok = false; try { yield dt => { left -= dt; if (left < 8 && !told) { told = true; G.line(SI.slow.who, SI.slow.text); } if (near() > 2.9) go(dt); else if (n.sy.path) { n.sy.path = null; G.face('simon', 'dazza'); } return (ok = got()) || left <= 0; }; } finally { got.off(); } n.sy.path = null;
  if (ok) { for (const k in G.carried) G.grab(k, Math.ceil(BOX[k] * 1.6)); G.toast('Ammo for everything you’ve got', 2); G.sfx('g_reload', at(), .9, 1.1, 8); G.bill('Ammunition, delivered after hours', 85); G.line(SI.ta.who, SI.ta.text); } else { G.line(SI.left.who, SI.left.text); } box.removeFromParent(); box.geometry.dispose(); n.sy.arms = null; G.walk('simon', C.about.path(n.pos.x, n.pos.z, ...back), 3.2, { thru: true }); goal(); C.easy *= 2;
  yield () => !G.talking(); yield .5; if (!ok && C.up[0]) G.line('steve', SI.cheers.text, { as: C.up[0].key }); else if (C.up[0] && C.truce) { G.line('steve', SI.on.text, { as: C.up[0].key }); yield () => !G.talking(); } C.truce = false; G.also((function* () { yield () => !n.sy?.path; G.free('simon'); })());
}

/* ================================================================
   4. Steve from Grounds
   ================================================================ */
const SENT = [big('Right. Send in Grounds!'), steve('Which one’s Grounds?', { as: 'steve11' }), big('Steve from Grounds!', { gap: .3 })], LAWN = [grounds('Who’s been walking on my grass?', { gap: .3 }), madman('It’s WHEAT, ya dickhead!', { gap: .2 })];
const TANKS = madman('His tank! Shoot him in the bloody tank!'), OI = new Quips([madman('Oi! Dandelion! Over here!'), madman('Your edging’s shit!'), madman('I’ve seen better lawns on a boat!'), madman('Oi! Lawnmower Man!')], 1), GO = madman('Now! Get round the back of him!');

function* burner(G, fresh) {
  if (fresh) { G.time(24.2 - 24); G.dogs(false); night(G); singed(G, SINGED); tip(G, false); G.home('ute', ...UTE); G.stand(43, 377, PI + .5); G.put('madman', 44, 360, PI, 'puffed'); N.mate = { t: 0, look: 0, home: [44, 358], sack: rag('madman') }; N.kit = { shotgun: [6, 30], smg: [32, 96], revolver: [6, 18] }; yield .1; } else { night(G); atLeast(24); }
  const C = N.crew, B = N.blaze; N.loud = true; disarm(G); G.dead = 'Edged by Steve from Grounds'; G.me0(); C.hold = true; if (G.F.hp < 100) G.heal(100); const me = G.me.clone(), a0 = Math.atan2(23 - me.x, 416 - me.z), a = [0, .3, -.3, .6, -.6, .9, -.9, 1.3, -1.3].map(q => a0 + q).find(q => C.about.clear(me.x + Math.sin(q) * 17, me.z + Math.cos(q) * 17, me.x + Math.sin(q) * 31, me.z + Math.cos(q) * 31, 1.3)) ?? a0, at = [me.x + Math.sin(a) * 25, me.z + Math.cos(a) * 25], b = C.add('grounds', ...at, { key: 'grounds', yaw: a + PI }), n = b.n;
  // he comes out of it with the paddock burning behind him, over what it's been through already
  for (let i = -6; i < 10; i += 2) B.fire.scar(at[0] - Math.sin(a) * i, at[1] - Math.cos(a) * i, 2.7);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) B.fire.light(at[0] + Math.sin(a) * 4 + Math.cos(a) * s * (1 + i * 2), at[1] + Math.cos(a) * 4 - Math.sin(a) * s * (1 + i * 2), 1.4); n.sy.think = null; const [bx, bz] = CALL;
  yield* play(G, [G => G.black(function* () { G.put('bigsteve', bx, bz, .2, 'hips'); G.put('steve11', bx + 1.5, bz + .7, -1.4); KEY(['bigsteve', 'steve11'], .6)(); }), place('The other side of the wheat', 'Running out of Steves'), shot('two', 'bigsteve', 'steve11'), .3, ...SENT, G => G.black(function* () { KEY(['grounds'], .85, 0xffa050)(); G.put('grounds', at[0] + Math.sin(a) * 5, at[1] + Math.cos(a) * 5, a + PI); G.walk('grounds', at, 1.5, { thru: true }); }),
    shot('at', [at[0] - Math.sin(a) * 6 + Math.cos(a) * .8, .75, at[1] - Math.cos(a) * 6 - Math.sin(a) * .8], [at[0], 1.35, at[1]], { to: [[at[0] - Math.sin(a) * 4.2 + Math.cos(a) * .6, .6, at[1] - Math.cos(a) * 4.2 - Math.sin(a) * .6], [at[0], 1.45, at[1]]], secs: 5, fov: 44 }), 2.2, LAWN[0], G => { N.jet = 1.6; }, 1.3, KEY(['madman'], .4, 0xffb070), shot('close', 'madman'), LAWN[1], must(G => { KEY(null)(); G.free('bigsteve'); G.free('steve11'); })]);
  KEY(null)(); N.jet = 0; G.free('bigsteve'); G.free('steve11'); G.put('grounds', ...at, a + PI); Object.assign(n.sy, { think: dt => C.think(b, dt), arms: Q => C.pose(b, Q), ow: (_, d, h) => C.belted(b, d, h), solid: true }); G.meUp(); G.view(a, .05); arm(G); C.hold = false; b.cd = 1.2; G.music('pursuit'); G.also(loader(G));
  const pals = []; N.on = (q, head) => { if (q === b) { G.slow(2.2); G.bill('One flamethrower', 0); } else MATE.say(G, G.t); };
  G.tags([() => b.up && b.n.pos.distanceTo(G.me) > 14 ? [n.pos.x, n.pos.y + 2.5, n.pos.z] : null]); G.goal('Get round behind him. The gas is on his back', { bar: ['His gas', () => clamp(b.gas / 95, 0, 1)], urgent: () => G.F.hp < 30 });
  // Madman gets him to turn round, every now and then, and there's a couple of others about
  G.also((function* () { yield 2.5; yield () => !G.talking(); G.line(TANKS.who, TANKS.text); yield 9; for (let i = 0; b.up; i++) { yield () => !G.talking(); OI.say(G, G.t, true); N.mate = null; const m = G.who('madman'); m.sy.path = null; m.sy.pose = 'wild'; const w = n.yaw + PI + rnd(-.6, .6), q = C.about.out({ x: clamp(n.pos.x + Math.sin(w) * 13, 5, 59), z: clamp(n.pos.z + Math.cos(w) * 13, 348, 442) }, .8); G.put('madman', q.x, q.z, w + PI, 'wild'); let t = 5.2; b.after = () => t > 0 ? N.toMadman(b) : 0; yield 1; G.line(GO.who, GO.text); yield dt => (t -= dt) <= 0; b.after = null; m.sy.pose = ''; N.mate = { t: 0, look: 0, home: [44, 358], sack: rag('madman') }; if (i > 1) b.mad = false; yield Math.max(6, 11 - i * 2); } })());
  G.also((function* () { for (;;) { yield 7; if (!b.up) return; if (C.up.length < 2) { const S = FROM.filter(([x, z]) => Math.hypot(x - G.me.x, z - G.me.z) > 46); const [x, z] = any(S); const q = C.add(any(['pistol', 'pump', 'smg', 'nailer', 'revolver']), x, z, {}); if (q) { q.alert = true; pals.push(q); } yield 12; } } })());
  yield () => !b.up; yield .1; for (const q of C.up) { q.st = 'flee'; const [x, z] = FROM[1]; q.to = [x, z]; q.t = 0; } G.goal(null); G.music(null); yield 3.4;
}

/* ================================================================
   5. Heads down, boys
   ================================================================ */
const YARD = [madman('Dazza! It’s heading for Angus’s place!', { gap: .3 }), madman('Angus! Wheat’s on fire, and it’s coming your way! Get the plane up and dump the lot on it!', { gap: .4 }), angus('Heads down, boys.', { gap: .2 })];
const SOAKED = [madman('It’s out! You bloody beauty, Angus!', { gap: .5 }), madman('Is that water?', { gap: .3 }), angus('Pig shit. It’s all that was mixed.', { gap: .4 }), dazza('…Mate.', { gap: .3 }), madman('Well. It’s out.', { gap: .5 })];
const LOTS = [madman('That’s a lot of Steves.', { gap: .4 }), dima('Pigs will be so happy.', { gap: .3 }), madman('Where’d ya get a barrow that big?')], CARD = [crispin('How many have we lost?'), big('All of them, sir. The agency wants to know if we’d like the same again.'), crispin('Are they cheaper by the dozen?'), big('They do a loyalty card.', { gap: .3 }), crispin('Get two dozen.', { gap: .4 }), crispin('And fetch me the surveyor.', { gap: .5 })];

function* dawn(G, fresh) {
  if (fresh) { G.time(.3); G.dogs(false); night(G); singed(G, SINGED); tip(G, false); G.home('ute', ...UTE); G.stand(41, 362, WEST - .6); } else night(G);
  disarm(G); rag('madman', false); N.mate = null; const C = N.crew, B = N.blaze, F = B.fire, saved = F.standing; G.star(0, saved >= .75); G.star(1, N.heads >= 8); G.bill('Wheat, toasted', (1 - saved) * 26000); N.over = true; C.hold = true;
  // wet: they were stood a bit close. out: that's the lot of it, not a flame left
  const A0 = [47.2, 359.4], A1 = [47.2, 361.2]; let dark = false, drip = 0; const wet = () => { if (dark) return; dark = true; G.muck('madman'); G.muck('dazza'); drip = 9; G.WPN.clod.m.material.color.setHex(0x2b1b0a); G.sySfx('splat', G.me, .9, .8, 16); }, out = () => { F.douse(); B.pools.length = 0; B.haze = 1; };
  G.also((function* () { for (;;) { const dt = yield* tick(); if (drip <= 0) continue; drip -= dt; for (const [x, z] of [A0, A1]) if (Math.random() < dt * (3 + drip * 5)) G.part('clod', x + rnd(-.25, .25), G.h(x, z) + rnd(.7, 1.8), z + rnd(-.25, .25), .6, 0, -.4, 0); } })());
  // the front of it: it's come right through the wheat and out of this side, and it's going along the stubble now
  const FRONT = Array.from({ length: 10 }, (_, i) => [34 + Math.sin(i * 2.1) * 1.5, 346 + i * 3.5]), black = (x, z, r) => { const W = G.wheat.grid; for (let a = x - r; a <= x + r; a += 1.5) for (let b = z - r; b <= z + r; b += 1.5) { const k = W.at(a, b); if (k >= 0 && !left(a, b) && Math.hypot(a - x, b - z) < r) G.wheat.look(k, 2); } }, both = p => { for (const w of ['dazza', 'madman']) G.pose(w, p); }; let slop, fl;
  yield* play(G, [G => G.black(function* () {
      G.me0(...A0, WEST + .3, ''); G.put('madman', ...A1, WEST - .1); G.free('simon'); nobody(); B.pools.length = 0; B.haze = .22; F.rate = .06; slop = new Slop(G, G.lite ? 300 : 640);
      FRONT.forEach(([x, z], i) => { B.pools.push({ x, z, r: 2.7, life: 99, t: 1, y: G.h(x, z), s: i * 7.3, n: 6 }); black(x - .6, z, 2.6); F.scar(x - 14, z, 4.4); F.scar(x - 19.5, z, 4); for (const d of [3.4, 6, 8.8]) F.light(x - d, z, 1.7); }); yield .5;
    }), place('The wheat paddock', 'Gone midnight'), shot('at', [53.9, 1.95, 355.6], [36, 1.5, 367.6], { to: [[52.8, 1.85, 356.2], [36, 1.6, 368]], secs: 5, fov: 46 }), .9, G => { G.pose('madman', 'wild'); }, YARD[0], KEY(['madman'], .4, 0xff9a4a), G => { G.pose('madman', 'phone'); }, shot('close', 'madman'), YARD[1],
    // he's got to get out of bed first. They do what they can
    G => G.black(function* () { KEY(null)(); const q = WEST - .1; G.me0(38.4, 361.6, q, 'beat'); G.put('madman', 38.6, 364.6, q, 'beat'); rag('dazza'); rag('madman'); G.plane('duster', 95, 660, PI); G.seat('angus', 'duster', -1); G.who('angus').sy.out = true; }), place('The wheat paddock', 'Ten minutes later'), shot('at', [44.6, 1.9, 358.4], [37.6, 1.15, 363.6], { to: [[44.1, 1.8, 358.8], [37.6, 1.15, 363.6]], secs: 3, fov: 46 }), 2.1,
    // here he comes: right along it, with the tank open
    G => { fl = fly(G, slop, wet, out); UP(.9)(); }, ...PILOT, .3, YARD[2], function* () { yield () => fl.t > -1.3 || G.skipped(); },
    G => { KEY(null)(); rag('dazza', false); rag('madman', false); G.me0(...A0, WEST + .3, ''); G.put('madman', ...A1, WEST - .1); }, shot('at', [55.6, 2.2, 354.6], [41, 6.5, 400], { to: [[56, 2.3, 355.6], [35.5, 2.3, 364.5]], secs: 5.6, fov: 50 }), function* () { yield () => fl.t > 1.5 || G.skipped(); }, G => { both('duck'); }, function* () { yield () => fl.t > 5.7 || G.skipped(); },
    G => { out(); G.pose('dazza', ''); G.pose('madman', 'cheer'); }, KEY(['dazza', 'madman'], .7, 0xe6ddc8), shot('at', [52.7, 1.8, 355.9], [36, 1.1, 368.4], { to: [[52.2, 1.75, 356.4], [36, 1.1, 368.8]], secs: 5, fov: 44 }), .7, SOAKED[0], G => { G.pose('madman', ''); }, KEY(['dazza', 'madman'], 1.25, 0xf0e4c8), shot('at', [43.9, 1.35, 360], [47.4, 1.15, 360.4], { fov: 40 }), .8, SOAKED[1], UP(.9), shot('car', 'duster', [1.55, 2.66, .3], [.02, 2.47, -.16], { fov: 30 }), .2, SOAKED[2], KEY(['dazza', 'madman'], 1.25, 0xf0e4c8), shot('at', [43.9, 1.35, 360], [47.4, 1.15, 360.4], { fov: 40 }), .3, ...SOAKED.slice(3),
    must(G => G.black(function* () { wet(); out(); both(''); N.plane = null; G.fly('duster', null); KEY(null)(); G.free('angus'); G.home('duster'); G.time(6.15); G.muck(null, false); drip = 0; G.WPN.clod.m.material.color.setHex(0x6b5136); C.clear(); laid(G); G.me0(52.6, 364.3, .1, 'hips'); G.put('madman', 54.2, 364.1, 0, 'hips'); G.put('dima', 56.2, 365, -.5, ''); G.free('simon'); }))]);
  if (!dark) wet(); out(); yield* play(G, [place('The wheat paddock', 'Sun-up'), shot('at', [53.7, 2.9, 358.2], [54.6, .5, 376], { to: [[53.9, 2.1, 359.6], [54.6, .7, 376]], secs: 7, fov: 46 }), 1.3, LOTS[0], shot('group', ['dazza', 'madman', 'dima'], { from: 0 }), LOTS[1], LOTS[2], .3,
    // and at his place, with it still going up over the trees behind them
    G => G.black(function* () { G.time(6.6); G.put('crispin', AT[0] + SIDE[0] * .85, AT[1] + SIDE[1] * .85, 0, 'hips'); G.put('bigsteve', AT[0] - SIDE[0] * .85, AT[1] - SIDE[1] * .85, 0, 'clip'); G.face('crispin', 'bigsteve'); G.face('bigsteve', 'crispin'); smoking(G); }), place('Dustwater Springs', 'Breakfast time'), shot('at', R3(-5.2, 1.75, .5), R3(4, 2.3, .2), { to: [R3(-4.4, 1.7, .4), R3(4, 2.2, .1)], secs: 4, fov: 42 }), .9, CARD[0], CARD[1], shot('close', 'crispin'), CARD[2], shot('close', 'bigsteve'), CARD[3], shot('over', 'bigsteve', 'crispin'), CARD[4], CARD[5], .4]);
}
// Angus, in the plane, from just off the end of the wing. (The light's up there with him: y's how high the plane is)
const UP = k => () => KEY(['angus'], k * 1.5, 0xffe2b0, () => N.G.VEH.duster.st.pos.y + 2.1)(), PILOT = [shot('car', 'duster', [1.05, 2.64, 1.05], [.02, 2.47, -.12], { fov: 33 })];
// Out the front at Crispin's, and which way the farm is from there: that far towards it, that high, and that far across
const AT = [0, 0], AWAY = [0, 0], SIDE = [0, 0]; { const [x, z] = PL.spot(50, -12), d = Math.hypot(20 - x, 400 - z); AT[0] = x; AT[1] = z; AWAY[0] = (20 - x) / d; AWAY[1] = (400 - z) / d; SIDE[0] = AWAY[1]; SIDE[1] = -AWAY[0]; }
const R3 = (f, y, l) => [AT[0] + AWAY[0] * f + SIDE[0] * l, PL.PLACE.y + y, AT[1] + AWAY[1] * f + SIDE[1] * l];
function smoking(G) { const B = N.blaze; for (let i = 0; i < 26; i++) { const u = i / 25, [x, , z] = R3(170, 0, -6 + u * 34 + rnd(-4, 4)); B.smoke(x, 5 + u * 46, z, 7 + u * 11, 45, { glow: 0, grey: rnd(.24, .34), vy: .35, vx: .5, thick: .85 }); } }
// Down the paddock at about head height, right along the front of it with the tank open. It goes out where that lands, and there's steam coming off it. Gives back how long he's been at it
function fly(G, slop, wet, out) {
  const B = N.blaze, F = B.fire, h = G.hum('duster', 60), S = { t: -4.6 }; let mist = 0, heard = 0; const hot = [];      // (hot: what's been put out, and is still steaming)
  G.fly('duster', (st, dt) => {
    const t = S.t += dt, v = 38, z = 484 - t * v, x = 32.6 + Math.sin(t * .5) * 1.2, y = G.h(x, clamp(z, 300, 480)) + 9 + Math.max(0, 352 - z) * .28 + Math.max(0, z - 442) * .22; st.pos.set(x, y, z); st.yaw = PI; st.pitch = z < 352 ? -.16 : z > 442 ? .12 : 0; st.roll = Math.sin(t * 1.3) * .05; st.landed = false; st.spd = v; st.vel.set(0, 0, -v); h.at(st.pos, G.camera.position.distanceTo(st.pos) < 9 ? .45 : 1.5 * clamp((z - 110) / 170, 0, 1), 1.05 - clamp((st.pos.z - G.camera.position.z) / -400, -.1, .1));
    if (z < 416 && z > 330) { B.haze = 0; for (let i = (G.lite ? 330 : 700) * dt + Math.random(); i >= 1; i--) slop.drop(x + (Math.random() < .8 ? rnd(-6, 6) : rnd(4, 17)), y - rnd(.7, 1.3), z + rnd(-2.5, 1), rnd(-1.4, 2.2), -rnd(4, 8), -rnd(10, 18)); if ((mist += dt) > (G.lite ? .034 : .015)) { mist = 0; B.smoke(x + rnd(-5.5, 5.5), y - rnd(1, 2), z + rnd(-1, 1), rnd(1.7, 3), rnd(1.1, 1.7), { glow: 0, muck: 1, vx: rnd(-1, 2), vy: -6.5 - rnd(0, 3), vz: -14, thick: 1 }); } }
    // (it's a good half a second behind him by the time it's down)
    const land = z + 20; if (z < 392) { F.douse((a, b) => b > land); for (const p of [...B.pools]) if (p.z > land) { B.pools.splice(B.pools.indexOf(p), 1); hot.push([p.x, p.z, 0]); if (heard < 3 && p.z < 384 - heard * 15) { heard++; G.sySfx('douse', V.set(p.x, G.h(p.x, p.z) + 1, p.z).clone(), 1, 1.02 - heard * .09, 26); } } } if (z < 338) wet(); if (z < 298) out(); if (z < -700) { G.fly('duster', null); h.stop(); }
  }); G.also((function* () { for (;;) { const dt = yield* tick(); slop.step(dt); for (const q of hot) { q[2] += dt; if (Math.random() < dt * (G.lite ? 1.8 : 4) * Math.exp(-q[2] / 3.4)) B.smoke(q[0] + rnd(-3, 3), G.h(q[0], q[1]) + rnd(.2, .9), q[1] + rnd(-2.6, 2.6), rnd(1.5, 2.8), rnd(2.4, 4), { glow: 0, grey: rnd(.5, .72), vy: rnd(1.3, 3), vx: rnd(.1, 1.2), thick: .4 }); } } })()); return S;
}
// everybody who's left, in two rows, with a sheet over them, and the first two in the barrow
function laid(G) {
  const k = new FP.Kit(), sheet = 0xd8d3c4, boot = 0x17181b, y0 = G.h(54, 370); for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, x = 54.5 + s * 1.7, z = 368.4 + Math.floor(i / 2) * 1.5, y = G.h(x, z) - y0; k.ball(.5, sheet, x, y + .1, z, 1.72, .36, .52, 14).ball(.16, sheet, x + s * .78, y + .16, z, 1, .8, 1, 10); for (const q of [1, -1]) k.box(.09, .24, .1, boot, x - s * .95, y + .12, z + q * .11, 0, 0, s * .25); } const m = G.prop(k.mesh()); m.position.y = y0;
  const b = new FP.Kit(), g = 0x2f5a3c, h = 0x8a6a42; b.box(.62, .05, .9, g, 0, .5, 0).box(.05, .26, .96, g, .33, .62, 0, 0, 0, -.25).box(.05, .26, .96, g, -.33, .62, 0, 0, 0, .25).box(.7, .28, .05, g, 0, .62, .48, .3).tube(.2, .09, 0x17181b, 0, .2, .66, 0, 0, HP, 16).ball(.3, sheet, 0, .74, .05, .9, .6, 1.5, 12).ball(.27, sheet, .06, .9, .1, .9, .6, 1.5, 12); for (const s of [1, -1]) { b.tube(.022, 1.7, h, s * .26, .47, -.32, HP - .08, 0, 0, 8).box(.04, .46, .04, g, s * .26, .24, -.32); for (const q of [0, 1]) b.box(.1, .11, .25, boot, s * .12 + q * .05, .8 + q * .17, -.72 - q * .05, -.3); } const w = G.prop(b.mesh()); w.position.set(57.4, G.h(57.4, 366.1), 366.1); w.rotation.y = -2.5;
}

export const NIGHT = [pigs, post, fight, burner, dawn];
