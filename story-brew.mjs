// Home Brew. Dima makes his grandmother's mushroom soup, Madman has three bowls of it, and so do you. What you see for the rest of the
// night isn't there. What was there comes out in the morning, with half of Warren standing round. The look of it's in trip.mjs, and
// what G can do is in syHost in index.html, as it is for the rest of the story (see story-acts.mjs).
import * as THREE from 'three';
import { voice, shot, must, pick, play, place, chat, Quips } from './story.mjs?v=9';
import * as FP from './fun-props.mjs?v=5';
import { HOLDS } from './hands.mjs?v=3';
import { Trip, Road, Lots, Party, Pixels, mushroom, pie, golfball, hat, stubby, gnome, mark, markPaint } from './trip.mjs?v=4';

const T3 = THREE.Vector3, PI = Math.PI, HP = PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), face = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]), rnd = i => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
function* tick() { return yield dt => dt || false; }
const deep = (who, rate) => (text, o) => voice(who)(text, { rate, ...o });
const madman = voice('madman'), dima = voice('dima'), dazza = voice('dazza'), pig = voice('pig'), boar = deep('boar', 1.08), moon = voice('moon'), giant = deep('giant', .72), tiny = deep('steve', 1.6), huge = deep('crispin', .74);
const reid = voice('reid'), nguyen = voice('nguyen'), shaz = voice('shaz'), merv = voice('merv'), robbo = voice('robbo');

/* ---------- how people hold themselves ---------- */
const hold = (t, at, f, p, e, part = 'bar') => { t.at.set(...at); t.f.set(...f); t.p.set(...p); t.e.set(...e); t.part = part; return ['fist', 1]; };
// a fist round something that hangs straight down out of it (o: how far round it's been stirred), and one round a handle that points where they're looking
const STIR = (P, s, t, o = 0) => hold(t, [.02 + Math.cos(o) * .07, .10, .50 + Math.sin(o) * .07], [-.15, 0, 1], [-1, 0, -.15], [.6, -.75, -.3]), GRIP = (P, s, t) => hold(t, [.15, -.07, .24], [-.02, -1, -.08], [-1, .02, 0], [.45, -.3, -.8]);
// a bowl: held out in one hand (o: 0), then up to the mouth and tipped into it (1), with the other hand helping it along
const _up = () => ({ at: new T3(), f: new T3(), p: new T3(), e: new T3() }), _lip = _up();
const lips = (P, s, u, tip, out = 0) => { HOLDS.tin(P, s, _lip, 1); const c = Math.cos(tip), n = Math.sin(tip); _lip.at.x += out; _lip.at.y += .026 + .085 * n - .045 * c; _lip.at.z += -.054 + .045 * n + .085 * c; return _lip; };
export const BOWL = (P, s, t, o = 0) => { hold(t, [.08, .235, .5], [-.1, .1, 1], [-.35, .95, 0], [.45, -.85, -.2], 'grip'); if (o > 0) { const u = smooth(0, .7, o), a = .1 + .85 * smooth(.5, 1, o), L = lips(P, s, u, a); t.at.lerp(L.at, u); t.f.lerp(L.f.set(-.9, .25 + Math.sin(a) * .2, .35), u); t.p.lerp(L.p.set(-.2, Math.cos(a), -Math.sin(a)), u); t.e.lerp(L.e.set(.8, -.6, .1), u); } return ['easy', 0]; };
const HELP = (P, s, t, o = 0) => { const L = lips(P, s, 1, .1 + .85 * smooth(.5, 1, o), .088); t.at.copy(L.at); t.f.set(-.12, .5, .85); t.p.set(-1, .15, -.1); t.e.set(.75, -.65, 0); t.part = 'palm'; return ['flat', .6]; };
const legs = (n, l, r = -l) => { const P = n?.P; if (!P) return; P.hipL.rotation.z = l; P.hipR.rotation.z = r; };
export const POSES = {
  // on the back of something, a knee either side of it and hanging on
  ride: (Q, t, k, m, n) => { legs(n, .62); Object.assign(Q, { sat: 1, hipL: -1.02, hipR: -1.02, kneeL: 1.25, kneeR: 1.25, torsoX: .2 + Math.sin(t * 9) * .03, shLx: -1.02, shRx: -1.02, shLz: .1, shRz: -.1, elL: -.42, elR: -.42, gL: 'fist', gR: 'fist', headX: -.06 }); return [0, 0]; },
  // on hands and knees, with somebody on your back
  crawl: (Q, t, k, m) => { const w = Math.sin(t * 5.2) * (m.go ? .24 : 0); Object.assign(Q, { sat: 1, hipL: -.1 + w, hipR: -.1 - w, kneeL: 1.5, kneeR: 1.5, torsoX: 1.22, shLx: -1.3 - w, shRx: -1.3 + w, shLz: .1, shRz: -.1, elL: -.08, elR: -.08, headX: -.75, gL: ['flat', .5], gR: ['flat', .5] }); Q.bodyY = .46; return [0, 0]; },
  // one foot in the air, over whoever's going to get it. m.lift: how high
  stomp: (Q, t, k, m) => { const l = m.lift || 0; Object.assign(Q, { hipR: -1.35 * l, kneeR: 1.5 * l, hipL: .06 * l, kneeL: .1 * l, torsoX: -.08 + .2 * l, shLx: -.5 * l, shRx: .5 * l, shLz: .3 + .8 * l, shRz: -.3 - .8 * l, elL: -.5, elR: -.5, headX: .42 }); return [0, 0]; },
  // looking down at something very small
  loom: (Q, t) => { Object.assign(Q, { headX: .5, torsoX: .1, shLz: .3, shRz: -.3, elL: -.4 + Math.sin(t * 2) * .05, elR: -.4 }); return [0, 0]; },
  // having some. m.sip: how far up it is
  slurp: (Q, t, k, m) => { const o = m.sip || 0; if (o > .12) Q.L = [HELP, o]; else Object.assign(Q, { shLx: .1, shLz: .12, elL: -.5 }); Q.headX = .1 - .42 * smooth(.5, 1, o); Q.torsoX = -.05 * o; return [0, 0]; },
  stir: (Q, t, k) => { Q.R = [STIR, t * 2.4]; Q.L = 'hip'; if (!k) Q.headX = .2; return [0, 0]; },
  // flat out on your back, like a starfish
  star: (Q, t, k, m, n) => { legs(n, .28); Object.assign(Q, { sat: 1, shLz: 1.3, shRz: -1.15, elL: -.25, elR: -.5, hipL: .02, hipR: .02, kneeL: .08, kneeR: .02, headX: .05 }); return [0, 0]; },
  // a leaf blower from the hip, and the other hand in the air, like at a rodeo
  blower: (Q, t) => { Q.R = GRIP; Q.L = ['up', Math.sin(t * 5) * .5]; Object.assign(Q, { torsoX: .08, hipL: -.25, hipR: .2, kneeL: .3, kneeR: .15, torsoY: Math.sin(t * 2.1) * .16 }); return [0, 0]; },
};

/* ---------- what has to be put back, however it ends ---------- */
const B = { was: new Map(), bare: new Map(), hats: [] }; let TRIP = null;
// somebody's this many times the size they were. They move like it, too
function grow(G, who, k) { const n = G.who(who); if (!B.was.has(n)) B.was.set(n, n.s); n.s = B.was.get(n) * k; n.root.scale.setScalar(n.s); n.sy.big = k; n.sy.slow = k > 1 ? Math.max(.42, 1 / Math.sqrt(k)) : Math.min(1.8, 1 / Math.sqrt(k)); return n; }
// the pig who's Madman, or the other way round: his cap, his sunnies, his beard. And the ones with the guns
function wear(a, his, tusks) {
  const k = new FP.Kit(), c = his ? 0x24272c : 0xf2f4f6, b = his ? 0x24272c : 0x2f6f4e; k.tube(.1, .07, c, 0, .185, 0, -.12, 0, 0, 16, .082).ball(.082, c, 0, .218, -.004, 1, .5, 1, 14).box(.13, .012, .11, b, 0, .16, .115, .12);
  for (const s of [1, -1]) k.box(.09, .058, .014, 0x0d0e10, s * .056, .078, .196, -.3, s * .5).box(.012, .014, .18, 0x0d0e10, s * .125, .088, .1, 0, s * .1); k.box(.034, .012, .014, 0x0d0e10, 0, .088, .214);
  if (his) k.ball(.075, 0x4a3122, 0, -.125, .16, 1.05, .8, 1.25, 12).ball(.05, 0x4a3122, .075, -.07, .09, .7, 1.3, 1, 10).ball(.05, 0x4a3122, -.075, -.07, .09, .7, 1.3, 1, 10);
  if (tusks) for (const s of [1, -1]) k.tube(.016, .1, 0xf3ead8, s * .08, -.03, .27, -.3, 0, -s * .55, 8, .002);
  a.M.head.add(k.mesh(false)); return a;
}
const nod = (G, a, who, k) => { if (G.S0.line?.who === who) a.M.head.rotation.x += Math.sin(G.t * 15) * k - k * .4; };
function head(P, k) { P.head.scale.setScalar(k); B.head = P; }
function headBack() { if (B.head) B.head.head.scale.setScalar(1); B.head = null; }
function tidy(G) {
  for (const [n, s] of B.was) { n.s = s; n.root.scale.setScalar(s); if (n.sy) n.sy.big = n.sy.slow = 0; } B.was.clear(); headBack(); dress(); legs({ P: G.DAZZA }, 0); for (const h of B.hats) h.visible = true; B.hats = [];
}
function trip(G, want, now) {
  G.after = () => tidy(G); headBack(); dress(); if (!TRIP?.on) TRIP = new Trip({ lite: G.lite }); G.fx(TRIP); const T = TRIP; T.want = want; T.rate = .5; T.look = null; if (now) T.k = want; G.also((function* () { for (;;) { const dt = yield* tick(); T.step(dt); const L = G.S0.line, on = L?.who === 'moon'; T.d.say.value += ((on ? .5 + .5 * Math.sin(T.t * 17) : 0) - T.d.say.value) * Math.min(1, dt * 16); } })()); return T;
}
// Somebody in their birthday suit: no shirt, no trousers and no boots, and nothing drawn that wasn't there before. dress: everybody's got their gear back on
function bare(G, who) {
  const P = who === 'dazza' ? G.DAZZA : G.own(who), u = P.ppl?.u; if (!u || B.bare.has(P)) return; const s = u.uSkin.value, S = u.uSt.value, b = { u: Object.fromEntries(['uSh', 'uSh2', 'uPa', 'uShoe', 'uSt', 'uPat', 'uFx'].map(k => [k, u[k].value.clone()])), c: [] }; B.bare.set(P, b);
  for (const k of ['uSh', 'uSh2', 'uPa', 'uShoe']) u[k].value.copy(s); S.set(.5, 0, 0, 1); u.uPat.value.set(0, 0, 0, 0); u.uFx.value.w = 0;
  for (const o of P.torso.children) { const c = o.isMesh && !o.geometry.attributes.color && !o.material.map && o.material.color; if (c && !b.c.some(q => q[0] === c)) { b.c.push([c, c.clone()]); c.copy(s).multiplyScalar(.9); } }      // (his gut's a bit of him too. His hat and his sunnies aren't)
}
function dress(P) { for (const [p, b] of B.bare) { if (P && P !== p) continue; const u = p.ppl?.u; if (u) for (const k in b.u) u[k].value.copy(b.u[k]); for (const [c, was] of b.c) c.copy(was); B.bare.delete(p); } }
// Dubbo Street, in metres from the middle of the roundabout, and back again
function street(G) { const o = G.townPoint(0, 0), a = G.townPoint(1, 0), b = G.townPoint(0, 1), U = [a[0] - o[0], a[1] - o[1]], V = [b[0] - o[0], b[1] - o[1]]; return { o, p: (u, v) => [o[0] + U[0] * u + V[0] * v, o[1] + U[1] * u + V[1] * v], uv: (x, z) => [(x - o[0]) * U[0] + (z - o[1]) * U[1], (x - o[0]) * V[0] + (z - o[1]) * V[1]], yaw: (u, v) => Math.atan2(U[0] * u + V[0] * v, U[1] * u + V[1] * v), at: (u, v, h) => { const [x, z] = G.townPoint(u, v); return [x, G.h(x, z) + h, z]; } }; }

/* ================================================================
   Three bowls of it
   ================================================================ */
const B_POT = [187.2, 49.2], B_MOON = [1, .3, -.22];
const B_SOUP = [dima('Sit, sit. Is recipe of my grandmother.', { gap: .3 }), madman('What’s in it?'), dima('Mushroom.', { gap: .35 }), madman('What sort of mushroom?'), dima('Blue one.', { gap: .5 }), madman('Smells like a wet dog’s arse.', { gap: .2 }), dima('One bowl, you sleep like baby. Two bowl, you talk with God.', { gap: .2 }), madman('And three?', { gap: .3 }), dima('Grandmother had three. She married a tractor.', { gap: .7 })];
const B_FIRST = madman('Get it into ya, Dazza.'), B_SAY = pick({ 'Yeah.': [shot('close', 'madman'), madman('Good lad.', { gap: .2 })], 'Nah.': [shot('close', 'dima', { side: -1 }), dima('Is rude to say no. Grandmother is watching.', { gap: .3 })], 'Mate.': [shot('close', 'dima', { side: -1 }), dima('See? He calls me mate. Now I cry in soup.', { gap: .3 })] });
const B_MORE = [madman('That’s actually bloody all right, that. Fill her up.', { gap: .2 }), dima('Slow. Is not race.'), madman('It’s always a race. Again.', { gap: .2 }), dima('That is three, Madman.'), madman('Who’s counting?'), dima('Grandmother.', { gap: .5 })];
const B_LATE = [madman('I can’t feel a thing. I reckon you’ve cooked a dud, Dima.', { gap: .7 }), madman('Has your head always been that big?', { gap: .4 }), dima('Is family head.', { gap: .5 }), madman('Dazza. Don’t look now. The moon’s wearing a hat.', { gap: .4 }), dazza('…Mate.', { gap: .3 }), madman('Nobody move. If we don’t move, it can’t see us.', { gap: .6 }), moon('Good evening, gentlemen.', { gap: .6 }), madman('Oh, fuck.', { gap: .4 })];

function* brewOpen(G) {
  const [x, z] = B_POT, y = G.h(x, z), T = trip(G, 0, true), A = [x - 1.02, z - .82], M = [x + 1.12, z - .74], D = [x + .04, z + .66]; G.time(18.9); G.dogs(false); T.moon(...B_MOON);
  // the pot, on a crate, with what's in it bobbing about
  const pot = G.prop(new FP.Kit().box(.62, .5, .5, 0x9b7a4c, 0, .25, 0).box(.64, .04, .52, 0x7d6039, 0, .16, 0).box(.64, .04, .52, 0x7d6039, 0, .36, 0).tube(.24, .3, 0xb43a2c, 0, .66, 0, 0, 0, 0, 22, .27).tube(.283, .025, 0x2b2b30, 0, .805, 0, 0, 0, 0, 22).tube(.262, .02, 0x6d4aa8, 0, .815, 0, 0, 0, 0, 22).box(.1, .03, .04, 0x2b2b30, .3, .72, 0).box(.1, .03, .04, 0x2b2b30, -.3, .72, 0).mesh()); pot.position.set(x, y, z);
  const bits = new Lots(mushroom(), 7); G.prop(bits.mesh); G.also((function* () { for (let t = 0; ;) { t += yield* tick(); for (let i = 0; i < 7; i++) { const a = i * 2.4 + t * .5, r = .05 + (i % 3) * .065; bits.put(i, x + Math.cos(a) * r, y + .77 + Math.sin(t * 2 + i) * .012, z + Math.sin(a) * r, a, .11 + (i % 2) * .035, Math.sin(t + i) * .3, .3); } } })());
  const ladle = G.prop(new FP.Kit().tube(.009, .42, 0xc9ced2, 0, -.16, 0, 0, 0, 0, 8).ball(.05, 0xc9ced2, 0, -.38, .02, 1, .6, 1, 10).mesh()); G.put('dima', ...D, PI, 'stir'); G.give('dima', 'R', STIR, ladle);
  // a bowl each. What's in it goes down as they get through it, bits and all, and it's full again next time you look
  const bowls = {}, chunk = new THREE.MeshLambertMaterial({ vertexColors: true }), bowl = w => { const o = G.prop(new THREE.Group()), soup = new FP.Kit().tube(.078, .008, 0x6d4aa8, 0, 0, 0, 0, 0, 0, 16).mesh(), bits = [[.02, .5], [-.035, 2.4], [.01, 4.4]].map(([r, a], i) => { const m = new THREE.Mesh(shroom, chunk); m.position.set(Math.cos(a) * .04, -.006, Math.sin(a) * .035); m.rotation.set(r * 9, a, .3); m.scale.setScalar(.034 + i * .004); soup.add(m); return m; }); o.add(new FP.Kit().tube(.055, .05, 0xe9ecee, 0, .02, 0, 0, 0, 0, 16, .085).mesh(), soup); const b = bowls[w] = { o, how: [BOWL, 0], fill(k) { soup.visible = k > .04; soup.position.y = .008 + .034 * k; soup.scale.set(.72 + .28 * k, 1, .72 + .28 * k); bits.forEach((m, i) => { m.visible = k > .3 + i * .22; }); } }; b.fill(1); return G.give(w, 'R', b.how, o, [0, 0, 0], [0, 0, 0]); }, shroom = mushroom();
  G.put('madman', ...M, face(M, B_POT)); G.me0(...A, face(A, B_POT)); bowl('madman'); bowl('dazza'); yield .3;
  const eye = [x - 2.6, y + 1.5, z - 3.4];
  // down the hatch: up it comes, tipped right back till it's gone, and down again. (All of them at once, a bit out of step)
  const sip = (k, ...who) => function* () {
    const M = who.map(w => w === 'dazza' ? G.S0.me : G.who(w).sy), R = who.map((w, i) => i * .17), end = 2.25 + .17 * (who.length - 1); who.forEach((w, i) => { bowls[w].fill(1); G.pose(w, 'slurp'); M[i].sip = 0; }); let heard = 0;
    for (let t = 0; t < end && !G.skipped();) { t += yield* tick(); who.forEach((w, i) => { const u = t - R[i]; bowls[w].how[1] = M[i].sip = smooth(0, .6, u) * (1 - smooth(1.65, 2.15, u)); bowls[w].fill(1 - smooth(.6, 1.6, u)); }); while (heard < who.length && t > .5 + heard * .3) { heard++; G.sySfx('slurp', null, .95, .88 + Math.random() * .24); T.want = k; } }
    T.want = k; who.forEach((w, i) => { bowls[w].how[1] = M[i].sip = 0; G.pose(w, ''); });
  }, eats = (w, o) => shot('close', w, { wide: 1.1, tall: .92, up: .02, fov: 34, ...o }), all3 = shot('at', [x + 2.35, y + 1.5, z + 1.05], [x - .15, y + 1.2, z - .72], { to: [[x + 2.05, y + 1.46, z + .85], [x - .2, y + 1.22, z - .72]], secs: 4, fov: 38 });
  yield* play(G, [place('The dongas', 'Sundown. Something’s cooking'), shot('at', [x + 6.2, y + 2.4, z - 7], [x, y + .9, z], { to: [[x + 3, y + 1.6, z - 3.6], [x - .1, y + 1.05, z]], secs: 7, fov: 40 }), 1.1, B_SOUP[0], shot('close', 'madman'), B_SOUP[1], shot('close', 'dima'), B_SOUP[2], shot('two', 'madman', 'dima'), B_SOUP[3], B_SOUP[4], shot('close', 'madman', { side: -1 }), B_SOUP[5], shot('close', 'dima', { side: -1 }), B_SOUP[6], shot('two', 'madman', 'dima'), B_SOUP[7], shot('close', 'dima'), B_SOUP[8],
    shot('close', 'madman'), G => { G.face('madman', 'dazza'); }, B_FIRST, shot('close', 'dazza'), B_SAY, eats('dazza'), sip(.12, 'dazza'), eats('madman', { side: -1 }), G => { G.face('madman', 'dima'); }, sip(.15, 'madman'), .2, B_MORE[0], shot('at', [x + .12, y + 1.62, z - 1.02], [x, y + .8, z], { fov: 36 }), .9, shot('two', 'madman', 'dima', { side: -1 }), B_MORE[1], B_MORE[2], all3, .2, sip(.22, 'madman', 'dazza'), .3, shot('close', 'dima'), B_MORE[3], eats('madman', { side: -1, wide: .8, tall: .8, fov: 30 }), sip(.3, 'madman'), .15, B_MORE[4], shot('close', 'dima', { side: -1 }), B_MORE[5],
    // a while later
    function* () { yield* G.black(function* () { G.time(19.25); T.k = T.want = .3; T.rate = .12; G.face('madman', null); yield .5; }); }, shot('at', [x + .2, y + 1.5, z - 4.6], [x, y + 1.05, z], { to: [[x + .1, y + 1.4, z - 3.7], [x, y + 1.1, z]], secs: 6, fov: 42 }), 1.2, B_LATE[0], G => { T.want = .55; G.also((function* () { const P = G.own('dima'); for (let k = 1; k < 1.95;) { k = Math.min(1.95, k + (yield* tick()) * .55); head(P, k); } })()); }, shot('close', 'dima', { wide: 1.5, tall: 1.25 }), 1.5, shot('two', 'madman', 'dima', { side: -1, tall: 1.35 }), B_LATE[1], shot('close', 'dima', { side: -1, wide: 1.5, tall: 1.25 }), B_LATE[2],
    shot('close', 'madman'), G => { T.want = .85; G.face('madman', [x + 30, z - 6]); G.mind('dazza', [x + 30, z - 6]); }, B_LATE[3], shot('at', eye, [eye[0] + B_MOON[0] * 20, eye[1] + 4.4, eye[2] + B_MOON[2] * 20], { fov: 56 }), 1.5, shot('two', 'dazza', 'madman'), B_LATE[4], B_LATE[5], G => { T.d.cross_.value = .6; }, shot('at', eye, [eye[0] + B_MOON[0] * 20, eye[1] + 5.6, eye[2] + B_MOON[2] * 20], { fov: 34 }), B_LATE[6], shot('two', 'madman', 'dima'), G => { T.want = 1; T.rate = .8; G.sySfx('dream', null, .9); }, B_LATE[7], G => G.shut()]); headBack();
}

/* ================================================================
   The pig, and the road
   ================================================================ */
const B_HOG = [pig('Dazza! Don’t panic. It’s me.', { gap: .4 }), dazza('…Mate.', { gap: .4 }), pig('Do I look any different to you?')], B_TALL = pick({ 'Yeah.': [pig('It’s the haircut. I knew it.', { gap: .3 })], 'Nah.': [pig('Good. ’Cause I feel a bit crook.', { gap: .3 })], 'Mate.': [pig('Don’t you mate me. Why are you so bloody tall?', { gap: .3 })] }), B_HOP = [pig('Hop on. I know a place that does pies.', { gap: .2 }), pig('There’s a road here. It wasn’t here before, but I don’t want to hurt its feelings.', { gap: .3 })];
const B_CHAT = [pig('That’s it! Grip with ya knees!'), pig('Left at the moon, then straight on till you smell chips!'), moon('Good evening, Dazza.', { gap: .3 }), pig('Don’t talk to the moon. He only wants the land.'), pig('I’ve got four legs, Dazza! Four! What the fuck have I been doing with two?'), moon('I could put such a lovely golf course on you.'), pig('Can you hear that? That’s the colour orange.'), pig('Nearly there! Or we’ve been there since Tuesday!')];
const B_OW = new Quips([pig('Oi! That’s me good side!'), pig('Ow! Right in the bacon!'), pig('Steer, ya dozy prick!'), pig('Who put that there?')], .5), B_PIE = new Quips([pig('Pie! Get the pie!'), pig('Ooh, steak and pepper!'), pig('Don’t tell Shaz!')], 9), B_WHEE = new Quips([pig('I’m a bird! I’m a big fat bird!'), pig('Do that again!')], 14), B_BIG = pig('Big stubby! Jump!');
const B_NEED = 20, B_V = 23;
// what's on it, how far along, and how far left of the middle: golf balls coming at you, rows of witch's hats walking across, stubbies rolling down it, and pies
const ON = { ball: [[118, 2.6], [136, -2.6], [205, 0], [221, 4.2], [222, -4.2], [352, -1.5], [368, 3], [386, -3.6], [532, 0], [541, 4.3], [550, -4.3], [668, -3], [684, 3], [700, -.8], [716, 2.4], [838, 0], [852, -3.7], [853, 3.7], [870, .4]], hats: [262, 424, 604, 766, 900], stub: [306, 486, 640, 800], pie: [] };
for (const [s, a, b, n = 3, y = 1] of [[62, 0, 0], [160, 2.5, -2.5], [300, 0, 0, 3, 1.9], [402, -3, -3], [480, 2, 2, 3, 1.9], [570, 0, 0], [634, -2, -2, 3, 1.9], [738, 3.4, 3.4], [794, 0, 0, 3, 1.9], [918, 0, 0]]) for (let i = 0; i < n; i++) ON.pie.push([s + i * 6, lerp(a, b, n > 1 ? i / (n - 1) : 0), y]);
// from a paddock out the back of town, up over the top of everything, and down on to Dubbo Street
function way(G, S) { const out = []; for (let i = 0; i <= 260; i++) { const q = i / 260, [x, z] = S.p(-985 + q * 930, 175 * Math.sin(q * 7.4 + .3) * (1 - q) ** 1.35); out.push([x, G.h(x, z) + .5 + 2.6 * smooth(.008, .04, q) * smooth(1, .985, q) + 32 * Math.sin(PI * q) ** 1.35, z]); } for (let k = 0; k < 6; k++) for (let i = 1; i < 260; i++) out[i][1] = (out[i - 1][1] + out[i][1] * 2 + out[i + 1][1]) / 4; return out; }
let goes = 0;

function* brewRide(G, fresh) {
  const T3 = G.T, S = street(G), T = trip(G, 1, true), V = (...a) => new T3.Vector3(...a); T.rate = .8; T.d.cross_.value = .15; G.quiet(true); if (!fresh) yield* G.shut(); G.time(16.6); G.dogs(false); G.dead = 'You fell off the pig';
  const W = way(G, S), R = new Road(W), y0 = R.yaw[0], P0 = W[0], from = (f, l) => [P0[0] + Math.sin(y0) * f + Math.cos(y0) * l, P0[2] + Math.cos(y0) * f - Math.sin(y0) * l], end = S.p(-55, 0); G.prop(R.mesh); G.stand(...from(-9, 0), y0);
  T.moon(end[0] - P0[0], Math.hypot(end[0] - P0[0], end[1] - P0[2]) * .36, end[1] - P0[2]);
  // mushrooms, as tall as they have to be to look over the edge of the road at you
  const F = new Lots(mushroom(), 52), p = V(), col = new T3.Color(); G.prop(F.mesh); for (let i = 0; i < 52; i++) { const s = -14 + i / 51 * (R.len - 150), side = i % 2 ? 1 : -1, near = s < 40, off = (near ? 9 + rnd(i) * 12 : 13 + rnd(i) * 34), a = R.at(Math.max(0, s), side * off, p), x = p.x + (s < 0 ? Math.sin(a) * s : 0), z = p.z + (s < 0 ? Math.cos(a) * s : 0), g = G.h(x, z), h = near ? 2.4 + rnd(i + 90) * 5 : clamp((p.y - g) * (.75 + rnd(i + 40) * .6), 5, 38); F.put(i, x, g - .1, z, rnd(i + 7) * 6, h, (rnd(i + 3) - .5) * .14, (rnd(i + 5) - .5) * .14); F.tint(i, col.setHSL((.93 + rnd(i + 11) * .55) % 1, .75, .72)); }
  const balls = new Lots(golfball(), ON.ball.length), hats = new Lots(hat(), ON.hats.length * 6), stubs = new Lots(stubby(), ON.stub.length), pies = new Lots(pie(), ON.pie.length), party = new Party(G.lite ? 120 : 200); for (const o of [balls, hats, stubs, pies, party]) G.prop(o.mesh);
  const hog = wear(G.pig('pink', 2), true), put = (x, y, z) => hog.pos.set(x, y, z), me = from(-6.2, 1.2), E = new T3.Euler(0, 0, 0, 'YXZ'), Q = new T3.Quaternion();
  const trot = dt => { G.hoof(hog, dt); nod(G, hog, 'pig', .11); };
  if (!fresh) {
    const at = from(-3.1, -.6), start = from(9, -19); put(start[0], G.h(...start), start[1]); hog.yaw = face(start, at); G.me0(...me, y0 - .5); G.view(y0); let go = 0;
    const come = G.also((function* () { for (;;) { const dt = yield* tick(); if (go) { const d = [at[0] - hog.pos.x, at[1] - hog.pos.z], l = Math.hypot(...d), want = l > .3 ? Math.min(6, l * 1.8) : 0; hog.sp = want; hog.yaw += wrap((l > .6 ? Math.atan2(...d) : face(at, me)) - hog.yaw) * Math.min(1, dt * 7); if (want) { hog.pos.x += d[0] / l * want * dt; hog.pos.z += d[1] / l * want * dt; } } hog.gy = G.h(hog.pos.x, hog.pos.z); trot(dt); R.step(dt); } })()); yield .5; const y = G.h(...me), L = from(4, 3);
    const mug = [at[0] + Math.sin(face(at, me)) * 1.1, G.h(...at) + 1.35, at[1] + Math.cos(face(at, me)) * 1.1]; G.open();
    yield* play(G, [shot('at', [...from(-17, 5)].flatMap((v, i) => i ? [y + 2.2, v] : [v]), [L[0], y + 4, L[1]], { to: [[...from(-13, 3.4)].flatMap((v, i) => i ? [y + 1.7, v] : [v]), [L[0], y + 3.4, L[1]]], secs: 7, fov: 58 }), 2, must(() => { go = 1; G.squeal(hog.pos, 'fa_grunt1', 1.2, .8, 30); }), 1.9, B_HOG[0], shot('close', 'dazza'), B_HOG[1], shot('at', [me[0] + Math.sin(y0) * .3, y + 1.55, me[1] + Math.cos(y0) * .3], mug, { fov: 42 }), B_HOG[2], shot('close', 'dazza', { side: -1 }), B_TALL, shot('at', [...from(-9.5, 1.9)].flatMap((v, i) => i ? [y + 1.8, v] : [v]), mug, { fov: 46 }), B_HOP[0], shot('at', [...from(-12, -2.5)].flatMap((v, i) => i ? [y + 1.2, v] : [v]), [...from(12, 0)].flatMap((v, i) => i ? [y + 5, v] : [v]), { fov: 60 }), B_HOP[1]]); come.stop();
  }
  yield* G.black(function* () { G.me0(...from(0, 0), y0, 'ride'); G.hold(true); yield .1; });
  // off you go
  let s = 9, v = 6, l = 0, vl = 0, h = 0, vh = 0, hearts = 3 + Math.min(2, goes), hurt = 0, got = 0, air = 0, told = false, roll = 0, t = 0; const max = hearts, had = new Set(), eye = V(), look = V(), q = V(), up = V(), D = G.DAZZA; let gone = false;
  G.goal('Hang on to the pig', { small: () => `Pies ${got}/${B_NEED}`, right: () => '♥'.repeat(hearts) + '♡'.repeat(max - hearts), bar: ['To town', () => s / R.len], hold: true }); G.music('pig'); G.also(chat(G, B_CHAT, 1.2, 3.4));
  G.cam(() => { R.at(Math.max(.1, s - 8.6), l * .72, eye); eye.y += 3.5; R.at(s + 10, l * .84, look); look.y += 1.25 + h * .4; G.eye(eye, look, 60 + (v - 14) * .9, roll); });
  const bang = (x, y, z, n) => party.burst(x, y, z, n, 7, 1, y - 4), ouch = () => { if (hurt > 0) return; hurt = 1.4; hearts--; v *= .5; G.shake(.55); G.squeal(hog.pos, 'fa_squeal', 1.3, .85, 30); G.pop(hearts ? 'Ow!' : 'Off you go!', 'bad'); B_OW.say(G, G.t, true); if (!hearts) gone = true; };
  try {
    for (;;) {
      const dt = yield* tick(); t += dt; R.step(dt); party.step(dt); hurt = Math.max(0, hurt - dt); const top = Math.min(B_V, 13 + t * .75); v += (top - v) * Math.min(1, dt * .9); s += v * dt; vl += (-G.raw.x * 10.5 - vl) * Math.min(1, dt * 7); l = clamp(l + vl * dt, -5.1, 5.1); if (Math.abs(l) === 5.1) vl *= .5;
      if (G.raw.jump && !h) vh = 7.6; if (vh || h) { if (!air) { G.sfx('thud', hog.pos, .35, 1.6, 14); } air += dt; vh -= 17 * dt; h += vh * dt; if (h <= 0) { if (air > .6) B_WHEE.say(G, G.t); h = vh = air = 0; G.sfx('thud', hog.pos, .5, 1.1, 16); } }
      // everything that's on it. The ones coming the other way get to where they're marked as you do. (peek: what's coming, for the robot in tools/check-story.cjs)
      const see = G.peek; if (see) { see.length = 0; see.s = s; see.l = l; see.h = h; see.v = v; }
      ON.ball.forEach(([at, u], i) => { const b = at + (at - s) * .4; if (b - s > 190 || s - at > 12) { balls.off(i); return; } see?.push(['ball', b - s, u]); R.at(b, u, q); balls.put(i, q.x, q.y + 1.3, q.z, y0, 1.3, -b / 1.3); if (Math.abs(b - s) < 2 && Math.abs(u - l) < 1.75 && h < 2 && !had.has('b' + i)) { had.add('b' + i); bang(q.x, q.y + 1.2, q.z, 14); ouch(); } });
      ON.hats.forEach((at, j) => { const seen = at - s < 170 && s - at < 10, mid = 2.7 * Math.sin(t * 1.25 + j * 2); [-6.8, -5, -3.3, 3.3, 5, 6.8].forEach((o, i) => { const u = o + mid, n = j * 6 + i; if (!seen || Math.abs(u) > 5.9) { hats.off(n); return; } see?.push(['hat', at - s, u]); const a = R.at(at, u, q), w = Math.sin(t * 9 + i * 1.7); hats.put(n, q.x, q.y + Math.abs(w) * .16, q.z, a + PI + (Math.cos(t * 1.25 + j * 2) > 0 ? -.5 : .5), 1.25, 0, w * .12); if (Math.abs(at - s) < 1.1 && Math.abs(u - l) < 1.05 && h < 1 && !had.has('h' + n)) { had.add('h' + n); bang(q.x, q.y + .8, q.z, 10); ouch(); } }); });
      ON.stub.forEach((at, i) => { const b = at + (at - s) * .3; if (b - s > 190 || s - at > 12) { stubs.off(i); return; } see?.push(['stub', b - s, 0]); const a = R.at(b, 0, q); stubs.put(i, q.x, q.y, q.z, a, 1, 0, 0); if (b - s < 44 && b > s && !had.has('t' + i)) { had.add('t' + i); if (!i || !G.talking()) { G.hush(); G.line(B_BIG.who, B_BIG.text); } if (i < 2) G.pop('Jump!', 'up'); } if (Math.abs(b - s) < 1.2 && h < .95 && !had.has('s' + i)) { had.add('s' + i); bang(q.x, q.y + .8, q.z, 14); ouch(); } });
      ON.pie.forEach(([at, u, y], i) => { if (had.has('p' + i) || at - s > 160 || s - at > 6) { pies.off(i); return; } see?.push(['pie', at - s, u]); R.at(at, u, q); pies.put(i, q.x, q.y + y + Math.sin(t * 3 + i) * .12, q.z, t * 2.4 + i, 1.15, .35); if (Math.abs(at - s) < 1.8 && Math.abs(u - l) < 1.7 && h < y + 1.3) { had.add('p' + i); got++; G.sfx('find', null, .6, 1 + (got % 3) * .12); bang(q.x, q.y + y, q.z, 5); B_PIE.say(G, G.t); if (got === B_NEED) { G.star(0); G.pop('Twenty pies!', 'good'); } } });
      // the pig, and you on it
      const a = R.at(s, l, q), pitch = R.up(s, l), lean = R.lean(s) + clamp(-vl * .035, -.3, .3); hog.pos.copy(q); hog.gy = q.y + h; hog.pos.y = hog.gy; hog.yaw = a + clamp(vl / Math.max(v, 8), -.4, .4); hog.sp = 3.4 + v * .12; trot(dt); E.set(-pitch * .9 - vh * .035, hog.yaw, lean + (hurt > .9 ? Math.sin(t * 40) * .16 : 0)); Q.setFromEuler(E); hog.M.root.quaternion.copy(Q); hog.M.root.position.set(q.x, q.y + h, q.z); hog.M.root.visible = true;
      up.set(0, B_SEAT, -.06).applyQuaternion(Q).add(hog.M.root.position); G.F.pos.copy(up); D.root.position.copy(up); D.root.quaternion.copy(Q); roll += (lean * .5 - roll) * Math.min(1, dt * 4);
      if (gone) { yield .5; goes++; G.fail('You fell off the pig'); } if (!told && t > .6) { told = true; G.toast(G.pc ? 'Steer: A and D. Jump: space' : 'Steer with the stick, and Jump over what you can’t go round', 4.5); }
      if (s > R.len - 16) break;
    }
  } finally { G.music(false); G.goal(null); }
  goes = 0; G.bill(got === 1 ? 'A pie' : got + ' pies', got * 7); yield* G.shut(); G.cam(null); for (const o of [balls, hats, stubs, pies, F, R]) o.mesh.visible = false; hog.M.root.visible = false; party.mesh.visible = false; legs({ P: D }, 0);
}
const B_SEAT = .62;

/* ================================================================
   The roundabout
   ================================================================ */
let tries = 0;
const B_SQ = [boar('Attention, two legs! This roundabout has been acquired!', { gap: .25 }), boar('From Monday, it’s a square.', { gap: .5 }), pig('They’ve got guns, Dazza. Who the fuck gives a pig a gun?', { gap: .4 }), dazza('Nah.', { gap: .5 }), pig('Where were you keeping that?', { gap: .4 }), dazza('Mate.', { gap: .3 })];
const B_POP = new Quips([boar('Tell me sow I love her!'), boar('I was only casual!'), boar('Not the trotters!'), boar('That’s going in the report!'), boar('Worth it!')], 2.6), B_FEE = [giant('Fee. Fi. Fo. Steve.', { gap: .3 }), pig('He’s as big as a silo!')], B_TWO = [pig('Two more! Shoot ’em till they fit in your pocket!')];
const B_LOOM = new Quips([giant('Is that a person, or a crouton?'), giant('Hold still. I’m only casual.'), giant('I can see me house from here.')], 7), B_SHRINK = [tiny('Hang on. Why are you getting bigger?'), tiny('Aw, not again!'), tiny('This is bullying!')];
const HOGS = 6, SHOTS = 40;
// everything the two fights are fought with
function gear(G) {
  if (G.gear) return G.gear; const T = G.T, X = G.gear = { shots: Array.from({ length: SHOTS }, () => ({ t: 0, p: new T.Vector3(), v: new T.Vector3() })), n: 0, marks: Array.from({ length: 8 }, () => ({ t: 0, T: 1, x: 0, y: 0, z: 0, r: 1 })), ok: 1, kind: 0 };      // (kind: how many goes you've had at this bit. They go easier on you each time)
  X.pellet = new Lots(new T.SphereGeometry(.2, 10, 8), SHOTS, new T.MeshBasicMaterial({ color: 0xfff3a0, fog: false })); X.ring = new Lots(mark(), 8, markPaint()); X.party = new Party(G.lite ? 160 : 260); X.big = new Lots(golfball(), 6); for (const o of [X.pellet, X.ring, X.party, X.big]) G.prop(o.mesh); X.ring.mesh.renderOrder = 2;
  X.fire = (p, to, v) => { const q = X.shots[X.n = (X.n + 1) % SHOTS]; q.t = 3.4; q.p.copy(p); q.v.copy(to).sub(p).normalize().multiplyScalar(v); };
  // somewhere something's going to land: how long you've got, and how big
  X.mark = (x, z, r, T) => { const m = X.marks.find(q => q.t <= 0) || X.marks[0]; let y = G.h(x, z); const low = y; for (let a = 0; a < 8; a++) y = Math.max(y, G.h(x + Math.sin(a * .785) * r * .9, z + Math.cos(a * .785) * r * .9)); Object.assign(m, { t: T, T, x, y: Math.min(y, low + .7) + .07, z, r }); return m; };      // (over the kerb and the garden, not under them)
  X.step = dt => {
    const me = G.me; X.ok = G.F.mode === 'walk' ? X.ok + dt : 0;      // (how long you've been back on your feet: nobody picks on you before that)
    X.shots.forEach((q, i) => { if (q.t <= 0) return; q.t -= dt; q.p.addScaledVector(q.v, dt); const d = Math.hypot(q.p.x - me.x, q.p.z - me.z); if (d < .62 && q.p.y > me.y && q.p.y < me.y + 1.9) { q.t = 0; G.cop(3 * .75 ** Math.min(3, X.kind), q.v.x * .2, q.v.z * .2); G.sfx('m_punch', me, .7, 1.3, 9); } if (q.t <= 0 || q.p.y < me.y - 1) { q.t = 0; X.pellet.off(i); } else X.pellet.put(i, q.p.x, q.p.y, q.p.z); });
    X.marks.forEach((m, i) => { if (m.t <= 0) return; m.t -= dt; if (m.t <= 0) { X.ring.off(i); return; } X.ring.put(i, m.x, m.y, m.z, 0, m.r * (.35 + .65 * smooth(0, .5, 1 - m.t / m.T)) * (1 + Math.sin(G.t * 16) * .025), 0, 0, 1); }); X.party.step(dt);
  };
  // it's landed. Anybody underneath knows about it
  X.slam = (x, z, r, dmg, k = 1) => { const y = G.h(x, z), me = G.me, d = Math.hypot(me.x - x, me.z - z); G.shake(clamp(1.1 * k - d / 60, .1, 1)); G.sfx('boom', G.scene.position.clone().set(x, y, z), .55 * k, .72, 45); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; G.dust(x + Math.sin(a) * r * .8, y + .2, z + Math.cos(a) * r * .8, 2, 1.5); } if (d < r + .3 && me.y < y + 2.5) { const o = G.townPoint(0, 0), far = Math.hypot(me.x - o[0], me.z - o[1]) > 8, to = far ? [o[0] - me.x, o[1] - me.z] : [me.x - x, me.z - z], l = Math.hypot(...to), a = l > .1 ? [to[0] / l, to[1] / l] : [1, 0]; /* (back towards the middle, if you were near the edge of it) */ G.knock(a[0] * 7.5, 5.5, a[1] * 7.5, dmg); return true; } return false; };
  X.clear = () => { X.shots.forEach((q, i) => { q.t = 0; X.pellet.off(i); }); X.marks.forEach((m, i) => { m.t = 0; X.ring.off(i); }); for (let i = 0; i < 6; i++) X.big.off(i); };
  return X;
}
function* arena(G, fresh, at, yaw) {
  const S = street(G); trip(G, 1, true); TRIP.d.cross_.value = .5; G.quiet(true); G.dogs(false); G.time(16.9); G.stand(...S.p(...at), yaw(S)); yield G.town(); G.quiet(true); const X = gear(G); X.clear(); return [S, X];
}
// keep to the road
const inRoad = (u, v) => { if (Math.hypot(u, v) < 11.5) return [u, v]; return Math.abs(u) > Math.abs(v) ? [clamp(u, -60, 60), clamp(v, -4.6, 4.6)] : [clamp(u, -4.6, 4.6), clamp(v, -60, 60)]; };

function* brewGuns(G, fresh) {
  yield* G.shut(); G.dead = 'Shot by a pig'; G.meUp(); const [S, X] = yield* arena(G, fresh, [7.6, 1.2], S => S.yaw(1, 0)), T = G.T, P = S.p, mid = P(0, 0), V = new T.Vector3(), M = new T.Vector3(), A = new T.Vector3(); TRIP.moon(P(100, 0)[0] - mid[0], 42, P(100, 0)[1] - mid[1]);
  // the pigs. Each of them's got a rifle on its back, a cap, and a pair of sunnies
  const hogs = Array.from({ length: HOGS }, (_, i) => { const a = G.pig('pink', i ? 1.6 : 2.4), gun = G.gun('rifle'); gun.position.set(0, .34, .12); gun.scale.setScalar(1.05); a.M.body.add(gun); wear(a, false, !i); a.M.root.visible = false; return { a, on: false, hp: 0, t: 0, cd: 0, ang: i * 1.05, r: 14 + (i % 3) * 3, turn: i % 2 ? .12 : -.12, ph: 'run', shots: 0 }; });
  const say = pig, up = (h, u, v, hp) => { const [x, z] = P(u, v); h.a.pos.set(x, G.h(x, z), z); h.a.yaw = S.yaw(-u, -v); h.on = true; h.hp = h.max = hp; h.cd = 1.2 + rnd(h.ang + u) * 1.6; h.ph = 'run'; h.a.M.root.visible = true; h.a.sp = 0; }; let dead = 0, left = 0, lull = 0; const giants = []; X.kind = fresh ? tries++ : tries = 0;
  const pop = h => { h.on = false; dead++; const p = h.a.pos; h.a.M.root.visible = false; X.party.burst(p.x, p.y + .7 * h.a.s, p.z, 34, 8, 1.15, p.y); G.sySfx('pop', p, 1, .8, 40); G.squeal(p, Math.random() < .5 ? 'fa_squeal' : 'fa_squeal_b', 1, 1.1, 40); B_POP.say(G, G.t); };
  const hogT = hogs.map(h => ({ on: () => h.on, at: v => v.set(h.a.pos.x, h.a.pos.y + .5 * h.a.s, h.a.pos.z), r: .62 * h.a.s, shot: () => { if (--h.hp <= 0) pop(h); else if (h.hp % 3 === 0) X.party.burst(h.a.pos.x, h.a.pos.y + .7 * h.a.s, h.a.pos.z, 3, 4, .7, h.a.pos.y); }, hot: () => true }));
  const hogStep = dt => {
    const me = G.me, [mu, mv] = S.uv(me.x, me.z); lull -= dt; for (const h of hogs) {
      if (!h.on) continue; const a = h.a, [u, v] = S.uv(a.pos.x, a.pos.z), d = Math.hypot(u - mu, v - mv); h.cd -= dt; h.t += dt; let want = 0, yaw = a.yaw;
      if (h.ph === 'run') {
        h.ang += dt * h.turn; const [gu, gv] = inRoad(mu + Math.sin(h.ang) * h.r, mv + Math.cos(h.ang) * h.r); let du = gu - u, dv = gv - v, k = Math.hypot(du, dv); want = k > 1.2 ? Math.min(6.4, k * 1.4) : 0; if (k > .01) { du /= k; dv /= k; } const r = Math.hypot(u, v); if (r < 7 && r > .01) { du += u / r * (7.4 - r); dv += v / r * (7.4 - r); want = Math.max(want, 3); } for (const o of hogs) if (o !== h && o.on) { const [ou, ov] = S.uv(o.a.pos.x, o.a.pos.z), q = Math.hypot(u - ou, v - ov); if (q < 2.6 && q > .01) { du += (u - ou) / q * (2.6 - q); dv += (v - ov) / q * (2.6 - q); want = Math.max(want, 2); } }
        yaw = want ? S.yaw(du, dv) : Math.atan2(me.x - a.pos.x, me.z - a.pos.z); if (h.cd <= 0 && d < 32 && X.ok > .8 && lull <= 0) { lull = 1.4; h.ph = 'aim'; h.t = 0; h.shots = h === hogs[0] ? 5 : 3; }
      } else { yaw = Math.atan2(me.x - a.pos.x, me.z - a.pos.z); a.pose = h.t < .6 ? 'paw' : ''; if (h.t > .6 + (h.gap || 0)) { h.gap = (h.gap || 0) + .17; V.set(a.pos.x, a.pos.y + .95 * a.s, a.pos.z); M.set(me.x, me.y + 1.1, me.z); X.fire(V, M, 13.5); G.sfx('g_rifle', V, .5, 1.25, 25); if (--h.shots <= 0) { h.ph = 'run'; h.gap = 0; h.cd = 2 + Math.random() * 1.6; a.pose = ''; } } }
      a.yaw += wrap(yaw - a.yaw) * Math.min(1, dt * 7); a.sp += (want - a.sp) * Math.min(1, dt * 5); a.pos.x += Math.sin(a.yaw) * a.sp * dt; a.pos.z += Math.cos(a.yaw) * a.sp * dt; a.gy = G.h(a.pos.x, a.pos.z); a.pos.y = a.gy; G.hoof(a, dt);
      a.M.root.visible = true;
    }
  };
  // a Steve who's as tall as a silo, and isn't for long. Every hit takes a bit off him
  function* big(who, u, v, hp, first) {
    const g = { hp, max: hp, on: true, who, k: 10 }, n = G.put(who, ...P(u, v), S.yaw(-u, -v), 'loom'), s = n.sy; giants.push(g); grow(G, who, 10); let k = 10, next = 2.4, last = 0; G.sfx('thud', n.pos, 1, .4, 90); G.shake(.5);
    try {
      while (g.hp > 0) {
        const dt = yield* tick(), me = G.me, to = 1.05 + 8.95 * (g.hp / g.max) ** .6; k += (to - k) * Math.min(1, dt * 9); g.k = k; grow(G, who, k); const dx = me.x - n.pos.x, dz = me.z - n.pos.z, d = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, dz); n.yaw += wrap(yaw - n.yaw) * Math.min(1, dt * 3); next -= dt;
        const reach = 3.5 + k * .9; if (s.lift > 0 || next > 0 || d > reach + 3) { if (d > reach && !s.lift) { const [ru, rv] = S.uv(n.pos.x, n.pos.z), sp = 3 + k * .55, [gu, gv] = S.uv(me.x, me.z), [tu, tv] = inRoad(gu, gv), L = Math.hypot(tu - ru, tv - rv) || 1, q = P(ru + (tu - ru) / L * sp * dt, rv + (tv - rv) / L * sp * dt); n.pos.x = q[0]; n.pos.z = q[1]; n.sp = 1.5; const w = Math.sign(Math.sin(n.ph)); if (w !== last) { last = w; if (k > 2) { G.sfx('thud', n.pos, clamp(k / 10, .2, 1), .5, 70); G.shake(clamp(k * .05 - d * .006, 0, .4)); G.dust(n.pos.x, n.pos.y + .1, n.pos.z, 3, k * .2); } } } }
        if (next <= 0 && d < reach + 3 && !s.lift && k > 1.6 && X.ok > .9) { next = 9; G.dead = 'Stepped on by a Steve'; G.also((function* () { const r = .7 + k * .36, tx = me.x, tz = me.z, T = 1.15; X.mark(tx, tz, r, T); s.pose = 'stomp'; n.sp = 0; B_LOOM.say(G, G.t); for (let t = 0; t < T;) { const dt = yield* tick(); t += dt; s.lift = smooth(0, .75, t / T) * (t > T - .14 ? Math.max(0, (T - t) / .14) : 1); const y = Math.atan2(tx - n.pos.x, tz - n.pos.z), wx = tx - Math.sin(y) * k * .3, wz = tz - Math.cos(y) * k * .3; n.pos.x += (wx - n.pos.x) * Math.min(1, dt * 2.4); n.pos.z += (wz - n.pos.z) * Math.min(1, dt * 2.4); if (g.hp <= 0) return; } s.lift = 0; s.pose = 'loom'; X.slam(tx, tz, r, 18); next = 3.1; })()); }
      }
      // pocket size. He's off
      s.lift = 0; s.pose = ''; X.party.burst(n.pos.x, n.pos.y + 2, n.pos.z, 40, 9, 1.3, n.pos.y); G.sySfx('pop', n.pos, 1, .6, 50); grow(G, who, .3); g.on = false; dead++; G.hush(); const l = B_SHRINK[first]; G.line(l.who, l.text, l);
      for (let t = 0; t < 4.5;) { const dt = yield* tick(); t += dt; const me = G.me, y = Math.atan2(n.pos.x - me.x, n.pos.z - me.z); n.yaw += wrap(y - n.yaw) * Math.min(1, dt * 9); n.pos.x += Math.sin(n.yaw) * 4.4 * dt; n.pos.z += Math.cos(n.yaw) * 4.4 * dt; n.sp = 4; }
      s.out = false;
    } finally { g.on = false; }
  }
  const giantT = ['steve1', 'steve2', 'steve3'].map(who => { const g = () => giants.find(q => q.who === who), n = () => G.who(who); return { on: () => !!g()?.on, at: v => { const p = n().pos, k = g().k; return v.set(p.x, p.y + .92 * k, p.z); }, get r() { return .33 * (g()?.k || 1); }, get tall() { return .56 * (g()?.k || 1); }, shot: (p, d) => { const q = g(); q.hp--; if (q.hp % 4 === 0) X.party.burst(p.x, p.y, p.z, 4, 5, 1, n().pos.y); if (q.hp % 9 === 0) G.sfx('m_punch', p, .5, .6, 60); }, hot: () => true }; });
  const all = [...hogT, ...giantT], gunUp = () => G.arm({ gun: 'minigun', targets: () => all }); yield .2;
  // they've got the place surrounded, and there's something shiny in the garden
  if (!fresh) {
    hogs.forEach((h, i) => up(h, 17 + (i % 3) * 2.2, (i - 2.5) * 1.7, 1)); hogs.forEach(h => { h.on = false; h.a.yaw = S.yaw(-1, 0); }); up(hogs[0], 13.6, 0, 1); hogs[0].on = false; hogs[0].a.yaw = S.yaw(-1, 0); const idle = G.also((function* () { for (;;) { const dt = yield* tick(); for (const h of hogs) { h.a.gy = h.a.pos.y; h.a.M.root.visible = true; G.hoof(h.a, dt); } nod(G, hogs[0].a, 'boar', .12); } })());
    const pal = wear(G.pig('pink', 2), true), pp = P(6.4, -2.6); pal.pos.set(pp[0], G.h(...pp), pp[1]); pal.gy = pal.pos.y; pal.yaw = S.yaw(1, .25); const chum = G.also((function* () { for (;;) { const dt = yield* tick(); G.hoof(pal, dt); nod(G, pal, 'pig', .11); } })()); G.me0(...P(7.6, 1.2), S.yaw(1, 0)); G.open();
    yield* play(G, [shot('at', S.at(3, 6.5, 3.4), S.at(13, 0, 1), { to: [S.at(4.6, 4.8, 2.2), S.at(13.6, 0, .9)], secs: 5, fov: 50 }), 1.2, shot('at', S.at(9.3, 1.3, 1), S.at(13.4, -.35, 1.15), { fov: 46 }), B_SQ[0], B_SQ[1], shot('at', S.at(9.7, -3.4, 1.7), S.at(6.6, -2.4, 1.3), { fov: 44 }), B_SQ[2], shot('close', 'dazza'), B_SQ[3], must(G => { G.meUp(); G.stand(...P(7.6, 1.2), S.yaw(1, 0)); gunUp(); G.sySfx('dream', null, .7, 1.3); G.sfx('g_reload', null, .9, .8); }), shot('at', S.at(10.6, 2.5, 1.1), S.at(7.6, 1.2, 1.15), { fov: 42 }), 1.4, shot('at', S.at(9.7, -3.4, 1.7), S.at(6.6, -2.4, 1.3), { fov: 44 }), B_SQ[4], shot('close', 'dazza', { side: -1 }), B_SQ[5]]); idle.stop(); chum.stop(); pal.M.root.visible = false; hogs.forEach(h => { h.a.M.root.visible = false; });
  } else G.open();
  G.meUp(); G.stand(...P(7.6, 1.2), S.yaw(1, 0)); G.view(S.yaw(1, 0), .12); G.locked = true; gunUp(); G.music('giants');
  G.also((function* () { for (;;) { const dt = yield* tick(); hogStep(dt); X.step(dt); } })()); G.tags([...hogs.map(h => () => h.on ? [h.a.pos.x, h.a.pos.y + 1.15 * h.a.s, h.a.pos.z] : null), ...giantT.map(t => () => t.on() ? [t.at(A).x, A.y + 1.05 * t.r / .33, A.z] : null)]);
  G.goal('Shoot the pigs', { small: () => `${left - dead} to go` }); G.toast(G.pc ? 'Hold the left button to fire' : 'Hold FIRE, and slide your thumb to aim', 4); G.pop('Pigs!', 'up');
  const wave = L => { dead = 0; left = L.length; L.forEach(([i, u, v, hp], k) => { const h = hogs[i]; G.also((function* () { yield k * .55; up(h, u, v, hp); })()); }); };
  wave([[1, 40, 2, 5], [2, 44, -2, 5], [3, 0, 42, 5], [4, 2, -42, 5], [5, -40, 0, 5]]); yield () => dead >= left; yield .9; G.F.hp = 100;
  G.goal('Shoot the giant Steve', { small: () => 'He shrinks', bar: ['Steve', () => clamp((giants[0]?.hp ?? 1) / (giants[0]?.max ?? 1), 0, 1)] }); dead = 0; left = 1; G.also(big('steve1', 66, 0, 130, 0)); G.also((function* () { for (const l of B_FEE) { yield () => !G.talking(); G.line(l.who, l.text, l); yield () => !G.talking(); } })()); yield () => dead >= left; yield 1.6; G.F.hp = 100;
  G.line(B_TWO[0].who, B_TWO[0].text); G.pop('Two more!', 'up'); wave([[1, 34, 2, 5], [2, -36, -2, 5], [3, 2, 38, 5], [0, 44, 0, 18]]); left = 6; G.also(big('steve2', -62, 0, 90, 1)); G.also((function* () { yield 9; yield* big('steve3', 0, 64, 90, 2); })()); G.goal('Shoot the lot of them', { small: () => `${left - dead} to go` }); yield () => dead >= left; G.music(false); G.tags(); G.goal(null); yield 1.8; G.disarm(); X.clear();
  yield* G.shut(); for (const h of hogs) h.a.M.root.visible = false; for (const k of ['steve1', 'steve2', 'steve3']) { grow(G, k, 1); G.who(k).sy.out = false; }
}

/* ================================================================
   Crispin, only bigger
   ================================================================ */
const B_UP = [huge('Dazza.', { gap: .5 }), pig('That’s not thunder, is it?', { gap: .5 }), huge('You are standing on my fairway.', { gap: .4 }), pig('He’s enormous! I can see right up his trouser legs!', { gap: .3 }), huge('Do hold still. I haven’t hit a person in years.', { gap: .3 })];
const B_FORE = new Quips([huge('Fore!'), huge('Do stop wriggling!'), huge('It’s all in the hips!'), huge('Caddy! A bigger club!'), huge('I’ll have that farm, you dreadful little man!')], 5.5), B_OUCH = [huge('My good linen!'), huge('Mummy will hear about this!')], B_FALL = [huge('Oh. Bother.', { gap: .1 }), pig('Timber!')], B_PAR = huge('Par.', { gap: .9 });
const B_TALL_K = 14;

function* brewBoss(G, fresh) {
  yield* G.shut(); G.meUp(); const [S, X] = yield* arena(G, fresh, [9.4, 1], S => S.yaw(1, 0)), T = G.T, P = S.p, mid = P(0, 0), K = B_TALL_K, D = 7.6; G.dead = 'Flattened by a golf ball as big as a car'; G.time(17.2); TRIP.moon(P(-100, 40)[0] - mid[0], 60, P(-100, 40)[1] - mid[1]);
  const n = G.put('crispin', ...P(150, -4.6), S.yaw(-1, 0), ''), s = n.sy, me0 = P(9.4, 1); grow(G, 'crispin', K); if (!s.club) { const c = new FP.Kit().tube(.009, .93, 0xb9c0c4, 0, -.465, 0, 0, 0, 0, 8).tube(.014, .26, 0x1c1d21, 0, -.13, 0, 0, 0, 0, 8).box(.14, .07, .05, 0x9aa1a5, -.04, -.93, .01).mesh(); G.own('crispin').torso.add(G.prop(c)); c.hold = { at: new T.Vector3(), q: new T.Quaternion(), way: -1, L: .06, R: .19, e: [.5, -.85, -.1] }; s.club = c; } s.sw = 9; s.club.visible = true;
  // four steps from the far end of the street to where he's going to play from
  let u = 150, step = 0; const stroll = function* (to, v) { while (u > to) { const dt = yield* tick(); u = Math.max(to, u - v * dt); const q = P(u, -4.6); n.pos.x = q[0]; n.pos.z = q[1]; n.sp = 1.5; s.pose = ''; n.yaw += wrap(S.yaw(-1, 0) - n.yaw) * Math.min(1, dt * 2); const w = Math.sign(Math.sin(n.ph)); if (w !== step) { step = w; G.sfx('thud', G.me, .9, .38, 60); G.sfx('boom', n.pos, .3, .6, 60); G.shake(.42); G.dust(q[0], n.pos.y + .2, q[1], 4, 3); } } };
  if (!fresh) {
    G.me0(...me0, S.yaw(1, 0)); const pal = wear(G.pig('pink', 2), true), pp = P(8.4, 3.2); pal.pos.set(pp[0], G.h(...pp), pp[1]); pal.gy = pal.pos.y; pal.yaw = S.yaw(1, 0); G.also((function* () { while (pal.M.root.parent) { const dt = yield* tick(); G.hoof(pal, dt); nod(G, pal, 'pig', .11); } })()); u = 128; const come = G.also(stroll(60, 8.5)); yield .3; G.open();
    yield* play(G, [shot('at', S.at(5.4, 3.2, 1.2), S.at(40, -2, 11), { to: [S.at(6, 2.6, 1.3), S.at(40, -2, 13)], secs: 6, fov: 60 }), 1.6, B_UP[0], shot('at', S.at(11.6, 5.2, 1.5), S.at(8.4, 2.6, 1.2), { fov: 46 }), B_UP[1], shot('at', S.at(7, 4.4, .6), S.at(56, -3, 15), { fov: 62 }), B_UP[2], shot('at', S.at(11.6, 5.2, 1.5), S.at(8.4, 2.6, 1.2), { fov: 46 }), B_UP[3], shot('close', 'crispin', { up: -.35 }), B_UP[4]]); come.stop(); pal.M.root.visible = false;
  } else G.open();
  u = 60; const spot = P(60, -4.6); n.pos.x = spot[0]; n.pos.z = spot[1]; G.meUp(); G.stand(...me0, S.yaw(1, 0)); G.view(S.yaw(1, 0), -.02); G.locked = true;
  let hp = 600, hit = false, over = false, phase = 0, hits = 0; const max = hp, balls = [], BIG = 1.75, ground = (x, z) => G.h(x, z);
  const boss = { on: () => !over, at: v => v.set(n.pos.x, n.pos.y + .9 * K, n.pos.z), r: .34 * K, tall: .56 * K, hot: () => false, shot: p => { const crit = p.y > n.pos.y + 1.5 * K; hp -= crit ? 2 : 1; if (++hits % 5 === 0) X.party.burst(p.x, p.y, p.z, crit ? 6 : 3, 6, crit ? 1.8 : 1.2, n.pos.y); if (hits % 11 === 0) G.sfx('m_punch', p, .6, .5, 80); } };
  const ballT = Array.from({ length: 6 }, (_, i) => ({ on: () => !!balls[i]?.fly, at: v => v.copy(balls[i].p), r: BIG + .5, hot: () => true, shot: () => { const b = balls[i]; if (--b.hp <= 0) { b.fly = false; if (b.m) b.m.t = 0; X.big.off(i); X.ring.off(X.marks.indexOf(b.m)); X.party.burst(b.p.x, b.p.y, b.p.z, 34, 9, 1.4, n.pos.y); G.sySfx('pop', b.p, 1, .7, 60); } } }));
  G.arm({ gun: 'minigun', targets: () => [...ballT, boss] }); G.music('crispin'); G.pop('Giant Crispin!', 'up'); G.goal('Bring him down', { small: () => hit ? 'Headshots count double' : 'Not hit yet', bar: ['Crispin', () => clamp(hp / max, 0, 1)] }); G.tags([() => over ? null : [n.pos.x, n.pos.y + 1.98 * K, n.pos.z]]);
  // where the ball sits for him, and where he's aiming
  const tee = v => { const f = n.yaw; return v.set(n.pos.x + Math.sin(f) * D, ground(n.pos.x, n.pos.z) + BIG, n.pos.z + Math.cos(f) * D); }, TIME = 2.1;
  const drive = (i, ahead, side) => { const b = balls[i], me = G.me, f = G.F.vel, x = me.x + (f?.x || 0) * ahead + side * Math.cos(n.yaw - HP), z = me.z + (f?.z || 0) * ahead - side * Math.sin(n.yaw - HP), [bu, bv] = S.uv(x, z), [cu, cv] = [clamp(bu, -16, 24), clamp(bv, -14, 14)], [tx, tz] = P(cu, cv); b.from = b.p.clone(); b.to = new T.Vector3(tx, ground(tx, tz) + BIG, tz); b.t = 0; b.T = 1.75; b.fly = true; b.hp = 9; b.m = X.mark(tx, tz, 4.3, b.T); };
  G.also((function* () { for (;;) { const dt = yield* tick(); X.step(dt); balls.forEach((b, i) => { if (!b) return; b.spin = (b.spin || 0) + dt * (b.fly ? 9 : 0); if (b.fly) { b.t += dt; const k = Math.min(1, b.t / b.T); b.p.lerpVectors(b.from, b.to, k); b.p.y += Math.sin(k * PI) * 17; if (k >= 1) { b.fly = false; if (X.slam(b.to.x, b.to.z, 4.3, 34, 1) && !over) hit = true; X.party.burst(b.p.x, b.p.y, b.p.z, 16, 8, 1.2, b.p.y - BIG); X.big.off(i); b.gone = true; return; } } if (b.fly || b.wait) X.big.put(i, b.p.x, b.p.y, b.p.z, n.yaw + HP, BIG, b.spin); }); } })());
  G.also((function* () { for (;;) { yield* tick(); if (G.fell && !hit) hit = true; } })());
  while (hp > 0) {
    // side on to you, a ball for every third of him that's gone, and one good swing at each
    const N = hp < max * .34 ? 3 : hp < max * .67 ? 2 : 1; if (N > phase + 1) { phase = N - 1; const l = B_OUCH[phase - 1]; G.hush(); G.line(l.who, l.text, l); s.pose = ''; yield* stroll(60 - phase * 11, 7); }
    for (let i = 0; i < N && hp > 0; i++) {
      const me = G.me, dx = me.x - n.pos.x, dz = me.z - n.pos.z, y = Math.atan2(-dz, dx); let t = 0; s.pose = 'golf'; s.sw = -9; while (t < (i ? .3 : .75) && hp > 0) { const dt = yield* tick(); t += dt; n.yaw += wrap(y - n.yaw) * Math.min(1, dt * 5); s.face = n.yaw; }
      const b = balls[i] = { p: tee(new T.Vector3()), wait: true, spin: 0 }; X.party.burst(b.p.x, b.p.y, b.p.z, 6, 4, 1, b.p.y - BIG); s.sw = -.8; let done = false; while (s.sw < .9 && hp > 0) { const dt = yield* tick(); s.sw += dt / TIME * 1.35; if (s.sw >= 0 && !done) { done = true; b.wait = false; G.sySfx('drive', n.pos, 1, .55, 120); G.shake(.3); B_FORE.say(G, G.t); drive(i, .55, i === 1 ? 3.5 : i === 2 ? -3.5 : 0); } }
    }
    let t = 1.5 - phase * .35; while ((t > 0 || X.ok < .9) && hp > 0) t -= yield* tick();
  }
  // down he goes
  over = true; G.music(false); G.tags(); G.goal(null); G.star(1, !hit); G.hold(true); X.clear(); balls.length = 0; G.disarm(); G.F.hp = 100; s.sw = 9; s.pose = 'head'; s.club.visible = false; s.face = S.yaw(-1, 0); const e = new T.Vector3(), a = new T.Vector3(), q0 = S.at(6, 6.5, 1.5), q1 = S.at(u - 2, -4, 13), q2 = S.at(u + 16, -4, 3); let k = 0;
  G.cam(() => { e.set(...q0); a.set(lerp(q1[0], q2[0], k), lerp(q1[1], q2[1], k), lerp(q1[2], q2[2], k)); G.eye(e, a, 58); }, true); G.hush(); G.line(B_FALL[0].who, B_FALL[0].text, B_FALL[0]); yield 1; s.pose = ''; let l = 0, w = .12; const said = G.also((function* () { yield () => !G.talking(); G.line(B_FALL[1].who, B_FALL[1].text); })());
  while (l < 1) { const dt = yield* tick(); w += dt * (.25 + l * 2.1); l = Math.min(1, l + w * dt); s.low = l; k = smooth(0, 1, l); } G.sfx('boom', n.pos, 1, .5, 120); G.sfx('thud', G.me, 1, .3, 60); G.shake(1.2); for (let i = 0; i < 16; i++) { const p = P(u + 2 + i * 1.5, -4 + (i % 2 ? 4 : -4)); G.dust(p[0], n.pos.y + .3, p[1], 5, 4); X.party.burst(p[0], n.pos.y + 1, p[1], 12, 9, 1.6, n.pos.y); } yield 1.5; G.line(B_PAR.who, B_PAR.text, B_PAR); yield () => !G.talking(); yield .9; G.sySfx('dream', null, .9, .8); TRIP.rate = 1; yield* G.shut(); G.cam(null); s.low = 0; s.club.visible = false; s.pose = ''; s.out = false; grow(G, 'crispin', 1); G.hold(false);
}

/* ================================================================
   What was there
   ================================================================ */
const W_UP = [reid('Morning, Dazza.', { gap: .6 }), dazza('…Mate.', { gap: .5 }), nguyen('Still alive, Sarge.', { gap: .3 }), reid('Is that my hat?', { gap: .4 }), dazza('Yeah.', { gap: .4 }), reid('Keep it.', { gap: .6 })];
const W_TOWN = [shaz('Bit fresh this morning, love?', { gap: .3 }), merv('Thirty years I’ve had that pub. That’s a first.', { gap: .3 }), robbo('You’re on the community page, Dazza! Four hundred likes!', { gap: .4 }), nguyen('Do we search ’em, Sarge?', { gap: .5 }), reid('Search ’em for what, Constable?', { gap: .6 }), reid('Let me read you some things.', { gap: .3 })];
const W_READ = [reid('Nine forty p.m. Subject rides a man down Dubbo Street.', { gap: .2, from: 'reading his notes' }), madman('Left at the moon!', { gap: .6 }), reid('Ten fifteen. Subject opens fire on the bowling club’s garden gnomes. With a leaf blower.', { gap: 1.2, from: 'reading his notes' }), reid('Ten forty. Subject challenges a gnome to a duel. The gnome declines.', { gap: .3, from: 'reading his notes' }), madman('Timber!', { gap: 1 }), reid('Eleven o’clock. Subject takes all the clothes off, to hear better.', { gap: .7, from: 'reading his notes' }), reid('Eleven oh one. So does the mate.', { gap: 1.1, from: 'reading his notes' })];
const W_END = [reid('Then you asked me for my hat.', { gap: .3 }), nguyen('Very polite about it, too.', { gap: .5 }), dima('You eat whole pot. Was soup for one month.', { gap: .4 }), madman('Dazza. I had the strangest dream. You were riding me.', { gap: .6 }), dazza('…Nah.', { gap: .5 }), madman('Me back’s killing me.', { gap: .5 }), reid('Go home, the pair of you.', { gap: .4 }), madman('Righto. Where’d we park the ute?', { gap: 1.6 })];
const cap = () => { const k = new FP.Kit().tube(.158, .055, 0x1d2b4d, 0, .3, .012, 0, 0, 0, 24, .162).tube(.165, .075, 0x1d2b4d, 0, .36, .008, 0, 0, 0, 24, .2).tube(.2, .014, 0x22335c, 0, .403, .008, -.05, 0, 0, 24, .185).box(.19, .012, .1, 0x101216, 0, .283, .2, .28).ball(.026, 0xd7dce0, 0, .345, .19, 1, 1.15, .5, 10); for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; for (const r of [0, 1]) if ((i + r) % 2) k.box(.042, .02, .006, 0xf2f4f6, Math.sin(a) * .163, .29 + r * .02, .012 + Math.cos(a) * .163, 0, a); } return k.mesh(); };
const leaf = () => new FP.Kit().box(.2, .22, .3, 0xe0651f, 0, 0, 0).box(.16, .1, .2, 0x2b2b30, 0, -.13, -.02).tube(.018, .26, 0x2b2b30, 0, .15, -.02, HP).tube(.05, .55, 0x2b2b30, .02, -.02, .4, HP, 0, 0, 14, .062).tube(.062, .28, 0x2b2b30, .02, -.02, .78, HP, 0, 0, 14, .05).mesh();

function* brewWake(G, fresh) {
  yield* G.shut(); const T = G.T, S = street(G), P = S.p; trip(G, 0, true); G.stand(...P(14, 0), 0); yield G.town(); G.quiet(true); G.dogs(false); const D = G.DAZZA, LIE = [5.3, .5], ME = P(...LIE), FEET = S.yaw(1, .1);
  const CROWD = [['reid', 7.35, .2], ['nguyen', 7.6, 1.55], ['shaz', 8.6, -2.3], ['merv', 9.3, -1], ['robbo', 8.7, 3.3], ['deb', 10.3, -2.6], ['col', 10.7, .3], ['thommo', 10.1, 2.3], ['jodie', 11.2, -1.2], ['wayne', 11.6, 1.5], ['ness', 10.7, 3.6]], KEYS = CROWD.map(q => q[0]);
  const gnomes = new Lots(gnome(), 14, new T.MeshLambertMaterial({ vertexColors: true })), boss = G.prop(new T.Mesh(gnome(true), gnomes.mesh.material)), G0 = Array.from({ length: 14 }, (_, i) => { const a = -1.15 + i * .18, r = 5.05 + (i % 2) * .75, [x, z] = P(Math.cos(a) * r, Math.sin(a) * r); return { x, z, y: G.h(x, z), yaw: S.yaw(Math.cos(a), Math.sin(a)), f: 0, go: 0, d: 0, w: rnd(i) - .5 }; }); G.prop(gnomes.mesh);
  const hatM = G.prop(cap()), blow = G.prop(leaf()), hipA = new T.Vector3(), hipB = new T.Vector3(), way = new T.Vector3(); D.head.add(hatM); G.give('dazza', 'R', GRIP, blow, [0, 0, 0], [0, -.15, .02]); hatM.visible = blow.visible = boss.visible = false;
  // a bit of blur for whoever's got nothing on: one where their trousers go, and one across the front of anybody who'd want it
  const mess = [D, G.own('madman')].map(P => { const c = P.ppl ? P.ppl.u.uSkin.value.getHex() : 0xc99672, a = new Pixels(c), b = P.look?.g === 'f' ? new Pixels(c, .35, .17, 11, 5) : null; for (const m of [a, b]) if (m) { G.prop(m.mesh); m.mesh.visible = false; } return { P, a, b, on: false }; });
  TRIP.look = (raw, cam) => { for (const { P, a, b, on } of mess) {
    a.mesh.visible = on; if (b) b.mesh.visible = false; if (!on) continue; const s = P.root.scale.x; P.hipL.getWorldPosition(hipA); P.hipR.getWorldPosition(hipB); hipA.add(hipB).multiplyScalar(.5); P.body.getWorldQuaternion(q1); hipA.addScaledVector(way.set(0, -1, 0).applyQuaternion(q1), .045 * s); a.step(raw, hipA.x, hipA.y, hipA.z, cam, .34);
    if (b && P.torso.localToWorld(hipA.set(0, .205, .1)) && P.torso.getWorldQuaternion(q1) && way.set(0, 0, 1).applyQuaternion(q1).dot(hipB.copy(cam.position).sub(hipA).normalize()) > -.15) { b.mesh.visible = true; b.step(raw, hipA.x, hipA.y, hipA.z, cam, .34); }
  } };
  const q1 = new T.Quaternion(), hatD = D.hat.visible, nude = (on, both) => { dress(); mess[0].on = hatM.visible = on; mess[1].on = !!both; D.hat.visible = !on && hatD; if (on) bare(G, 'dazza'); if (both) bare(G, 'madman'); if (on && !B.hats.length) { const h = G.own('reid').hat; if (h?.visible) { h.visible = false; B.hats.push(h); } if (hatD) B.hats.push(D.hat); } };
  // flat on your back, on the kerb, till you're told to get up
  let lie = true, rider = null; G.also((function* () { const q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'); for (let t = 0; ;) { const dt = yield* tick(); t += dt; if (lie) { e.set(-1.5, FEET, 0); q.setFromEuler(e); D.root.quaternion.copy(q); D.root.position.set(ME[0] + Math.sin(FEET) * .9, G.h(...ME) + .16, ME[1] + Math.cos(FEET) * .9); } if (rider) rider(dt); gnomes.mesh.visible = G0.on; boss.visible = !!G0.boss; if (!G0.on) continue; G0.forEach((g, i) => { if (g.go) { g.f = Math.min(1, g.f + dt * 4.2); g.v = Math.max(0, (g.v ?? 5.2) - dt * 7.5); g.d += g.v * dt; } gnomes.put(i, g.x + Math.sin(g.a || 0) * g.d, g.y + g.f * .1, g.z + Math.cos(g.a || 0) * g.d, g.go ? g.a : g.yaw, 1, g.f * HP, 0); }); } })());
  const morning = () => { rider = null; lie = false; G0.on = true; G0.boss = 1; G.time(7.3); blow.visible = false; nude(true, true); for (const [k, u, v] of CROWD) G.put(k, ...P(u, v), S.yaw(LIE[0] - u, LIE[1] - v), { reid: 'clip', nguyen: 'hips', shaz: 'hips', merv: 'arms', robbo: 'phone', deb: 'arms', jodie: 'phone', wayne: 'arms' }[k] || ''); note(true); G0.forEach((g, i) => { g.f = 1; g.go = 1; g.v = 0; g.a = g.yaw + g.w; g.d = .5 + rnd(i + 5) * .5; }); const w = P(3.1, 4.9); boss.position.set(w[0], G.h(...w) + .1, w[1]); boss.rotation.set(HP, 1.2, 0); G.put('madman', ...P(4.5, -3.3), S.yaw(.3, 1)).sy.low = 1; G.put('dima', ...P(17, -4.6), S.yaw(-1, 0)); };
  const note = on => { const m = G.who('reid').sy; if (!m.list) { m.list = G.give('reid', 'L', 'clip', G.prop(new FP.Kit().box(.1, .15, .012, 0x22262b, 0, 0, 0).box(.088, .136, .006, 0xf6f1df, 0, 0, .009).mesh()), [HP - .5, PI, 0], [0, .02, .05]); } m.list.visible = on; };
  G.me0(...ME, FEET, 'star'); morning(); lie = true; G.pose('reid', 'hips'); note(false); yield .5; G.sySfx('crowd', G.scene.position.clone().set(P(10, 0)[0], 1.5, P(10, 0)[1]), .55, 1, 14); const y = G.h(...ME), low = S.at(5.7, 2.5, .3);
  const night = (h, u, v) => { G0.on = G0.boss = false; lie = false; nude(false); G.time(h); for (const k of KEYS) G.who(k).sy.out = false; G.who('dima').sy.out = false; };
  let gust = 0; const roar = G.hum('blower', 12), blowing = on => { blow.visible = on; gust = on ? 1 : 0; }; G.also((function* () { for (let v = 0, t = 0; ;) { const dt = yield* tick(); t += dt; v += (gust - v) * Math.min(1, dt * (gust ? 7 : 4)); if (v > .03) roar.at(G.me, .75 * v, .55 + .45 * v + .04 * Math.sin(t * 3.1) * v); } })());
  const cut = f => () => { G.flash(); f(); };
  yield* play(G, [place('Warren', 'The next morning'), shot('at', low, S.at(7.5, .8, 1.5), { to: [low, S.at(7.5, .9, 1.42)], secs: 8, fov: 60 }), .9, W_UP[0], shot('at', S.at(6.6, 1.5, 1.45), S.at(4.9, .4, .25), { fov: 46 }), .5, W_UP[1], shot('two', 'nguyen', 'reid'), W_UP[2], W_UP[3], shot('at', S.at(6.6, 1.5, 1.45), S.at(4.9, .4, .25), { fov: 40 }), W_UP[4], shot('close', 'reid'), W_UP[5],
    // up you get, and there's the rest of them
    must(G => { lie = false; G.me0(...ME, FEET, 'sulk'); G.pose('reid', 'clip'); note(true); }), shot('at', S.at(1.5, 6.2, 3.6), S.at(7.6, .4, 1), { to: [S.at(-.8, 7.6, 4.8), S.at(7.4, .4, .9)], secs: 7, fov: 50 }), 2.4, shot('close', 'shaz'), W_TOWN[0], shot('close', 'merv'), W_TOWN[1], shot('close', 'robbo'), W_TOWN[2], shot('over', 'dazza', 'nguyen'), W_TOWN[3], shot('close', 'reid', { side: -1 }), W_TOWN[4], W_TOWN[5],
    // half past nine: a pig and a road
    cut(() => { night(18.75); const n = G.put('madman', ...P(34, -1.5), S.yaw(-1, 0), 'crawl'); n.sy.go = 1; G.me0(...P(34, -1.5), S.yaw(-1, 0), 'ride'); let u = 34; rider = dt => { u -= dt * .85; const q = P(u, -1.5), y = G.h(...q); n.pos.x = q[0]; n.pos.z = q[1]; n.yaw = S.yaw(-1, 0); D.root.position.set(q[0] + Math.sin(n.yaw) * .13, y + .2 + Math.abs(Math.sin(n.sy.t * 5.2)) * .02, q[1] + Math.cos(n.yaw) * .13); }; }), shot('at', S.at(29.4, .5, 1.05), S.at(33.2, -1.5, .85), { to: [S.at(27.2, .4, 1), S.at(30.6, -1.5, .85)], secs: 6, fov: 44 }), W_READ[0], W_READ[1],
    // quarter past ten: pigs with guns
    cut(() => { night(19.1); G0.on = true; legs({ P: D }, 0); rider = null; G0.forEach(g => { g.f = g.go = g.d = 0; g.v = undefined; }); G.put('madman', ...P(8.6, -4.6), S.yaw(-.6, 1), 'cheer'); G.me0(...P(8.4, .6), S.yaw(-1, 0), 'blower'); blowing(true); let i = 0, t = .5; rider = dt => { if ((t -= dt) <= 0 && i < 14) { t = .34; const g = G0[(i * 5) % 14]; i++; g.go = 1; g.a = face(P(8.4, .6), [g.x, g.z]); G.sfx('thud', G.me, .4, 1.9, 12); } }; }), shot('at', S.at(10.4, 3, 1.75), S.at(6.6, .3, .6), { to: [S.at(10, 3.6, 1.5), S.at(6.4, .3, .55)], secs: 7, fov: 50 }), W_READ[2],
    // twenty to eleven: him
    cut(() => { night(19.12); G0.on = G0.boss = true; const w = P(5.6, 1.6); boss.position.set(w[0], G.h(...w), w[1]); boss.rotation.set(0, S.yaw(1, 0), 0); G.put('madman', ...P(7.6, -1.6), S.yaw(-.5, 1), 'hips'); G.me0(...P(7.5, 1.6), S.yaw(-1, 0), 'blower'); blowing(true); let t = 0, f = 0; rider = dt => { t += dt; if (t > 4.6) { if (t - dt <= 4.6) G.pose('madman', 'wild'); f = Math.min(1, f + dt * (.35 + f * 3)); boss.rotation.x = -f * HP; boss.position.y = G.h(...w) + f * .1; } }; }), shot('at', S.at(4.6, 3.6, .42), S.at(6.5, 1.3, .8), { fov: 44 }), W_READ[3], () => { blowing(false); }, W_READ[4],
    // eleven: no reason
    cut(() => { night(19.16); blowing(false); rider = null; G0.on = G0.boss = true; nude(true); G.own('reid').hat.visible = true; hatM.visible = false; G.put('madman', ...P(7.4, 2.4), S.yaw(-1, -.9), 'head'); G.me0(...P(5.4, .5), S.yaw(1, .4), 'cheer'); }), shot('at', S.at(10.2, 2.9, 1.3), S.at(5.6, .7, 1), { fov: 42 }), W_READ[5], cut(() => { nude(true, true); G.own('reid').hat.visible = true; hatM.visible = false; G.pose('madman', 'cheer'); }), W_READ[6],
    cut(() => { morning(); G.own('reid').hat.visible = false; G.me0(...ME, FEET, 'sulk'); }), must(G => { G.walk('dima', P(8.1, -3.6), 2.2); }), shot('two', 'reid', 'nguyen'), W_END[0], W_END[1], G => { G.face('dima', 'dazza'); }, shot('close', 'dima'), W_END[2],
    G => { const n = G.who('madman'); n.sy.low = 0; G.face('madman', 'dazza'); G.pose('madman', 'head'); G.mind('dazza', 'madman'); }, shot('at', S.at(7, .9, 1.55), S.at(4.6, -2.8, 1.3), { fov: 44 }), .6, W_END[3], shot('close', 'dazza'), W_END[4], shot('close', 'madman'), W_END[5], shot('close', 'reid'), W_END[6], G => { G.pose('madman', 'hips'); G.pose('dazza', 'shrug'); }, shot('at', S.at(12.6, -6.6, 4.4), S.at(6, 0, .8), { to: [S.at(15.5, -8.4, 6.2), S.at(6, 0, .8)], secs: 7, fov: 48 }), W_END[7], G => G.shut()]);
  nude(false); G.bill('14 garden gnomes', 490); G.bill('One leaf blower, borrowed', 120); G.bill('One police hat, burnt', 85); G.bill('Hosing down a roundabout', 260);
}

export const BREW = [brewOpen, brewRide, brewGuns, brewBoss, brewWake];
