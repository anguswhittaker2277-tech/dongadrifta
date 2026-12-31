// Night Shift. White Suit's men come at night to burn the cotton, and Madman's nan's shotgun is all there is between them and it. The hunt
// through the rows, the gunfight round the bales, Steve from Grounds, and what the plane had in its tank. The fire's in story-fire.mjs and the
// men with guns are in story-guns.mjs. What G can do is in syHost in index.html, as it is for the rest of the story (see story-acts.mjs).
import * as THREE from 'three';
import { voice, shot, must, pick, play, Quips } from './story.mjs?v=6';
import * as FP from './fun-props.mjs?v=5';
import { PERCH, perch } from './seats.mjs?v=6';
import { Blaze, Slop } from './story-fire.mjs?v=1';
import { Crew, CAN } from './story-guns.mjs?v=1';

const PI = Math.PI, HP = PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a), face = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]), any = L => L[Math.floor(Math.random() * L.length)];
function* tick() { return yield dt => dt || false; }
const madman = voice('madman'), dazza = voice('dazza'), steve = voice('steve'), big = voice('bigsteve'), crispin = voice('crispin'), simon = voice('simon'), angus = voice('angus'), dima = voice('dima'), grounds = voice('grounds');
const V = new THREE.Vector3(), W = new THREE.Vector3();

/* ---------- where it all is: the end of the cotton nearest the yard ---------- */
const WEST = -HP, EDGE = z => 3 + (z - 146) * .207;      // (how far across the cotton starts, that far down)
const YOU = [16.4, 171.1], HIM = [16.4, 173.1], ESKY = [16.95, 172.1], LAMP = [14.9, 172.15], UTE = [25.2, 176.5, .22], CALL = [-14, 296];
// two strips of it have been picked already, and what came off them's still lying there
const picked = (x, z) => { const a = EDGE(z) - x; return z > 177 && z < 252 && (a < 13.5 || a > 30 && a < 43); };
const ROUND = [[6.5, 184.5, .1], [2.6, 194, 1.3], [11.5, 200.5, .4], [5, 210, .05], [14.5, 217.5, 1.5], [8.6, 228, .3], [18.5, 238, .1], [-23, 190.5, .2], [-19.5, 204.5, 1.4], [-23, 218, .1], [-13.5, 233.5, .5]];
const FROM = [[-22, 290], [4, 292], [30, 296], [-56, 272], [-72, 238], [-74, 204], [40, 272], [-66, 170]];      // (out in the dark, where they come from)

/* ---------- how people hold themselves ---------- */
const hold = (t, at, f, p, e, part = 'bar') => { t.at.set(...at); t.f.set(...f); t.p.set(...p); t.e.set(...e); t.part = part; return ['fist', 1]; };
// a burning stick, held up out in front, and tipped down into the cotton (o: how far). And something heavy by its handle
const TORCH = (P, s, t, o = 0) => hold(t, [.2 - o * .06, .34 - o * .42, .42 + o * .12], [-.1, -.1 - o * .5, 1], [-1, 0, -.1], [.7, -.7, -.2]), LUG = (P, s, t) => hold(t, [.17, -.42, .05], [0, -.35, .94], [-1, 0, 0], [.5, .1, -.85]);
const sip = t => { const u = (t % 7.5) / 7.5; return u < .62 ? 0 : Math.sin((u - .62) / .38 * PI) ** .7; };
export const POSES = {
  // down low with their hands over their heads
  duck: Q => { Object.assign(Q, { L: 'crown', R: 'crown', torsoX: .62, headX: .3, hipL: -1.15, hipR: -.75, kneeL: 1.6, kneeR: 1.5 }); Q.bodyY -= .24; },
  // in a camp chair with a cold one
  camp: (Q, t, k, m, n) => { perch(n.P, n.s || .9, PERCH.bench, Q); if (n.root) Q.bodyY += .78; Object.assign(Q, { L: 'thigh', R: ['tin', k ? 0 : sip(t)], headX: k ? -.05 : -.12 * sip(t) - .02 }); return [0, 0]; },
  // beating at it with a wet sack
  beat: (Q, t) => { const w = Math.sin(t * 6.5); Object.assign(Q, { shLx: -1.7 - w * .9, shRx: -1.7 - w * .9, shLz: -.12, shRz: .12, elL: -.35, elR: -.35, gL: 'fist', gR: 'fist', torsoX: .35 - w * .3, hipL: -.4, hipR: .15, kneeL: .5, kneeR: .3, headX: .1 }); return [0, 0]; },
};

/* ---------- things ---------- */
const chair = col => { const k = new FP.Kit(), g = 0x33383c; k.box(.54, .03, .5, col, 0, .45, 0).box(.54, .58, .03, col, 0, .77, -.26, -.18); for (const s of [1, -1]) k.tube(.012, .84, g, s * .27, .34, .02, .78, 0, 0, 8).tube(.012, .84, g, s * .27, .34, .02, -.78, 0, 0, 8).tube(.012, .66, g, s * .27, .76, -.25, -.18, 0, 0, 8).box(.07, .025, .48, col, s * .3, .67, 0).tube(.012, .24, g, s * .3, .56, .2, 0, 0, 0, 8); return k; };
const esky = () => new FP.Kit().box(.62, .34, .38, 0x2f6fb5, 0, .19, 0).box(.64, .07, .4, 0xf3f5f6, 0, .39, 0).box(.2, .025, .05, 0xd9dee0, 0, .435, 0).tube(.022, .5, 0xd9dee0, 0, .3, .205, 0, 0, HP, 8);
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
    this.G = G; const lite = G.lite, B = this.blaze = new Blaze(G, { x0: -84, x1: 40, z0: 148, z1: 282, wind: [.35, .5] }); B.fire.rate = .125; B.fire.pick(picked); for (const [x, z] of ROUND) B.fire.flat(x, z, 2);
    this.crew = new Crew(G, { keys: Array.from({ length: 13 }, (_, i) => 'steve' + (i + 1)), blaze: B, on: { dead: (b, head, how) => this.lost(b, head, how), say: (what, b) => this.chat(what, b), hurt: () => { this.crew.truce = false; }, chuck: () => CHUCK.say(G, G.t, true) }, wall: (x, z) => x > EDGE(z) + 15 || z < 143 });
    for (const [x, z, yaw] of ROUND) { const M = G.bale(x, z, yaw); this.mods ||= []; this.mods.push(M); } const m = G.module(); if (m) { const I = new THREE.InstancedMesh(m.geometry, m.material, ROUND.length), o = new THREE.Object3D(); this.mods.forEach((M, i) => { o.position.copy(M.pos); o.rotation.set(0, ROUND[i][2], 0); o.updateMatrix(); I.setMatrixAt(i, o.matrix); }); I.castShadow = I.receiveShadow = G.high; G.prop(I); I.computeBoundingSphere(); }
    this.t = 0; this.heads = 0; this.torches = []; this.shot = G.ammo; this.mate = null; this.quiet = 0; this.lit = -9; this.star = 0; this.was = 1; this.gun = [6, 18];
    // the camp
    const put = (o, x, z, yaw = 0, y = 0) => { G.prop(o); o.position.set(x, G.h(x, z) + y, z); o.rotation.y = yaw; return o; }; this.chairs = [put(chair(0x2f6d4a).mesh(), ...YOU, WEST), put(chair(0xb8322a).mesh(), ...HIM, WEST)]; put(esky().mesh(), ...ESKY, WEST + .1); this.lamp = put(lantern().mesh(false), ...LAMP); const glow = put(new THREE.Mesh(new THREE.SphereGeometry(.052, 12, 8).scale(1, 1.6, 1), new THREE.MeshBasicMaterial({ color: 0xffd58a, fog: false })), ...LAMP, 0, .15); glow.userData.own = true;
    const e = new FP.Kit(); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .34 + (i % 5) * .13, up = i % 3; e.tube(.033, .118, i % 4 ? 0xc9ced2 : 0x2f6d4a, HIM[0] + Math.cos(a) * r - .1, up ? .035 : .06, HIM[1] + .55 + Math.sin(a) * r * .8, up ? HP : 0, 0, up ? a : 0, 10); } put(e.mesh(false), 0, 0);
  }
  /* ---------- every step of it ---------- */
  step(dt) {
    const { G, blaze: B, crew: C } = this; this.t += dt; C.step(dt);
    for (const T of [...this.torches]) this.burnTorch(T, dt); for (const b of C.list) if (b.up && b.gun.id && b.gun.id !== 'flamer') { b.n.P.head.getWorldPosition(V); const f = b.st === 'aim' ? 1 : 0; B.spot(V.x + Math.sin(b.n.yaw) * .13, V.y + .17, V.z + Math.cos(b.n.yaw) * .13, .5 + f * .6, .62 + f * .3, [.78, .9, 1]); }
    if (this.lamp.visible) B.lamps.push([LAMP[0], G.h(...LAMP) + .5, LAMP[1], .32, 0]); this.madman(dt); G.beam(!G.S0.scene); if (G.S0.scene && this.key) this.light(); if (this.jet > 0) this.squirt(dt); B.step(dt);
    // crickets, till the shooting starts
    (this.bugs ||= G.hum('crickets', 40)).at(G.camera.position, this.loud ? 0 : .3);
    // in the thick of it yourself
    if (!G.S0.scene && !G.S0.end && (this.lit -= dt) <= 0) { this.lit = .2; const p = G.me; if (B.near(p.x, p.z, .62)) { G.singe(G.dodging ? 1.4 : 3.6); if (!(this.ow > this.t)) { this.ow = this.t + 9; G.toast('You’re standing in it', 1.6); } } }
    if (!G.S0.scene && !G.S0.end) { const p = G.me, off = Math.max(-84 - p.x, p.x - 62, 118 - p.z, p.z - 318); this.gone = off > 0 ? (this.gone || 0) + dt : 0; if (this.gone > 14) G.fail('You left them to it'); else if (this.gone > 0 && Math.floor(this.gone / 4) !== Math.floor((this.gone - dt) / 4)) G.toast('The cotton’s back that way', 2.4); }
    const n = G.ammo, bang = n < this.shot; this.shot = n; if (bang) this.onshot?.();
    if (!this.over && B.fire.standing < KEEP) { this.over = true; G.fail('The cotton’s gone'); }
  }
  // showing off, in the scene he turns up in
  squirt(dt) { const n = this.G.S0.ppl.get('grounds'); if (!n || !n.P.gun) return; this.jet -= dt; (this.hiss ||= this.G.hum('jet', 20)).at(n.pos, this.jet > .15 ? 1.1 : 0); const t = this.t, u0 = Math.min(1, (1.6 - this.jet) * 3), b = this.crew?.list.find(q => q.K.boss), a = n.yaw + (b?.rel ?? .9), k = Math.min(1, dt * 12); if (b) { b.low -= b.low * k; b.rel += (1.15 - b.rel) * k; b.pit += (.12 - b.pit) * k; } n.P.gun.getWorldPosition(V); for (let i = 0; i < 9; i++) { const u = (t * 1.9 + i / 9) % 1, r = .8 + u * 6 * u0; this.blaze.flame(V.x + Math.sin(a) * r, V.y - .3 + u * u * .9, V.z + Math.cos(a) * r, .35 + u * 1.7, .5 + u * 2.1, 1 - u * .45, i * 1.7, i === 4 ? 1.1 : 0); } }
  light() { const { G, key: { who, k, c } } = this, p = G.camera.position; let x = 0, z = 0; for (const w of who) { const q = w === 'dazza' ? G.me : G.who(w).pos; x += q.x / who.length; z += q.z / who.length; } const dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz) || 1; G.lamp([x + (dx * 2.2 + dz * 2.6) / l, G.h(x, z) + 3, z + (dz * 2.2 - dx * 2.6) / l], 44 * k, c); }      // (off to one side and up a bit: straight on, all you see of Madman's sunnies is two white squares)
  get burnt() { return clamp((1 - this.blaze.fire.standing) / (1 - KEEP), 0, 1); }

  /* ---------- torches ---------- */
  // Somebody with a torch in one hand, and maybe a can of petrol in the other
  give(b, can) {
    const { G } = this, T = { b, o: G.give(b.key, 'R', [TORCH, 0], G.prop(torch().mesh(false)), [0, 0, 0], [0, .02, 0]), tip: 0, up: true }; b.torch = T; this.torches.push(T); b.act = Q => { Q.R = [TORCH, T.tip]; if (T.swing > 0) { const u = 1 - T.swing / .5; Object.assign(Q, { R: null, shRx: u < .45 ? -2.9 : -2.9 + (u - .45) * 4.6, shRz: -.1, elR: -.3, torsoY: .5 - u, gR: 'fist' }); } if (b.can) Q.L = LUG; if (T.tip > .2 && b.n.sp < .3) Q.torsoX = .32 * T.tip; return true; };
    if (can) { b.can = true; b.gas = 16; b.tank = G.give(b.key, 'L', LUG, G.prop(CAN().mesh(false)), [0, 0, 0], [0, -.2, 0]); b.TT = { on: () => b.up && b.gas > 0, at: v => b.tank.getWorldPosition(v), r: .24, tall: .06, hot: () => false, shot: (p, d) => this.crew.tanked(b, p, d), b }; this.crew.targets.push(b.TT); } return b;
  }
  burnTorch(T, dt) {
    const { G, blaze: B } = this, b = T.b; if (T.up) { T.o.updateWorldMatrix(true, false); V.set(0, .47, 0).applyMatrix4(T.o.matrixWorld); T.swing = Math.max(0, (T.swing || 0) - dt); if (b.n.root.visible) B.flame(V.x, V.y - .06, V.z, .34, .62, 1, b.ph, .5); if (!b.up) this.dropTorch(T); return; }
    // on the ground, till it's burnt out
    if ((T.left -= dt) <= 0) { this.torches.splice(this.torches.indexOf(T), 1); T.o.visible = false; return; } B.flame(T.x, T.y, T.z, .4, .5, Math.min(1, T.left), 3, .28 * Math.min(1, T.left));
  }
  dropTorch(T) { const { G, blaze: B } = this, p = T.b.n.pos, o = T.o; T.up = false; G.scene.attach(o); T.x = p.x + rnd(-.5, .5); T.z = p.z + rnd(-.5, .5); T.y = G.h(T.x, T.z) + .06; o.position.set(T.x, T.y, T.z); o.rotation.set(HP - .06, rnd(0, 6), 0); if (T.b.can && T.b.tank.parent !== G.scene) { G.scene.attach(T.b.tank); T.b.tank.position.set(T.x + .4, T.y + .12, T.z + .2); T.b.tank.rotation.set(0, 0, HP); if (T.b.how === 'boom' || T.b.gas <= 0) T.b.tank.visible = false; } if (T.b.hush) T.left = .6; else { T.left = 5; B.fire.light(T.x, T.z, .8); } }

  /* ---------- Madman, on the fire ---------- */
  // He puts it out where it's nearest the camp: enough to keep it off you, and not enough to do your job for you
  madman(dt) {
    const M = this.mate, { G, blaze: B } = this; if (!M || G.S0.scene || G.S0.end) return; const n = G.who('madman'), s = n.sy, F = B.fire; M.t += dt; if ((M.look -= dt) <= 0) { M.look = 1.2; let best = null, low = 1e9; for (const a of F.alight) { const x = F.X[a], z = F.Z[a], d = Math.hypot(x - M.home[0], z - M.home[1]) + Math.hypot(x - n.pos.x, z - n.pos.z) * .6; if (d < low) { low = d; best = [x, z]; } } M.to = best && Math.hypot(best[0] - M.home[0], best[1] - M.home[1]) < 46 ? best : null; }
    const to = M.to || M.home, dx = to[0] - n.pos.x, dz = to[1] - n.pos.z, d = Math.hypot(dx, dz) || .1; if (M.sack) M.sack.visible = true; if (d > (M.to ? 1.9 : .8)) { s.pose = ''; if (!s.path || Math.hypot(s.path[0][0] - to[0], s.path[0][1] - to[1]) > 2) G.walk('madman', [n.pos.x + dx * (1 - 1.5 / d), n.pos.z + dz * (1 - 1.5 / d)], 3.4, { thru: true }); } else if (M.to) { s.path = null; s.face = Math.atan2(dx, dz); s.pose = 'beat'; if ((M.hit = (M.hit || 0) - dt) <= 0) { M.hit = .95; F.douse((x, z) => Math.hypot(x - to[0], z - to[1]) < 1.5); B.smoke(to[0], G.h(...to) + .6, to[1], 1, 2.2, { glow: 0, grey: .34 }); G.sfx('thud', n.pos, .3, 1.7, 8); } } else { s.path = null; s.pose = 'puffed'; }
  }
  // which way he was last heard of, for whoever's after him
  toMadman(b) { const n = this.G.who('madman'); return Math.atan2(n.pos.x - b.n.pos.x, n.pos.z - b.n.pos.z); }

  /* ---------- what gets said ---------- */
  chat(what, b) { const q = SAID[what]; if (!q || this.G.talking() && what !== 'found') return; const l = q.lines[q.i++ % q.lines.length], t = this.t; if (t - (q.at ?? -99) < (q.gap || 7) || t - (this.spoke ?? -99) < 2.2) { q.i--; return; } q.at = this.spoke = t; const who = b && l.who === 'steve' ? b.key : null; this.G.line(l.who, l.text, { ...l, ...(who ? { as: who } : {}), vol: b ? clamp(1.1 - b.n.pos.distanceTo(this.G.me) / 60, .35, .95) : .95 }); }
  lost(b, head, how) { if (b.torch) b.hush ||= how === 'hit'; if (head) this.heads++; if (how !== 'ran') this.G.bill('Steves, second hand', 0); this.on?.(b, head, how); const left = this.crew.up; if (left.length && how !== 'ran') { const q = left.filter(o => o.n.pos.distanceTo(b.n.pos) < 34); if (q.length && Math.random() < .6) this.chat(head ? 'head' : 'down', any(q)); } }
  clear() { this.crew.clear(); this.blaze.dispose(); for (const h of this.hums || []) h.stop(); }
}
const KEEP = .34;      // (this much of it left, and it wasn't worth getting out of the chair for)
let N = null;
function night(G, fresh) {
  G.locked = true; if (!N || N.G !== G) { N = G.night = new Night(G); G.after = () => { if (N) { const n = N; N = null; n.clear(); } G.lamp(null); G.WPN.clod.m.material.color.setHex(0x6b5136); }; }
  G.also((function* () { for (;;) { const dt = yield* tick(); N?.step(dt); } })()); return N;
}
const quips = (L, gap) => ({ lines: L, i: 0, gap });
const SAID = {
  who: quips([steve('Who’s there? Steve?'), steve('Steve? Is that you, Steve?'), steve('Hello?')], 4), found: quips([steve('That’s not Steve!'), steve('Found him!'), steve('He’s over here!'), steve('Oi! Private cotton!'), steve('There’s the bloke!')], 6),
  down: quips([steve('They’ve shot Steve!'), steve('Which one?'), steve('Steve’s down!'), steve('Steve’s down as well!'), steve('That was my lift home!'), steve('I liked Steve!')], 5), head: quips([steve('Oh, that’s gone everywhere!'), steve('He had a good head on him, Steve.'), steve('Where’s the rest of Steve?')], 9),
  reload: quips([steve('Reloading!'), steve('Cover me, Steve!'), steve('How do you open this?'), steve('Has anyone got any bullets?')], 8), bomb: quips([steve('Room service!'), steve('Catch!'), steve('This one’s a bit warm!'), steve('Mind your eyebrows!')], 6), burning: quips([steve('I’m on fire! I’m on fire!'), steve('Is this covered? Is this covered?'), steve('Stop, drop and… what’s the third one?')], 5),
  crawl: quips([steve('Not the face! It’s for modelling!'), steve('I’m only casual!'), steve('Tell the agency… I quit.'), steve('I want my mum. And a lawyer.'), steve('Is there a form for this?')], 5), leak: quips([grounds('That’s not supposed to hiss.')], 30), armour: quips([grounds('That tickles.'), grounds('Is that all you’ve got?')], 9), burst: quips([grounds('Hold still! I’m edging!'), grounds('Burn, ya little dandelion!'), grounds('That’s what you get for walking on it!'), grounds('You’re a weed! You’re all weeds!'), grounds('Keep off the grass!')], 8),
};
// you, with the shotgun. What's in it stays what it was between one bit and the next
function arm(G) { G.arm({ gun: 'shotgun', count: true, ammo: N.gun[1], blood: true, roll: true, empty: 'Out of shells. Check their pockets', targets: () => N.crew.targets }); G.WPN.mag.shotgun = N.gun[0]; N.shot = G.ammo; }
function disarm(G) { if (G.armed) N.gun = [G.WPN.mag.shotgun, G.WPN.ammo.shotgun]; G.disarm(); }
const cotton = G => ['Cotton burnt', () => N ? N.burnt : 0];
// your gun's empty, or near enough, and nothing's happening: Reload's a button on a phone
function* loader(G) { for (;;) { yield () => G.armed && G.short() && !G.reloading && !G.S0.scene && G.WPN.mag.shotgun < 4; const got = G.btn('Reload', () => !!G.armed && G.short() && !G.reloading, 'good'); try { yield () => got() ? (G.reload(), true) : !G.armed || !G.short() || G.reloading; } finally { got.off(); } yield .2; } }
// put back the way it'd be if you'd just done the last bit
function singed(G, spots) { for (const [x, z, r] of spots) N.blaze.fire.gone(x, z, r); }
// who the light's on in a scene: from over the camera's shoulder, so whoever's talking has got a face (how much, and what colour)
const KEY = (who, k = .5, c = 0xffe2b0) => () => { N.key = who && { who, k, c }; if (!who) N.G.lamp(null); };

/* ================================================================
   1. Best job on the farm. Then the hunt: six of them, in the rows, with torches
   ================================================================ */
const SIT = [
  shot('at', [22.6, 3.1, 170.6], [6, 1.15, 172.4], { to: [[20.2, 2.05, 171.4], [6, 1.25, 172.2]], secs: 7, fov: 44 }), .9,
  madman('Night shift. Best job on the farm.'), madman('You sit down, and you do fuck all in the dark.', { gap: .3 }), dazza('Yeah.', { gap: .4 }),
  shot('at', [13.2, 1.35, 172.1], [16.8, .98, 172.1], { fov: 44 }), madman('White Suit reckons something else might go missing.'), madman('Not on my watch.', { gap: 1 }), G => { G.face('madman', WEST); }, madman('…Someone’s pinched me watch.', { gap: .5 }),
  shot('close', 'madman', { turn: .7 }), G => { G.tin([HIM[0], G.h(...HIM) + .9, HIM[1]]); }, .5, madman('That’s eleven. After ten they don’t count.', { gap: .3 }),
  shot('at', [18.6, 1.8, 174.6], [-6, 1.6, 171], { to: [[18.3, 1.78, 174.4], [-6, 1.62, 171]], secs: 6, fov: 25 }), 1.1, madman('Look at that. Fireflies.'), madman('Beautiful.', { gap: .4 }), shot('close', 'dazza', { side: -1 }), dazza('…Mate.', { gap: .3 }), shot('close', 'madman', { turn: .4 }), madman('What do you mean, they’re walking?', { gap: .3 }),
];
const ROLL = [
  shot('at', [CALL[0] + 4.1, 1.75, CALL[1] - 2.6], [CALL[0] + .1, 1.25, CALL[1] + .9], { to: [[CALL[0] + 3.3, 1.6, CALL[1] - 2.3], [CALL[0] + .1, 1.3, CALL[1] + .9]], secs: 8, fov: 42 }), .5,
  big('Right, settle down. Roll call. Steve?'), steve('Here.', { as: 'steve1' }), big('Steve?'), steve('Here.', { as: 'steve2', rate: .92 }), big('Steve?'), steve('He’s parking the buggy.', { as: 'steve3', rate: 1.08, gap: .2 }),
  shot('close', 'bigsteve'), crispin('Steven. Why can I not see a fire?', { tin: 1 }), big('Just doing the safety briefing, sir.'), crispin('Burn the cotton, Steven. A man with no crop sells cheap.', { tin: 1, gap: .3 }),
  shot('at', [CALL[0] - 1.5, 1.6, CALL[1] - 1.7], [CALL[0] + .45, 1.35, CALL[1] + 1.4], { fov: 46 }), big('You heard him. This end’s hot. That end’s you. Questions?'), steve('Is this double time?', { as: 'steve2', rate: .92 }), big('It’s arson, Steve. It’s a flat rate.', { gap: .4 }),
];
const GIFT = madman('Here. Me nan’s shotgun. She shot a postman with this.'), WILL = pick({
  Yeah: [madman('Course you do. Loud end towards the Steves.')], Nah: [madman('It’s easy. If it’s loud, you’re doing it right.')], Mate: [madman('Don’t get soppy. It’s only a shotgun.')] });
const RIGHT = [madman('I’m right! I meant that!'), madman('You do the Steves! I’ll do the fire!')], HUM = [steve('It smells like popcorn.', { as: 'steve2' }), steve('Ow. Ow. That’s the hot end.', { as: 'steve4' }), steve('I did a hospitality course for this.', { as: 'steve3' }), steve('Mine’s gone out. Has anyone got a light?', { as: 'steve5' }), steve('Do we do the whole lot, or just round the edges?', { as: 'steve6' }), steve('Are we lighting it, or watering it?', { as: 'steve1' }), steve('My nan’s got one of these.', { as: 'steve3' })];
const CHUCK = new Quips([madman('Shells! Catch!'), madman('More shells! Try and hit something!')], 1);
const MATE = new Quips([madman('That’s it! Get off me bloody cotton!'), madman('I’m using beer over here! Full ones!'), madman('One less! Keep going!'), madman('Mind the crop! That’s next year’s wages, that!'), madman('You’re a natural, Dazza!'), madman('Get that one! He looks like a Steve!')], 13), SNUCK = new Quips([madman('Ha! Never heard ya!'), steve('Steve? You’ve gone quiet.')], 8);

// where each of them starts, which way he's working, and whether he's got petrol with him
const BEAT = [[-7, 168, -1, 0], [-10, 189, 1, 0], [-34, 174, -1, 1], [-41, 203, 1, 0], [-5, 224, -1, 1], [-50, 224, -1, 1]];

function* post(G, fresh) {
  G.time(23.6); G.dogs(false); G.dead = 'You carked it. The Steves didn’t'; night(G, fresh); const C = N.crew, F = N.blaze.fire; G.home('ute', ...UTE); G.me0(...YOU, WEST, 'camp'); G.put('madman', ...HIM, WEST, 'camp'); G.music(null); C.hold = true;
  const men = BEAT.map(([x, z], i) => N.give(C.add('torch', x, z, { key: 'steve' + (i + 1), yaw: -HP }), BEAT[i][3])); C.live = false;
  // (they're a long way off to start with, so all you can see of them is what they're carrying)
  const far = [[-27, 158], [-34, 164], [-25, 167], [-38, 173], [-29, 177], [-41, 184]], line = [[.2, 1.5], [1.3, 1.3], [-.9, 1.6]], put = (L, yaw) => men.forEach((b, i) => { if (L[i]) G.put(b.key, L[i][0], L[i][1], yaw ?? rnd(-1, 1)); });
  const wander = G.also((function* () { for (;;) { const dt = yield* tick(); if (!N.stroll) continue; for (const b of men) { b.n.sy.think = null; if (!b.n.sy.path) G.walk(b.key, [b.n.pos.x + rnd(-2, 2), b.n.pos.z + rnd(-7, 7)], 1.1, { thru: true }); } } })());
  const back = () => { N.stroll = false; men.forEach((b, i) => { const [x, z, way] = BEAT[i]; G.put(b.key, x, z, way > 0 ? 0 : PI); b.n.sy.think = dt => C.think(b, dt); b.n.root.visible = true; }); };
  yield .1; put(far); N.stroll = true; yield .15;
  yield* play(G, [...SIT, G => G.black(function* () { N.stroll = false; G.lamp(null); G.put('bigsteve', CALL[0], CALL[1], .35, 'clip'); men.forEach((b, i) => { b.n.sy.path = null; const [a, c] = line[i] || [2.6 + i * .3, 2.4 + i * .5], x = CALL[0] + a * 1.05, z = CALL[1] + c * 1.15; G.put(b.key, x, z, PI + .1); G.face(b.key, 'bigsteve'); }); }), ...ROLL,
    must(G => G.black(function* () { N.stroll = false; G.free('bigsteve'); back(); N.blaze.fire.light(-47, 193, 1.4); N.blaze.fire.light(-31, 214, 1.4); G.put('madman', 15.8, 172.8, WEST - 1.2); G.face('madman', 'dazza'); G.me0(...YOU, WEST + .9, ''); })), shot('over', 'dazza', 'madman'), .3, madman('They’re gonna burn the cotton!'), madman('That’s the whole bloody year, that is!', { gap: .2 }),
    KEY(['dazza', 'madman'], .34, 0xffc98a), G => { G.gunOn('madman', 'shotgun'); }, shot('two', 'dazza', 'madman'), GIFT, madman('You know how to use one?'), WILL, .2,
    // back in the chair to cover you, and straight over the back of it
    KEY(null), G => { G.gunOn('madman', null); G.put('madman', ...HIM, WEST, 'camp'); }, shot('at', [13.4, 1.3, 175.2], [16.9, .75, 172.9], { fov: 42 }), .2, madman('Go on. I’ll cover ya from h—', { over: true }), 1.35, G => tip(G, true), 1.5]);
  G.gunOn('madman', null); G.lamp(null); if (men[0].n.sy.think == null || N.stroll) back(); G.meUp(); G.view(WEST - .15, .06); if (!N.tipped) tip(G, false); yield* hunt(G, men);
}
// over he goes, chair and all
function tip(G, slow) { N.tipped = true; const c = N.chairs[1], s = G.who('madman').sy; if (!slow) { c.rotation.x = 0; c.rotation.set(-HP, WEST, 0, 'YXZ'); c.position.y = G.h(...HIM) + .28; return; } G.also((function* () { let a = 0, v = .6; while (a < 1.45) { const dt = yield* tick(); v += 7 * dt; a = Math.min(1.45, a + v * dt); c.rotation.set(-a, WEST, 0, 'YXZ'); c.position.y = G.h(...HIM) + Math.sin(a) * .28; s.low = a / 1.5; } G.sfx('thud', G.who('madman').pos, .9, .9, 8); G.tin([HIM[0], .5, HIM[1]]); })()); }

function* hunt(G, men) {
  const C = N.crew, B = N.blaze; arm(G); C.hold = false; let alarm = 0; men.forEach((b, i) => { b.alert = false; b.mind = arson(b, BEAT[i], i); });
  const wake = (b, plan) => { if (b.alert || !b.up) return; b.alert = true; b.t = 0; b.plan = plan || (alarm % 3 === 1 ? 'spree' : 'charge'); alarm++; b.cd = .4; N.chat('found', b); for (const o of men) if (o !== b && o.up && !o.alert && o.n.pos.distanceTo(b.n.pos) < 26) o.wary = Math.min(.95, (o.wary || 0) + .5); }; N.wake = wake;
  N.onshot = () => { for (const b of men) if (b.up && !b.alert) { const d = b.n.pos.distanceTo(G.me); if (d < 34) wake(b); else b.wary = Math.min(.9, (b.wary || 0) + .4); } };
  N.on = (b, head, how) => { if (how === 'hit' && !b.alert) { N.quiet++; SNUCK.say(G, G.t); } else MATE.say(G, G.t); const left = men.filter(q => q.up).length; if (!left) G.slow(1.3); };
  // Madman gets himself up, and gets a sack
  G.also((function* () { yield 2.2; G.put('madman', HIM[0] + 1.6, HIM[1] + .4, WEST, 'puffed'); N.tipped = true; tip(G, false); G.line(RIGHT[0].who, RIGHT[0].text); yield () => !G.talking(); yield .3; const s = G.give('madman', 'R', [(P, q, t) => hold(t, [.05, .2, .45], [-.9, 0, .4], [-.4, -.2, -.9], [.6, -.75, -.2]), 0], G.prop(sack().mesh(false)), [0, 0, 0], [0, -.04, 0], true); N.mate = { t: 0, look: 0, home: [9, 176], sack: s }; G.line(RIGHT[1].who, RIGHT[1].text); yield () => !G.talking(); yield 6; for (const l of HUM) { yield () => !G.talking() && men.some(b => b.up && !b.alert); const b = men.find(q => q.up && !q.alert && q.key === l.as) || men.find(q => q.up && !q.alert); if (b) G.line('steve', l.text, { as: b.key, vol: clamp(1.15 - b.n.pos.distanceTo(G.me) / 55, .3, .95) }); yield 9; } })());
  G.also(loader(G));
  // from behind, and not a sound
  G.also((function* () { const near = () => men.find(b => b.up && !b.alert && b.n.pos.distanceTo(G.me) < 2.3 && Math.abs(wrap(Math.atan2(G.me.x - b.n.pos.x, G.me.z - b.n.pos.z) - b.n.yaw)) > 1.5); for (;;) { yield () => near(); const got = G.btn('Knock him out', () => !!near(), 'good'); let b = null; try { yield () => { const q = near(); if (!q) return true; b = q; return got(); }; } finally { got.off(); } if (near() === b && b) { b.hush = true; G.sfx('m_punch', b.n.pos, 1, .85, 9); G.shake(.3); C.die(b, Math.sin(b.n.yaw), Math.cos(b.n.yaw), { how: 'hit', k: .7 }); } yield .3; } })());
  G.tags(men.map(b => () => b.up && (men.filter(q => q.up).length < 3 || N.stale > 22) ? [b.n.pos.x, b.n.pos.y + 2.3, b.n.pos.z] : null)); let had = 6;
  G.goal('Stop the Steves burning the cotton', { small: () => men.filter(b => b.up).length + ' left', bar: cotton(G), urgent: () => N.burnt > .7 }); G.toast(G.pc ? 'Walk up behind one, or let him have it. R reloads' : 'Walk up behind one, or let him have it', 3.4);
  for (;;) { const dt = yield* tick(), n = men.filter(b => b.up).length; N.stale = n === had ? (N.stale || 0) + dt : 0; had = n; if (!n) break; }
  N.onshot = null; N.on = null; G.goal(null); yield 2.1;
}
// What they're like when they think nobody's about, and what they do about it when they find out
function arson(b, [x, z, way], i) {
  const G = N.G, C = N.crew, B = N.blaze, leg = [[x, z + way * 13], [x - 7, z + way * 15], [x - 7, z - way * 2], [x, z]]; let q = 0, next = 2.5 + i * 1.3, tipT = 0, lit = 0, said = 0; b.wary = 0;
  return (b, dt, d, to) => {
    const n = b.n, p = n.pos, T = b.torch; T.tip += ((tipT > 0 ? 1 : 0) - T.tip) * Math.min(1, dt * 6); if (!b.alert) {
      const a = Math.abs(wrap(to - n.yaw)), quick = (G.F.speedH || 0) > 3.4; let k = 0; if (d < 17 && a < .9 && C.sees(b)) k = d < 5 ? 3 : 1.5 * (1 - d / 22); if (quick && d < 10) k = Math.max(k, 1.1 - d / 14); b.wary = clamp(b.wary + (k || -.16) * dt, 0, 1);
      if (b.wary > .45 && said <= 0 && k) { said = 9; N.chat('who', b); } said -= dt; if (b.wary >= 1) N.wake(b); if (b.wary > .45) { G.still(n, dt); C.turn(b, to, 1.6, dt); return; }
      if (tipT > 0) { G.still(n, dt); if ((tipT -= dt) < .55 && !lit) { lit = 1; B.fire.light(p.x + Math.sin(n.yaw) * 1.1, p.z + Math.cos(n.yaw) * 1.1, 1.1); } return; } if ((next -= dt) <= 0) { next = rnd(9, 13); tipT = 1.5; lit = 0; return; }
      const [lx, lz] = leg[q % 4], l = C.toward(b, lx, lz, 1.25, dt, 4); if (l < 1) q++; if (B.near(lx, lz, 2)) q++; return;
    }
    // he's seen you. He'll either come at you with it, or run about lighting whatever he can
    tipT = 0; if (b.plan === 'spree') { if (!b.aim || Math.hypot(b.aim[0] - p.x, b.aim[1] - p.z) < 1.2) { const h = to + PI + rnd(-1.1, 1.1); b.aim = [p.x + Math.sin(h) * 9, p.z + Math.cos(h) * 9]; b.runs = (b.runs || 0) + 1; B.fire.light(p.x, p.z, 1); if (b.runs > 4 || C.wall(...b.aim) || b.aim[0] < -80) b.plan = 'charge'; } C.toward(b, b.aim[0], b.aim[1], 4.4, dt); return; }
    if (T.swing > 0) { G.still(n, dt); C.turn(b, to, 6, dt); if (T.swing < .24 && !b.done) { b.done = true; if (d < 2.2 && !G.dodging && !G.fell) { G.cop(12, Math.sin(to), Math.cos(to)); for (let j = 0; j < 9; j++) G.part('spark', G.me.x, G.me.y + 1.2, G.me.z, .5, rnd(-3, 3), rnd(1, 4), rnd(-3, 3)); } } return; }
    if (d < 1.75 && b.cd <= 0) { T.swing = .5; b.done = false; b.cd = 1.35; G.sfx('m_swish', p, .8, .8, 8); } else if (d > 1.4) C.toward(b, G.me.x, G.me.z, 4.7, dt); else { G.still(n, dt); C.turn(b, to, 6, dt); }
  };
}

/* ================================================================
   2. So have we. Sixteen of them, eleven bales, and a delivery
   ================================================================ */
const SEND = [big('Steve, come in. Steve?', { gap: .5 }), big('…Steve?', { gap: .3 })], RUDE = [crispin('What is that banging?', { tin: 1 }), big('It’s the locals, sir. They’ve got a gun.'), crispin('How rude.', { tin: 1, gap: .3 }), crispin('So have we.', { tin: 1, gap: .2 })];
const SHOUT = [big('Attention! You are trespassing on your own land!', { gap: .4 }), dazza('Nah.')], TOLD = [madman('They’ve got guns! Who gives a Steve a gun?'), madman('Get behind them bales!')];
const OURS = [crispin('Is that screaming ours, Steven?', { tin: 1 }), big('It’s all ours, sir.')];
const BOSSY = new Quips([big('That’s coming out of your deposit!'), big('Go left! Your other left!'), big('Spread out! Not that far!'), big('Somebody cover Steve!'), big('Who parked there?'), big('There’s no overtime for dying!')], 15), ESK = [madman('They’ve shot the esky! They’ve SHOT the ESKY!'), madman('Not the esky, ya animals!')];
const SI = { hi: simon('Good evening! Somebody has ordered ammunition?'), sorry: simon('Excuse me, please. Thank you. Excuse me.'), mate: steve('Sorry, mate.'), hold: steve('Hold fire! Delivery!'), sign: simon('Please sign here.'), slow: simon('Otherwise I must leave it with a neighbour.'), ta: simon('Danke. Do not be shot, please. It is bad for the reviews.'), left: simon('No signature. I leave it with the neighbour. Good night!'), cheers: steve('Cheers, mate!'), on: steve('Right. Where were we?') };
const WAVES = [['pistol', 'pistol', 'pump'], ['pistol', 'sign', 'bomb', 'pistol'], ['rifle', 'pump', 'pistol', 'bomb', 'rifle']];

function* fight(G, fresh) {
  if (fresh) { G.time(23.9); G.dogs(false); G.dead = 'Shot by a bloke called Steve'; night(G, true); singed(G, [[-9, 162, 5], [-34, 168, 6], [-46, 196, 8], [-31, 214, 7], [-6, 216, 4]]); tip(G, false); G.home('ute', ...UTE); G.stand(12.5, 190, PI + .5); G.put('madman', 9, 178, PI, 'puffed'); N.mate = { t: 0, look: 0, home: [9, 176], sack: null }; yield .1; } else { night(G); N.gun[1] = Math.max(N.gun[1], 10); }
  const C = N.crew, B = N.blaze; N.loud = true; disarm(G); G.dead = 'Shot by a bloke called Steve'; G.me0(); C.hold = true; const [bx, bz] = CALL, bugs = G.bugs(2); bugs.forEach((w, i) => { w.root.position.set(bx + 3.4 + i * 3.1, G.h(bx, bz), bz + 3.2 + i * .8); w.st.yaw = w.root.rotation.y = PI - .3 - i * .25; });
  const crowd = ['steve7', 'steve8', 'steve9', 'steve10'], stage = () => { G.put('bigsteve', bx, bz, .2, 'hips'); G.face('bigsteve', .2); crowd.forEach((k, i) => { G.put(k, bx + 1.6 + i * .85, bz + 1.5 + (i % 2) * .7, PI + .2); G.face(k, PI + .2); }); }; 
  yield* play(G, [G => G.black(function* () { stage(); KEY([crowd[1]], .8)(); }), shot('at', [bx - 2.2, 1.6, bz - 3], [bx + 1.1, 1.2, bz + .9], { to: [[bx - 1.7, 1.5, bz - 2.6], [bx + 1.1, 1.2, bz + .9]], secs: 6, fov: 42 }), .4, ...SEND, KEY(['bigsteve'], .42), shot('close', 'bigsteve'), ...RUDE,
    // out of the golf bags they come
    G => { for (const [i, k] of crowd.entries()) { const n = G.who(k), o = { id: i % 2 ? 'shotgun' : 'pistol', pit: 0, rel: 0, low: 1, u: 0 }; G.gunOn(k, o.id); n.sy.arms = Q => { o.low = Math.max(0, o.low - .025); G.gunPose(n.P, o, Q); return true; }; } G.sfx('g_reload', G.who('steve8').pos, .9, .9, 10); G.sfx('g_reload', G.who('steve7').pos, .9, 1.15, 10); }, KEY(crowd, .8), shot('group', crowd, { from: PI + .2, turn: .12, up: -.15 }), 1.5,
    shot('at', [bx - 1.5, 1.35, bz - 2.1], [bx + .2, 1.35, bz + .2], { fov: 36 }), SHOUT[0], KEY(['dazza'], .3, 0xffb070), shot('close', 'dazza'), SHOUT[1], .3, must(G => G.black(function* () { KEY(null)(); for (const k of crowd) { const n = G.who(k); n.sy.arms = null; G.gunOn(k, null); G.free(k); } G.put('bigsteve', bx, bz, .2, 'hips'); }))]);
  KEY(null)(); for (const k of crowd) if (G.S0.ppl.get(k)) { G.who(k).sy.arms = null; G.gunOn(k, null); G.free(k); } G.meUp(); G.view(Math.atan2(-4 - G.me.x, 262 - G.me.z), .05); arm(G); C.hold = false; G.music('convoy'); G.also(loader(G)); G.free('bigsteve');
  let wave = 0, dead = 0; const all = WAVES.flat().length, heads0 = N.heads; N.on = (b, head, how) => { dead++; if (Math.random() < .5) MATE.say(G, G.t); if (dead === all) { G.slow(1.4); } }; N.mate ||= { t: 0, look: 0, home: [9, 176], sack: null };
  G.also((function* () { yield .8; for (const l of TOLD) { G.line(l.who, l.text); yield () => !G.talking(); yield .3; } G.toast(G.pc ? 'Space while you’re moving rolls you out of the way' : 'Roll gets you out of the way', 3.6); for (;;) { yield 9; BOSSY.say(G, G.t); } })());
  // one through the esky
  G.also((function* () { yield () => wave > 0 && C.shots > 14 && !G.talking(); G.spray(ESKY[0], G.h(...ESKY) + .4, ESKY[1], .5); G.sfx('g_ric', V.set(ESKY[0], .5, ESKY[1]).clone(), .7, 1, 20); for (const l of ESK) { G.line(l.who, l.text); yield () => !G.talking(); yield .4; } })());
  G.tags([() => null]); const men = () => C.up.filter(b => b.st !== 'scoot'); G.tags(Array.from({ length: 6 }, (_, i) => () => { const L = men(), b = L[i]; return b && (L.length < 3 && wave >= WAVES.length || N.stale > 24) ? [b.n.pos.x, b.n.pos.y + 2.3, b.n.pos.z] : null; }));
  const goal = () => G.goal('Hold them off', { small: () => `${all - dead} to go`, bar: cotton(G), urgent: () => G.F.hp < 30 }); goal();
  // out of the dark, a few at a time. Nobody's ever just there
  const come = function* (kinds) { const me = G.me, S = FROM.filter(([x, z]) => Math.hypot(x - me.x, z - me.z) > 46 && !B.near(x, z, 3)).sort(() => Math.random() - .5); for (const [i, k] of kinds.entries()) { let b = null; const [x, z] = S[i % Math.min(3, S.length)] || FROM[0]; while (!(b = C.add(k, x + rnd(-3, 3), z + rnd(-3, 3), { loot: undefined }))) yield .5; b.cd = rnd(0, 1); b.alert = true; yield rnd(.4, 1.2); } };
  for (; wave < WAVES.length;) {
    yield* come(WAVES[wave++]); let had = -1; N.stale = 0; const at = wave === 2 ? 2 : 1, slow = G.t + 80; yield dt => { const n = men().length; N.stale = n === had ? (N.stale || 0) + dt : 0; had = n; return n <= (wave === WAVES.length ? 0 : at) || G.t > slow && n < 4 && wave < WAVES.length; };
    if (wave === 1) G.also((function* () { yield () => !G.talking(); for (const l of OURS) { G.line(l.who, l.text, l); yield () => !G.talking(); yield .2; } })()); if (wave === 2) yield* parcelFor(G, goal); else if (wave < WAVES.length) yield 1.2;
  }
  yield () => !C.up.length; N.on = null; G.goal(null); G.music(null); yield 2.4;
}
// Somebody has ordered ammunition. They all stop for him. He's only doing his job
function* parcelFor(G, goal) {
  const C = N.crew, at = () => G.me, back = [29, 150]; let x = 30, z = 168; if (!G.hidden(x, z, 60)) [x, z] = [29, 146]; const n = G.put('simon', x, z, PI), box = parcel().mesh(false); n.P.torso.add(box); box.position.set(0, .06, .4); n.sy.arms = Q => { Q.L = Q.R = ['box', [.21, .05, .4]]; return n.sp > .3 || !!box.parent; }; N.simon = box;
  const near = () => Math.hypot(n.pos.x - at().x, n.pos.z - at().z), go = dt => { if (!n.sy.path || Math.hypot(n.sy.path[0][0] - at().x, n.sy.path[0][1] - at().z) > 3) { const d = near() || 1; G.walk('simon', [at().x + (n.pos.x - at().x) / d * 1.5, at().z + (n.pos.z - at().z) / d * 1.5], 4.6, { thru: true }); } return near() < 2.4; };
  G.also((function* () { yield () => near() < 26; yield () => !G.talking(); G.line(SI.hi.who, SI.hi.text); C.truce = true; const b = C.up[0]; yield () => !G.talking(); if (b) G.line('steve', SI.hold.text, { as: b.key }); yield () => !G.talking(); G.line(SI.sorry.who, SI.sorry.text); yield () => !G.talking(); if (C.up[0]) G.line('steve', SI.mate.text, { as: C.up[0].key }); })());
  C.easy *= .5; let t = 0; yield dt => (t += dt) > 30 || go(dt); n.sy.path = null; G.face('simon', 'dazza'); yield () => !G.talking(); C.truce = true; G.line(SI.sign.who, SI.sign.text); G.goal('Sign for it', { to: [n.pos.x, n.pos.z], r: 1.6, bar: cotton(G) });
  const got = G.btn('Sign for it', () => near() < 3.6, 'good'); let left = 16, told = false, ok = false; try { yield dt => { left -= dt; if (left < 8 && !told) { told = true; G.line(SI.slow.who, SI.slow.text); } if (near() > 2.9) go(dt); else if (n.sy.path) { n.sy.path = null; G.face('simon', 'dazza'); } return (ok = got()) || left <= 0; }; } finally { got.off(); } n.sy.path = null;
  if (ok) { G.take(24); G.toast('+24 shells', 1.8); G.sfx('g_reload', at(), .9, 1.1, 8); G.bill('Shells, delivered after hours', 85); G.line(SI.ta.who, SI.ta.text); } else { G.line(SI.left.who, SI.left.text); } box.removeFromParent(); box.geometry.dispose(); n.sy.arms = null; G.walk('simon', back, 3.2, { thru: true }); goal(); C.easy *= 2;
  yield () => !G.talking(); yield .5; if (!ok && C.up[0]) G.line('steve', SI.cheers.text, { as: C.up[0].key }); else if (C.up[0] && C.truce) { G.line('steve', SI.on.text, { as: C.up[0].key }); yield () => !G.talking(); } C.truce = false; G.also((function* () { yield () => !n.sy?.path; G.free('simon'); })());
}

/* ================================================================
   3. Steve from Grounds
   ================================================================ */
const SENT = [big('Right. Send in Grounds!'), steve('Which one’s Grounds?', { as: 'steve11' }), big('Steve from Grounds!', { gap: .3 })], LAWN = [grounds('Who’s been walking on my grass?', { gap: .3 }), madman('It’s COTTON, ya dickhead!', { gap: .2 })];
const TANKS = madman('His tank! Shoot him in the bloody tank!'), OI = new Quips([madman('Oi! Dandelion! Over here!'), madman('Your edging’s shit!'), madman('I’ve seen better lawns on a boat!'), madman('Oi! Lawnmower Man!')], 1), GO = madman('Now! Get round the back of him!');

function* burner(G, fresh) {
  if (fresh) { G.time(24.2 - 24); G.dogs(false); night(G, true); singed(G, [[-9, 162, 5], [-34, 168, 7], [-46, 196, 9], [-31, 214, 9], [-6, 212, 6], [-14, 224, 5]]); tip(G, false); G.home('ute', ...UTE); G.stand(8, 197, PI + .5); G.put('madman', 9, 180, PI, 'puffed'); N.mate = { t: 0, look: 0, home: [9, 178], sack: null }; N.gun = [6, 20]; yield .1; } else { night(G); N.gun[1] = Math.max(12, N.gun[1]); }
  const C = N.crew, B = N.blaze; N.loud = true; disarm(G); G.dead = 'Edged by Steve from Grounds'; G.me0(); C.hold = true; if (G.F.hp < 100) G.heal(100); const me = G.me.clone(), a = Math.atan2(-12 - me.x, 236 - me.z), at = [me.x + Math.sin(a) * 25, me.z + Math.cos(a) * 25], b = C.add('grounds', ...at, { key: 'grounds', yaw: a + PI }), n = b.n;
  // he comes out of it with the paddock burning behind him, over what it's been through already
  for (let i = -6; i < 10; i += 2) B.fire.scar(at[0] - Math.sin(a) * i, at[1] - Math.cos(a) * i, 2.7);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) B.fire.light(at[0] + Math.sin(a) * 4 + Math.cos(a) * s * (1 + i * 2), at[1] + Math.cos(a) * 4 - Math.sin(a) * s * (1 + i * 2), 1.4); n.sy.think = null; const [bx, bz] = CALL;
  yield* play(G, [G => G.black(function* () { G.put('bigsteve', bx, bz, .2, 'hips'); G.put('steve11', bx + 1.5, bz + .7, -1.4); KEY(['bigsteve', 'steve11'], .6)(); }), shot('two', 'bigsteve', 'steve11'), .3, ...SENT, G => G.black(function* () { KEY(['grounds'], .85, 0xffa050)(); G.put('grounds', at[0] + Math.sin(a) * 5, at[1] + Math.cos(a) * 5, a + PI); G.walk('grounds', at, 1.5, { thru: true }); }),
    shot('at', [at[0] - Math.sin(a) * 6 + Math.cos(a) * .8, .75, at[1] - Math.cos(a) * 6 - Math.sin(a) * .8], [at[0], 1.35, at[1]], { to: [[at[0] - Math.sin(a) * 4.2 + Math.cos(a) * .6, .6, at[1] - Math.cos(a) * 4.2 - Math.sin(a) * .6], [at[0], 1.45, at[1]]], secs: 5, fov: 44 }), 2.2, LAWN[0], G => { N.jet = 1.6; }, 1.3, KEY(['madman'], .4, 0xffb070), shot('close', 'madman'), LAWN[1], must(G => { KEY(null)(); G.free('bigsteve'); G.free('steve11'); })]);
  KEY(null)(); N.jet = 0; G.free('bigsteve'); G.free('steve11'); G.put('grounds', ...at, a + PI); Object.assign(n.sy, { think: dt => C.think(b, dt), arms: Q => C.pose(b, Q), ow: (_, d, h) => C.belted(b, d, h), solid: true }); G.meUp(); G.view(a, .05); arm(G); C.hold = false; b.cd = 1.2; G.music('pursuit'); G.also(loader(G));
  const pals = []; N.on = (q, head) => { if (q === b) { G.slow(2.2); G.bill('One flamethrower', 0); } else MATE.say(G, G.t); };
  G.tags([() => b.up && b.n.pos.distanceTo(G.me) > 14 ? [n.pos.x, n.pos.y + 2.5, n.pos.z] : null]); G.goal('Get round behind him. The gas is on his back', { bar: ['His gas', () => clamp(b.gas / 95, 0, 1)], urgent: () => G.F.hp < 30 });
  // Madman gets him to turn round, every now and then, and there's a couple of others about
  G.also((function* () { yield 2.5; yield () => !G.talking(); G.line(TANKS.who, TANKS.text); yield 9; for (let i = 0; b.up; i++) { yield () => !G.talking(); OI.say(G, G.t, true); N.mate = null; const m = G.who('madman'); m.sy.path = null; m.sy.pose = 'wild'; const w = n.yaw + PI + rnd(-.6, .6); G.put('madman', clamp(n.pos.x + Math.sin(w) * 13, -30, 24), clamp(n.pos.z + Math.cos(w) * 13, 168, 262), w + PI, 'wild'); let t = 5.2; b.after = () => t > 0 ? N.toMadman(b) : 0; yield 1; G.line(GO.who, GO.text); yield dt => (t -= dt) <= 0; b.after = null; m.sy.pose = ''; N.mate = { t: 0, look: 0, home: [9, 178], sack: null }; if (i > 1) b.mad = false; yield Math.max(6, 11 - i * 2); } })());
  G.also((function* () { for (;;) { yield 7; if (!b.up) return; if (C.up.length < 2) { const S = FROM.filter(([x, z]) => Math.hypot(x - G.me.x, z - G.me.z) > 46); const [x, z] = any(S); const q = C.add(Math.random() < .6 ? 'pistol' : 'pump', x, z, {}); if (q) { q.alert = true; pals.push(q); } yield 12; } } })());
  yield () => !b.up; yield .1; for (const q of C.up) { q.st = 'flee'; const [x, z] = FROM[1]; q.to = [x, z]; q.t = 0; } G.goal(null); G.music(null); yield 3.4;
}

/* ================================================================
   4. Heads down, boys
   ================================================================ */
const YARD = [madman('Dazza! It’s heading for the yard!', { gap: .3 }), madman('Angus! Cotton’s on fire! Get the plane over here and dump the lot on it!', { gap: .2 }), angus('Heads down, boys.', { tin: 1 })];
const SOAKED = [madman('It’s out! You bloody beauty, Angus!', { gap: .5 }), madman('Is that water?', { gap: .4 }), angus('Pig shit. It’s all that was mixed.', { tin: 1, gap: .3 }), dazza('…Mate.', { gap: .3 }), madman('Well. It’s out.', { gap: .5 })];
const LOTS = [madman('That’s a lot of Steves.', { gap: .4 }), dima('Pigs will be so happy.', { gap: .3 }), madman('Where’d ya get a barrow that big?')], CARD = [crispin('How many have we lost?'), big('All of them, sir. The agency wants to know if we’d like the same again.'), crispin('Are they cheaper by the dozen?'), big('They do a loyalty card.', { gap: .3 }), crispin('Get two dozen.', { gap: .4 }), crispin('And fetch me the surveyor.', { gap: .5 })];

function* dawn(G, fresh) {
  if (fresh) { G.time(.3); G.dogs(false); night(G, true); singed(G, [[-9, 162, 5], [-34, 168, 7], [-46, 196, 9], [-31, 214, 9], [-6, 212, 6], [-14, 224, 5]]); tip(G, false); G.stand(6, 184, WEST - .6); } else night(G);
  disarm(G); const C = N.crew, B = N.blaze, F = B.fire, saved = F.standing; G.star(0, saved >= .75); G.star(1, N.heads >= 8); G.bill('Cotton, toasted', (1 - saved) * 26000); N.over = true; C.hold = true;
  // wet: they were stood a bit close. out: that's the lot of it, not a flame left
  const P0 = [12.2, 179.4], P1 = [12.2, 181.2]; let dark = false, drip = 0; const wet = () => { if (dark) return; dark = true; G.muck('madman'); G.muck('dazza'); drip = 9; G.WPN.clod.m.material.color.setHex(0x2b1b0a); G.sySfx('splat', G.me, .9, .8, 16); }, out = () => { F.douse(); B.pools.length = 0; B.haze = 1; };
  G.also((function* () { for (;;) { const dt = yield* tick(); if (drip <= 0) continue; drip -= dt; for (const [x, z] of [P0, P1]) if (Math.random() < dt * (3 + drip * 5)) G.part('clod', x + rnd(-.25, .25), G.h(x, z) + rnd(.7, 1.8), z + rnd(-.25, .25), .6, 0, -.4, 0); } })());
  // the front of it, coming for them right across the paddock: whatever's still standing there, and what's under it
  const FRONT = Array.from({ length: 10 }, (_, i) => [1 + Math.sin(i * 2.1) * 1.7, 160 + i * 4.6]), both = p => { for (const w of ['dazza', 'madman']) G.pose(w, p); }; let slop, fl;
  yield* play(G, [G => G.black(function* () {
      G.me0(...P0, WEST + .3, ''); G.put('madman', ...P1, WEST - .1); G.free('simon'); B.pools.length = 0; B.haze = .22; F.rate = .06; slop = new Slop(G, G.lite ? 300 : 640);
      FRONT.forEach(([x, z], i) => { B.pools.push({ x, z, r: 2.7, life: 99, t: 1, y: G.h(x, z), s: i * 7.3, n: 6 }); F.scar(x - 5.5, z, 4.4); F.scar(x - 11, z, 4); for (const d of [-3, 0, 3]) F.light(x - d, z, 1.7); }); G.plane('duster', 60, 330, PI); yield .5;
    }), shot('at', [18.9, 1.95, 175.6], [1, 1.5, 187.6], { to: [[17.8, 1.85, 176.2], [1, 1.6, 188]], secs: 5, fov: 46 }), .9, G => { G.pose('madman', 'wild'); }, YARD[0], KEY(['madman'], .4, 0xff9a4a), G => { G.pose('madman', 'phone'); }, shot('close', 'madman'), YARD[1],
    // here he comes: right along it, with the tank open
    G => { KEY(null)(); both(''); fl = fly(G, slop, wet, out); }, shot('at', [20.6, 2.2, 174.6], [6.5, 4.6, 196], { to: [[21, 2.3, 175.6], [1.5, 2.3, 184.5]], secs: 4.2, fov: 50 }), .5, YARD[2], G => { both('duck'); }, function* () { yield () => fl.t > 5.7 || G.skipped(); },
    G => { out(); G.pose('dazza', ''); G.pose('madman', 'cheer'); }, KEY(['dazza', 'madman'], .7, 0xe6ddc8), shot('at', [17.7, 1.8, 175.9], [1, 1.1, 188.4], { to: [[17.2, 1.75, 176.4], [1, 1.1, 188.8]], secs: 5, fov: 44 }), .7, SOAKED[0], G => { G.pose('madman', ''); }, KEY(['dazza', 'madman'], 1.25, 0xf0e4c8), shot('at', [8.9, 1.35, 180], [12.4, 1.15, 180.4], { fov: 40 }), .8, ...SOAKED.slice(1),
    must(G => G.black(function* () { wet(); out(); both(''); N.plane = null; G.fly('duster', null); KEY(null)(); G.time(6.15); G.muck(null, false); drip = 0; G.WPN.clod.m.material.color.setHex(0x6b5136); C.clear(); laid(G); G.me0(17.6, 184.3, .1, 'hips'); G.put('madman', 19.2, 184.1, 0, 'hips'); G.put('dima', 21.2, 185, -.5, ''); G.free('simon'); }))]);
  if (!dark) wet(); out(); yield* play(G, [shot('at', [18.7, 2.9, 178.2], [19.6, .5, 196], { to: [[18.9, 2.1, 179.6], [19.6, .7, 196]], secs: 7, fov: 46 }), 1.3, LOTS[0], shot('group', ['dazza', 'madman', 'dima'], { from: 0 }), LOTS[1], LOTS[2], .3,
    G => G.black(function* () { G.time(6.6); const [x, z] = G.spot(50, -12), y = G.PL.facing(PI); G.put('crispin', x, z, y, 'hips'); G.put('bigsteve', ...G.spot(50.4, -13.7), G.PL.facing(0), 'clip'); G.face('crispin', 'bigsteve'); G.face('bigsteve', 'crispin'); }), shot('two', 'crispin', 'bigsteve'), .3, CARD[0], CARD[1], shot('close', 'crispin'), CARD[2], shot('close', 'bigsteve'), CARD[3], shot('over', 'bigsteve', 'crispin'), CARD[4], CARD[5], .4]);
}
// Down the paddock at about head height, right along the front of it with the tank open. It goes out where that lands, and there's steam coming off it. Gives back how long he's been at it
function fly(G, slop, wet, out) {
  const B = N.blaze, F = B.fire, h = G.hum('duster', 60), S = { t: 0 }; let mist = 0, heard = 0; const hot = [];      // (hot: what's been put out, and is still steaming)
  G.fly('duster', (st, dt) => {
    const t = S.t += dt, v = 38, z = 304 - t * v, x = .6 + Math.sin(t * .5) * 1.2, y = G.h(x, clamp(z, 120, 300)) + 9 + Math.max(0, 172 - z) * .28 + Math.max(0, z - 262) * .22; st.pos.set(x, y, z); st.yaw = PI; st.pitch = z < 172 ? -.16 : z > 262 ? .12 : 0; st.roll = Math.sin(t * 1.3) * .05; st.landed = false; st.spd = v; st.vel.set(0, 0, -v); h.at(st.pos, 1.5, 1.05 - clamp((st.pos.z - G.camera.position.z) / -400, -.1, .1));
    if (z < 236 && z > 150) { B.haze = 0; for (let i = (G.lite ? 330 : 700) * dt + Math.random(); i >= 1; i--) slop.drop(x + (Math.random() < .8 ? rnd(-6, 6) : rnd(4, 14)), y - rnd(.7, 1.3), z + rnd(-2.5, 1), rnd(-1.4, 2.2), -rnd(4, 8), -rnd(10, 18)); if ((mist += dt) > (G.lite ? .034 : .015)) { mist = 0; B.smoke(x + rnd(-5.5, 5.5), y - rnd(1, 2), z + rnd(-1, 1), rnd(1.7, 3), rnd(1.1, 1.7), { glow: 0, muck: 1, vx: rnd(-1, 2), vy: -6.5 - rnd(0, 3), vz: -14, thick: 1 }); } }
    // (it's a good half a second behind him by the time it's down)
    const land = z + 20; if (z < 212) { F.douse((a, b) => b > land); for (const p of [...B.pools]) if (p.z > land) { B.pools.splice(B.pools.indexOf(p), 1); hot.push([p.x, p.z, 0]); if (heard < 3 && p.z < 204 - heard * 15) { heard++; G.sySfx('douse', V.set(p.x, G.h(p.x, p.z) + 1, p.z).clone(), 1, 1.02 - heard * .09, 26); } } } if (z < 158) wet(); if (z < 118) out(); if (z < 60) G.fly('duster', null);
  }); G.also((function* () { for (;;) { const dt = yield* tick(); slop.step(dt); for (const q of hot) { q[2] += dt; if (Math.random() < dt * (G.lite ? 1.8 : 4) * Math.exp(-q[2] / 3.4)) B.smoke(q[0] + rnd(-3, 3), G.h(q[0], q[1]) + rnd(.2, .9), q[1] + rnd(-2.6, 2.6), rnd(1.5, 2.8), rnd(2.4, 4), { glow: 0, grey: rnd(.5, .72), vy: rnd(1.3, 3), vx: rnd(.1, 1.2), thick: .4 }); } } })()); return S;
}
// everybody who's left, in two rows, with a sheet over them, and the first two in the barrow
function laid(G) {
  const k = new FP.Kit(), sheet = 0xd8d3c4, boot = 0x17181b, y0 = G.h(19, 190); for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, x = 19.5 + s * 1.7, z = 188.4 + Math.floor(i / 2) * 1.5, y = G.h(x, z) - y0; k.ball(.5, sheet, x, y + .1, z, 1.72, .36, .52, 14).ball(.16, sheet, x + s * .78, y + .16, z, 1, .8, 1, 10); for (const q of [1, -1]) k.box(.09, .24, .1, boot, x - s * .95, y + .12, z + q * .11, 0, 0, s * .25); } const m = G.prop(k.mesh()); m.position.y = y0;
  const b = new FP.Kit(), g = 0x2f5a3c, h = 0x8a6a42; b.box(.62, .05, .9, g, 0, .5, 0).box(.05, .26, .96, g, .33, .62, 0, 0, 0, -.25).box(.05, .26, .96, g, -.33, .62, 0, 0, 0, .25).box(.7, .28, .05, g, 0, .62, .48, .3).tube(.2, .09, 0x17181b, 0, .2, .66, 0, 0, HP, 16).ball(.3, sheet, 0, .74, .05, .9, .6, 1.5, 12).ball(.27, sheet, .06, .9, .1, .9, .6, 1.5, 12); for (const s of [1, -1]) { b.tube(.022, 1.7, h, s * .26, .47, -.32, HP - .08, 0, 0, 8).box(.04, .46, .04, g, s * .26, .24, -.32); for (const q of [0, 1]) b.box(.1, .11, .25, boot, s * .12 + q * .05, .8 + q * .17, -.72 - q * .05, -.3); } const w = G.prop(b.mesh()); w.position.set(22.4, G.h(22.4, 186.1), 186.1); w.rotation.y = -2.5;
}

export const NIGHT = [post, fight, burner, dawn];
