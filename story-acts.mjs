// What happens in the story: who's in it, everything they say, and the missions one stage after another. Only fetched when you start
// one. A stage is a generator that's given G, which is everything THE STORY in index.html can do for it (see syHost there), and
// waits by yielding (see Run in story.mjs). fresh: you're starting here, after a fail, so it has to put everything in place itself.
//
// Forward is (sin yaw, cos yaw) and somebody's left is (cos yaw, -sin yaw), like everywhere else in the yard.
import { voice, shot, must, play, chat, Quips } from './story.mjs?v=1';
import * as PL from './story-place.mjs?v=2';
import * as FP from './fun-props.mjs?v=3';

const phone = who => (text, o) => voice(who)(text, { phone: true, ...o });
const boss = phone('boss'), dazza = voice('dazza'), madman = voice('madman'), jaxon = voice('jaxon'), brayden = voice('brayden');
const PI = Math.PI, HP = PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ahead = (p, yaw, f, l = 0) => [p[0] + Math.sin(yaw) * f + Math.cos(yaw) * l, p[1] + Math.cos(yaw) * f - Math.sin(yaw) * l], face = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const over = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/* ---------- who's only in the story ---------- */
// An earpiece and a curly wire for the Steves. A white suit's lapels, a cravat and a panama for him. (P: their joints, see buildFarmer)
const bits = (T, par, list) => { const k = new FP.Kit(); list(k); const m = k.mesh(false); par.add(m); return m; };
// (the earpiece is in their right ear and the wire goes down behind it into the collar: their ear's 8 cm out from the middle of their head and 13 cm up it. One of them does for all the Steves)
let WIRE = null;
const wire = (T, P) => {
  if (!WIRE) {
    const V = (...a) => new T.Vector3(...a), way = new T.CatmullRomCurve3([V(-.082, .124, .043), V(-.088, .098, .030), V(-.078, .066, .010), V(-.076, .036, -.010), V(-.094, .010, -.022), V(-.112, -.018, -.026)]), pts = [], n = 96;
    for (let i = 0; i <= n; i++) { const u = i / n, p = way.getPoint(u), r = .0052 * Math.sin(PI * clamp((u - .08) * 1.25, 0, 1)) ** .5, a = u * 13 * PI * 2; pts.push(p.add(V(Math.cos(a) * r, 0, Math.sin(a) * r))); }
    const bud = new T.SphereGeometry(.0095, 10, 8); bud.scale(.8, 1.1, 1); bud.translate(-.081, .13, .046); WIRE = [new T.TubeGeometry(new T.CatmullRomCurve3(pts), 150, .0019, 4), bud, new T.MeshLambertMaterial({ color: 0xe9e2d0 })];
  }
  for (const g of WIRE.slice(0, 2)) P.head.add(new T.Mesh(g, WIRE[2]));
};
// the skirt of his jacket, cut to fit him. Each row: how high up his chest's joint it is, the room left in it, and how far out he is there from the front (first) round to the back (last)
const SKIRT = [[-.165, .024, .150, .163, .194, .199, .187, .158, .134, .114, .106], [-.11, .020, .160, .168, .197, .196, .180, .154, .131, .106, .098], [-.05, .016, .164, .171, .189, .186, .155, .129, .112, .094, .087], [.01, .013, .167, .173, .182, .173, .149, .112, .084, .068, .063], [.065, .009, .165, .171, .179, .169, .138, .097, .062, .048, .044]];
const skirtOf = T => {
  const n = 40, pos = [], idx = [], e = u => u * u * (3 - 2 * u); SKIRT.forEach(([y, room, ...r]) => { for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, s = 8 - Math.abs(i / n * 16 - 8), k = Math.min(7, Math.floor(s)), d = r[k] + (r[k + 1] - r[k]) * e(s - k) + room; pos.push(Math.sin(a) * d, y, .01 + Math.cos(a) * d); } });
  for (let j = 0; j < SKIRT.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
const suit = (T, P) => {
  const W = 0xe9e4d6, D = 0xcfc8b4, TEAL = 0x2f7f77;
  // a cravat down the V of it, the lapels either side, two buttons, a hanky, and the skirt of the jacket
  bits(T, P.torso, k => { k.box(.13, .1, .016, 0xdfe9f2, 0, .37, .164, -.22).box(.09, .1, .016, 0xdfe9f2, 0, .3, .178, -.06).box(.04, .1, .012, 0xdfe9f2, 0, .22, .18).box(.058, .2, .02, TEAL, 0, .335, .178, -.13).ball(.036, TEAL, 0, .432, .146, 1.2, .85, .75, 10); for (const s of [-1, 1]) k.box(.062, .17, .016, W, s * .083, .365, .178, -.17, s * .12, s * .16).box(.05, .16, .016, W, s * .045, .225, .188, 0, s * .06, s * .27).box(.045, .05, .018, D, s * .112, .418, .16, -.3, s * .2, s * .5).box(.1, .013, .012, D, s * .1, .06, .178, 0, s * .25); k.box(.006, .2, .008, D, 0, .06, .181); for (const y of [.13, .05]) k.ball(.013, 0xa98a52, .014, y, .184, 1, 1, .5, 8); k.box(.052, .036, .012, TEAL, .118, .3, .189, -.05, .3).box(.03, .03, .01, 0xf6f2e6, .116, .322, .188, -.05, .3, .7); });
  bits(T, P.torso, k => k.add(skirtOf(T), 0xf4f1e7).box(.006, .17, .006, D, 0, -.075, .186, .02));
  P.hat.clear(); bits(T, P.hat, k => k.tube(.275, .014, 0xf3e9cd, 0, .315, .012, -.04, 0, 0, 28).tube(.182, .042, 0x23262b, 0, .342, .01, 0, 0, 0, 22, .178).tube(.176, .1, 0xf3e9cd, 0, .405, .01, 0, 0, 0, 22, .148).ball(.148, 0xf3e9cd, 0, .452, .01, 1, .22, 1, 16).box(.035, .02, .2, 0xe0d4b3, 0, .482, .01));
};
const BLACK = { top: 0x1b1d21, legs: 0x202327, shoe: 0x121315 }, steveOf = (look, size = 1) => ({ name: 'Steve', size, paint: BLACK, extra: wire, look: { m: .5, w: .5, skin: 1, hair: 'crop', hc: 1, hat: 'cap', hatc: 1, shirt: 'tee', sc: 4, legs: 'long', lc: 2, shoes: 'boots', shc: 1, gl: 'sunnies', fh: 0, ...look } });
export const PEOPLE = {
  crispin: { name: 'Crispin', paint: { top: 0xf4f1e7, legs: 0xf1ede1, shoe: 0xb07a43, sleeve: .97 }, extra: suit, look: { h: .72, w: .3, m: .05, skin: 0, hair: 'crop', hc: 4, hat: 'akubra', shirt: 'drill', sc: 5, legs: 'long', lc: 4, shoes: 'boots', shc: 2, gl: 'none', fh: 2 } },
  bigsteve: steveOf({ h: .12, w: .35, m: .3, hair: 'buzz', hc: 2, hat: 'none', fh: 1 }, .84), lilsteve: steveOf({ h: 1, w: 1, m: .9, skin: 2, hair: 'bald', hat: 'none', gl: 'none' }, 1.22),
  steve1: steveOf({ h: .55, skin: 0, hc: 3, fh: 3 }), steve2: steveOf({ h: .7, w: .4, skin: 3, hc: 2 }), steve3: steveOf({ h: .4, w: .7, m: .7, skin: 1, hair: 'mullet', hc: 1 }), steve4: steveOf({ h: .62, w: .6, skin: 4, hc: 2, hair: 'buzz', hat: 'none' }), steve5: steveOf({ h: .5, w: .3, m: .2, skin: 0, hc: 0, fh: 2 }), steve6: steveOf({ h: .8, w: .5, skin: 2, hc: 4 }), steve7: steveOf({ h: .3, w: .8, m: .4, skin: 1, hair: 'curls', hc: 2, hat: 'none', fh: 1 }),
};
export const POSES = {
  welcome: Q => { Object.assign(Q, { shLx: -.5, shRx: -.5, shLz: 1.05, shRz: -1.05, elL: -.5, elR: -.5, haL: [0, 1.1, .15], haR: [0, 1.1, .15], gL: ['flat', .5], gR: ['flat', .5], headX: -.08, torsoX: -.06 }); return [.5, -.5]; },
  // a pen, held out for you to take
  pen: Q => { Object.assign(Q, { L: 'behind', R: here }); return [0, 0]; },
  // squaring up to somebody. m.jab: since they threw one, m.rec: since they copped one
  brawl: (Q, t, k, m) => { const j = m.jab ?? 9, r = m.rec ?? 9; Object.assign(Q, { shLx: -1.15, shRx: -1, shLz: .25, shRz: -.25, elL: -1.8, elR: -1.7, torsoX: .12, torsoY: Math.sin(t * 3) * .1, hipL: -.15, hipR: .15, kneeL: .2, kneeR: .25, gL: 'fist', gR: 'fist' }); Q.bodyY += Math.sin(t * 6) * .03; if (j < .2) { Q.shRx = -.6 + j * 4.5; Q.elR = -1.9; Q.torsoY = j * 2.5; } else if (j < .48) { Q.shRx = -1.75; Q.elR = -.15; Q.torsoY = -.6; } if (r < .4) Object.assign(Q, { torsoX: -.35, headX: -.3, shLx: -.8, elL: -1.2 }); return [0, 0]; },
  // a golf swing. m.sw: how long till they hit it (less than nothing) and since they did
  golf: (Q, t, k, m) => { const s = m.sw ?? 9, e = u => u * u * (3 - 2 * u), u = s < -.8 || s > 1.5 ? 0 : s < -.2 ? -e((s + .8) / .6) : s < 0 ? -e(-s / .2) : s < .28 ? e(s / .28) : s < .8 ? 1 : e((1.5 - s) / .7), a = Math.abs(u); Object.assign(Q, { torsoX: .32 * (1 - a * .55), torsoY: u * 1.1, hipL: -.16, hipR: -.16, kneeL: .24, kneeR: .24, headX: .28 * (1 - a) }); if (m.club) { swing(m.club, u, a); Q.L = Q.R = ['stick', m.club.hold]; Q.lock = 1; } return [0, 0]; },
  // something enormous, held up over your head
  haul: (Q, t, k) => { Object.assign(Q, { L: 'haul', R: 'haul', headX: k ? .1 : .16 }); return [0, 0]; },
  // behind somebody's car, with your back into it
  shove: (Q, t, k, m) => { Object.assign(Q, m.carry); return [0, 0]; },
};
// how a couple of things get held (as in HOLDS in hands.mjs): a pen, held out to you by the end; and a golf club, shaken at everybody out the side of a buggy
function here(P, s, t) { t.at.set(.07, .27, .52); t.f.set(-.3, .05, .95); t.p.set(-.92, -.25, -.28); t.e.set(.55, -.8, -.2); t.part = 'grip'; return ['hold', .95]; }
function shake(P, s, t, m) { const w = Math.sin(m.t * 11); t.at.set(.58, .55 + w * .04, .22 + w * .05); t.f.set(.86, -.25, .45); t.p.set(.42, .9, .28 * w).cross(t.f).negate(); t.e.set(.6, -.75, -.2); t.part = 'bar'; return ['fist', 1]; }
// both hands on a golf club, u: how far round they've got it (-1 right back, 0 at the ball, 1 all the way through), a: the size of that
function swing(c, u, a) {
  const T = c.hold.at.constructor, q = u * 2.6, d = new T(Math.sin(q), -.88 * Math.cos(q), .47 * Math.cos(q)); c.hold.at.set(u * .12, -.02 + .5 * a, .33 - .1 * a); c.hold.q.setFromUnitVectors(new T(0, -1, 0), d.normalize()); c.quaternion.copy(c.hold.q); c.position.copy(c.hold.at);
}
// Big Steve's list: a clipboard in the crook of his arm, and something to write on it with
function list(G) {
  const m = G.who('bigsteve').sy; if (m.list?.parent) return; m.list = G.give('bigsteve', 'L', 'clip', G.prop(new FP.Kit().box(.22, .3, .014, 0xb98a55, 0, 0, 0).box(.19, .26, .006, 0xffffff, 0, -.01, .01).box(.09, .03, .02, 0x9aa1a5, 0, .135, .012).mesh()), [HP - .5, PI, 0], [-.02, .02, .06]);
  G.give('bigsteve', 'R', ['pen', 0], G.prop(new FP.Kit().tube(.006, .14, 0x2456c9, 0, 0, 0, 0, 0, 0, 8).mesh()), [-.7, 0, -.35], [0, .03, .05], true);
}
// the resort's own places, as [x, y, z] in the world and as the way somebody faces there
const G3 = (a, b, h) => { const [x, z] = PL.spot(a, b); return [x, PL.PLACE.y + h, z]; }, T3 = (G, u, v, h) => { const [x, z] = G.townPoint(u, v); return [x, G.h(x, z) + h, z]; };
const IN = PL.facing(PI / 2), OUT = PL.facing(-PI / 2), UP = PL.facing(0), DOWN = PL.facing(PI);      // away from the road, towards it, towards Warren, back towards the yard
const clock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* ================================================================
   1. IN ONE PIECE. The Boss is on a boat, you're in charge, and somebody's in the diesel.
   ================================================================ */
const P_YOU = [188.8, 44.6], P_TANK = [46.1, -1.6], P_CAR = [38.3, 1.2, -.93], P_SEAL = 1620;      // (where you are, the diesel tank, the thieves' car, and how far down the road the bitumen starts)
const P_CALL = [
  shot('at', [222, 7.5, 68], [186, 2, 40], { to: [[200, 2.9, 52], [188, 1.5, 44.4]], secs: 7.5, fov: 42 }), .6,
  boss('Dazza! It’s the Boss.'), boss('I’m on the boat. Two weeks, all you can eat.'),
  shot('close', 'dazza'), boss('You’re in charge. All I ask is you keep the place in one piece.'), dazza('Yeah.', { gap: .3 }),
  shot('close', 'dazza', { side: -1, turn: .8 }), boss('One piece, Dazza. Last time it was about forty.'),
];
const P_CLANG = [boss('What was that?'), dazza('Nah.', { gap: .25 }), boss('Good lad.')];
const P_SEEN = [brayden('Morning!'), jaxon('Don’t say morning to him! Get in the car!')], P_GO = madman('BMW. Now. You drive, I’ll yell.'), P_WHO = madman('Dazza! Some mongrel’s in the diesel!');

function* pieceOpen(G) {
  G.time(6.45); G.me0(...P_YOU, -1.35, 'phone'); G.home('bmw'); const car = G.car('bomb', ...P_CAR); car.model.boot.rotation.x = -1.15; car.model.cans.forEach(c => { c.visible = true; });
  const [tx, tz] = P_TANK; G.put('madman', 158, 47.6, HP); G.put('jaxon', 42.6, -.9, HP, 'arms'); G.put('brayden', ...ahead(P_CAR, P_CAR[2], -1.9, 1.2), .8, 'hips'); yield .2;
  yield* play(G, [...P_CALL,
    G => { G.sfx('thud', G.scene.position.clone().set(tx, 1, tz), .5, .62, 90); }, .5, ...P_CLANG,
    G => { G.pose('dazza', ''); }, must(G => { G.put('madman', 175.5, 44.4, HP); G.walk('madman', [P_YOU[0] - 2.1, P_YOU[1] + .25], 4.6); G.face('madman', 'dazza'); }), shot('at', [191.8, 1.75, 46.7], [184, 1.15, 44.2], { fov: 40 }), .9, P_WHO,
    shot('group', ['jaxon', 'brayden'], { from: 1.25, tall: 2.6, up: .5, down: .1 }), G => { G.face('jaxon', 1.25); G.pose('jaxon', ''); G.face('brayden', 1.25); G.pose('brayden', 'wave'); }, .3, P_SEEN[0], G => { G.pose('brayden', ''); }, P_SEEN[1],
    shot('over', 'dazza', 'madman'), P_GO]);
  // round to the car. They're off as soon as you're in
  G.meUp(); G.view(-HP, .22); G.only = 'bmw'; const b = G.VEH.bmw, left = [b.state.pos.x, b.state.pos.z + 1.7]; let there = false; G.walk('madman', [[P_YOU[0] - 8, 44.6], [172, 47.6], left], 4.4);
  G.put('jaxon', 41.4, .9, -1); G.put('brayden', 39.7, 3.4, -1); G.walk('jaxon', ahead(P_CAR, P_CAR[2], 1.2, -1.3), 3); G.walk('brayden', ahead(P_CAR, P_CAR[2], 1.2, 1.3), 3);
  G.also((function* () { yield () => !G.S0.ppl.get('jaxon').sy.path; G.seat('jaxon', 'bomb', -1); G.sfx('carClose', car.state.pos, .8, 1, 30); G.seat('brayden', 'bomb'); car.model.boot.rotation.x = -.62; })());
  G.goal('Get in the BMW', { to: [b.state.pos.x, b.state.pos.z], r: 3.2, h: 1.6 }); yield () => G.in === 'bmw'; G.hold(true); G.only = null; G.seat('madman', 'bmw'); G.sfx('carClose', b.state.pos, .8, 1, 9); G.S.v = 0; yield .4;
}

const P_ON = [madman('That’s our diesel! I can smell it!'), madman('Get right up him! Kiss his boot!'), madman('Left! Your other left!'), jaxon('He’s off his head!'), brayden('Should we stop?'), jaxon('You don’t stop a getaway car, Brayden!'), madman('The Boss is gonna ring. He always rings.'), madman('Don’t look at me, look at the road!'), madman('I’d be driving, but they took me licence. And me other licence.'), brayden('I feel sick.')];
const P_RAM = new Quips([madman('That’s it! Do it again!'), madman('There goes his bumper!'), madman('Ha! He felt that in his fillings!'), jaxon('Oi! This is me mum’s car!'), madman('One more like that!')], 2.5), P_CAN = new Quips([madman('Grab them cans! That’s money, that!'), madman('Another one! Get it!')], 9), P_LATE = new Quips([madman('They’re getting away! Give it some boot!'), madman('You’re losing ’em! Me nan drives quicker!')], 8);
const P_BALL = [madman('What in the… is that a golf ball?', { gap: .4 }), madman('Never seen that before. Eyes on the road!')], P_CONK = [madman('Hang on. That thing runs on petrol.', { gap: .2 }), madman('They’ve filled it with diesel!')];
const P_NEED = 5;

function* pieceChase(G, fresh) {
  const T = G.T, R = [...G.THF_ROUTE.map(p => [...p]), ...G.farmRoad.filter((p, i) => i % 2 === 0 && p.z > 415).map(p => [p.x, p.z])], v = G.VEH.bomb, st = () => v.state.pos;
  if (fresh) { G.time(6.6); G.car('bomb', ...P_CAR); v.model.cans.forEach(c => { c.visible = true; }); v.model.boot.rotation.x = -.62; G.seat('jaxon', 'bomb', -1); G.seat('brayden', 'bomb'); G.home('bmw', 164, 47, -HP); G.into('bmw'); G.seat('madman', 'bmw'); yield .2; G.open(); }
  G.locked = true; G.music(true); const D = G.driver('bomb', R, { cap: 12, tough: .3 }), cans = []; let left = 6, got = 0, far = 0, over_ = false; const me = () => G.S.pos, gap = () => Math.hypot(me().x - st().x, me().z - st().z);
  const beam = new T.MeshBasicMaterial({ color: 0x2486ff, transparent: true, opacity: .34, depthWrite: false, fog: false, side: T.DoubleSide });
  G.tags([() => [st().x + Math.sin(v.state.yaw) * 1.2, st().y + 1.7, st().z + Math.cos(v.state.yaw) * 1.2]]);
  G.goal('Stop the diesel thieves', { small: () => `Cans ${got}/4`, right: () => Math.round(gap()) + ' m', urgent: () => far > 0 });
  G.also(chat(G, P_ON, 1.2, 7));
  G.also((function* () { yield () => over([st().x, st().z], PL.spot(36, 41)) < 170; yield () => !G.talking(); for (const l of P_BALL) { G.line(l.who, l.text, l); yield () => !G.talking(); yield l.gap || 0; } })());
  for (;;) {
    const dt = yield* tick(), d = gap();
    D.cap = d < 16 ? 25 : d < 45 ? 21 : d < 90 ? 16.5 : 13; D.step(dt); const hit = D.hit; if (D.rams > 1) G.smoke(v, dt * D.rams / 5);
    if (hit) {
      P_RAM.say(G, G.t); G.shake(.35); if (left) {
        const c = v.model.cans[--left]; c.visible = false; const m = G.prop(G.can()), y = v.state.yaw, side = left % 2 ? 1 : -1, p = ahead([st().x, st().z], y, -1.6), a = new T.Mesh(new T.CylinderGeometry(.9, .9, 5, 20, 1, true), beam); m.scale.setScalar(1.5); m.position.set(p[0], st().y + 1, p[1]); a.position.y = 2.3; a.visible = false; m.add(a);
        cans.push({ m, a, v: new T.Vector3(v.state.vx * .55 + Math.cos(y) * side * (3 + left % 3), 4.4, v.state.vz * .55 - Math.sin(y) * side * (3 + left % 3)), down: false }); G.sfx('crack', st(), .8, 1.3, 20); P_CAN.say(G, G.t);
      }
    }
    for (const c of cans) {
      if (c.got) continue; const p = c.m.position; if (!c.down) { c.v.y -= 9.8 * dt; p.addScaledVector(c.v, dt); c.m.rotation.x += dt * 9; c.m.rotation.z += dt * 5; const h = G.h(p.x, p.z); if (p.y < h && c.v.y < 0) { p.y = h; c.v.multiplyScalar(.45); c.v.y *= -.9; G.sfx('thud', p, .5, 1.5, 14); if (Math.hypot(c.v.x, c.v.z) < 1.4 || Math.abs(c.v.y) < .7) { c.down = true; p.y = h + .02; c.m.rotation.set(0, c.m.rotation.y, 0); c.a.visible = true; } } }
      const o = G.obb(G.VEH.bmw), dx = p.x - o.cx, dz = p.z - o.cz, off = Math.hypot(Math.max(0, Math.abs(dx * o.fx + dz * o.fz) - o.hl), Math.max(0, Math.abs(dx * o.lx + dz * o.lz) - o.hw)); if (off < 1.5) { c.got = true; c.m.visible = false; got++; G.sfx('find', null, .8, 1); G.pop(got === 4 ? 'Four cans!' : got > 4 ? got + ' cans' : `${got} of 4`, 'good'); if (got >= 4) G.star(0); }
    }
    if (d > 130 && D.at > 230) P_LATE.say(G, G.t); far = d > 200 ? far + dt : 0; if (far > 6) G.fail('They got away'); if (G.wrecked('bmw')) G.fail('That’s the BMW finished');
    if (!over_ && (D.rams >= P_NEED || D.at > 0 && st().z > P_SEAL + 210 || D.left() < 30)) { over_ = true; G.music(false); if (st().z < P_SEAL) G.star(1); D.halt = true; G.tags(); G.goal(D.rams >= P_NEED ? 'They’re done!' : 'It’s conking out!', { hold: true }); if (D.rams < P_NEED) G.also((function* () { yield () => !G.talking(); for (const l of P_CONK) { G.line(l.who, l.text, l); yield () => !G.talking(); } })()); }
    if (over_) { G.smoke(v, dt, 3); far = 0; if ((D.stop = (D.stop || 0) + dt) > 2.4 && Math.abs(v.state.v) < .6 && !G.talking() || D.stop > 7) break; }
  }
  G.lost = 6 - got;
}
// one step, and how long it was
function* tick() { return yield dt => dt || false; }

const P_ASK = [madman('Petrol car. Full of diesel. You pair are a national treasure.'), jaxon('It smelled the same!'), brayden('I said it smelled different.'), madman('Who’s it for? And don’t say your nan.'), jaxon('…It’s for me nan.'), brayden('It’s for Crispin. Bloke in the white suit. He pays us in vouchers.'), madman('What sort of vouchers?'), brayden('Massage.')];
const P_WHY = [jaxon('He wants every farm on this road, and he wants them cheap.'), jaxon('So stuff goes missing. And the farmer goes broke. And Crispin turns up with a pen.'), madman('What’s he want with a farm?'), brayden('Golf.', { gap: .5 }), madman('…Golf.', { gap: .5 }), madman('I’ll give him eighteen holes.')];
const P_END = [boss('Dazza! Everything all right?'), dazza('Yeah.', { gap: .5 })], P_BANG = [boss('What was that?', { gap: .4 }), dazza('…Nah.', { gap: .6 })];

function* pieceEnd(G, fresh) {
  if (fresh) { G.time(7); G.car('bomb', ...P_CAR); G.into('bmw'); G.S.pos.set(200, 0, 460); G.VEH.bomb.state.pos.set(210, 0, 480); } G.locked = true; const v = G.VEH.bomb; let wide;
  yield* G.black(function* () {
    // wherever they pulled up, or the nearest bit of road to it
    G.hurt = 1 - G.hp('bmw'); const st = v.state.pos, L = G.farmRoad.filter(p => p.distance > 20 && p.distance < 2250 && (p.distance < 780 || p.distance > 1040)); let best = L[0]; for (const p of L) if (Math.hypot(p.x - st.x, p.z - st.z) < Math.hypot(best.x - st.x, best.z - st.z)) best = p; const at = [best.x, best.z], y = best.yaw;
    G.car('bomb', ...ahead(at, y, 0), y); v.model.boot.rotation.x = -1.1; G.goal(null); G.hold(true); G.car('bmw', ...ahead(at, y, -12.4, -.4), y + .1); G.out();
    G.put('jaxon', ...ahead(at, y, -3, .62), y + PI, 'sulk'); G.put('brayden', ...ahead(at, y, -3, -.62), y + PI); G.put('madman', ...ahead(at, y, -5.3, .75), y, 'hips'); G.me0(...ahead(at, y, -5.3, -.75), y); yield .1;
    const q = ahead(at, y, 13, 9), r = ahead(at, y, -4.5, 0); wide = shot('at', [q[0], G.h(...q) + 2.2, q[1]], [r[0], G.h(...r) + 1, r[1]], { fov: 34 });
  });
  const smoking = G.also((function* () { for (;;) { const dt = yield* tick(); G.smoke(v, dt * .5, 1.6); } })());
  yield* play(G, [wide, 1.6, shot('close', 'madman'), P_ASK[0], shot('two', 'jaxon', 'brayden'), P_ASK[1], P_ASK[2], shot('over', 'jaxon', 'madman'), P_ASK[3], shot('close', 'jaxon'), P_ASK[4], shot('close', 'brayden'), P_ASK[5], shot('close', 'madman'), P_ASK[6], shot('close', 'brayden', { side: -1 }), { ...P_ASK[7], gap: .5 },
    shot('two', 'jaxon', 'brayden', { side: -1 }), P_WHY[0], G => { G.pose('jaxon', 'shrug'); }, P_WHY[1], G => { G.pose('jaxon', ''); }, shot('close', 'madman', { side: -1 }), P_WHY[2], shot('close', 'brayden'), P_WHY[3], shot('close', 'madman'), G => { G.pose('madman', 'arms'); }, P_WHY[4], P_WHY[5],
    G => { G.twSfx('buzz', null, .8, 1, 20); }, .9, G => { G.pose('dazza', 'phone'); }, shot('close', 'dazza'), ...P_END, G => { const p = ahead([v.state.pos.x, v.state.pos.z], v.state.yaw, 3.1); G.bang(p[0], G.h(...p) + 1, p[1]); v.model.boot.rotation.x = 0; }, shot('group', ['jaxon', 'brayden'], { tall: 2.5, fov: 40 }), .9, shot('close', 'dazza', { side: -1 }), ...P_BANG]);
  const lost = G.lost ?? 6; if (lost) G.bill(lost === 1 ? 'A can of diesel' : lost + ' cans of diesel', lost * 45); if (G.hurt > .04) G.bill('Panel work on the BMW', Math.round(G.hurt * 34) * 100);
}

/* ================================================================
   2. PIECE OF CAKE. Shaz has four storeys of custard for the bloke in the white suit, and you're the only ones with a ute.
   ================================================================ */
const shaz = voice('shaz'), bigsteve = voice('bigsteve'), lilsteve = voice('lilsteve'), crispin = voice('crispin'), steve = voice('steve');
const C_TIER = [[.58, .34], [.46, .32], [.345, .3], [.24, .28]], C_SPRING = [135, 102, 80, 65], C_MOST = [.22, .2, .19, .2], C_TIME = 285, C_KERB = [82, 6.9, -1, 0], C_UTE = [80, 3.9, -1, 0];      // (each storey's size, how stiff it stands, how far it can lean, how long you've got, and where the ute's parked: at the kerb, and pulled out clear of the tree)
const C_ASK = [shaz('You took your time. Is that the ute? It’ll do.'), shaz('White Suit’s ordered a cake. Four storeys, with gold golf balls on it.'), shaz('My driver had one look at it and joined the navy.'), madman('Where is it?', { gap: .15 }), shaz('On your ute, love.', { gap: .3 }), madman('There’s a cake in me ute.', { gap: .5 })];
const C_GO = [shaz('You’re the cake men now. Nobody looks twice at a cake man.'), shaz('Get in there, have a sticky beak, and find out what he’s up to.'), dazza('Yeah.', { gap: .2 }), shaz('And love? It’s four storeys of custard. No sudden anything.'), madman('If I get icing on me upholstery, you’re licking it off.')];
const C_CHAT = [madman('Easy. Easy! It’s looking at me.'), madman('I can hear it sloshing.'), madman('What sort of a bloke orders four storeys?'), madman('Me cousin had a cake like this. Marriage lasted a week. Cake lasted two.'), madman('Smell that? That’s vanilla. That’s real vanilla.'), madman('I had to leave the dogs home. They’d have eaten the evidence.'), madman('It’s sweating. The cake’s sweating.'), madman('You ever think about settling down, Dazza?', { gap: .5 }), dazza('Nah.')];
const C_WHOA = new Quips([madman('Whoa! Whoa! Whoa!'), madman('It’s going! It’s going!'), madman('Slow down! It’s doing the hula!')], 7), C_LOST = new Quips([madman('There goes the top floor!'), madman('That was the good bit!'), madman('We’re down to a bungalow!')], .5), C_PUSH = [madman('Is that the thieves? Pushing their own car?', { gap: .3 }), madman('Don’t wave. Don’t slow down. Actually, do slow down. The cake.')], C_DIRT = madman('Here comes the dirt. Nobody breathe.');

// Four storeys of it on the ute's tray. Each one leans on the one under it like a jelly on a jelly: push it hard enough and it's off.
function makeCake(G) {
  const T = G.T, root = G.prop(new T.Group()), v = G.VEH.ute; v.model.body.add(root); root.position.set(0, 1.047, -.66); if (v.model.box) v.model.box.visible = false;      // (no room for the toolbox as well)
  const ICE = 0xf49ab5, GOLD = 0xe3b03f, CREAM = [0xfbf0da, 0xffffff, 0xfbf0da, 0xffffff], paint = new T.MeshLambertMaterial({ vertexColors: true });
  const make = ([r, h], i) => {
    const k = new FP.Kit(), ring = (n, f) => { for (let j = 0; j < n; j++) f(Math.cos(j / n * 2 * PI), Math.sin(j / n * 2 * PI), j); }; k.tube(r, h, CREAM[i], 0, h / 2, 0, 0, 0, 0, 30).tube(r * 1.02, .05, ICE, 0, h - .02, 0, 0, 0, 0, 30);
    ring(Math.round(r * 26), (c, s, j) => { const l = .05 + j * 7 % 5 * .024; k.tube(.031, l, ICE, c * r, h - .03 - l / 2, s * r, 0, 0, 0, 7).ball(.032, ICE, c * r, h - .03 - l, s * r, 1, 1, 1, 6); }); ring(Math.round(r * 34), (c, s) => k.ball(.032, 0xffffff, c * r, .018, s * r, 1, .8, 1, 6)); ring(Math.max(4, Math.round(r * 11)), (c, s) => k.ball(.045, GOLD, c * r * 1.01, h * .4, s * r * 1.01, 1, 1, 1, 8));
    if (i === 3) { k.tube(.028, .1, GOLD, 0, h + .05, 0, 0, 0, 0, 10, .05).ball(.105, 0xfdfcf6, 0, h + .19, 0, 1, 1, 1, 14).tube(.007, .46, GOLD, .14, h + .22, .03, 0, 0, -.12, 6).box(.19, .11, .006, 0x2f8f4a, .26, h + .4, .03, 0, 0, -.12); for (let j = 0; j < 14; j++) k.ball(.011, 0xc9c9c2, Math.cos(j * 2.4) * .098, h + .19 + (j / 13 - .5) * .15, Math.sin(j * 2.4) * .098, 1, 1, 1, 5); } return k.mesh(true, paint);
  };
  const plate = new FP.Kit().tube(.68, .03, 0xd8d3c4, 0, .015, 0, 0, 0, 0, 30).mesh(true, paint); root.add(plate); let y = .03; const L = C_TIER.map((q, i) => { const m = make(q, i); root.add(m); const t = { m, r: q[0], h: q[1], y, x: 0, z: 0, vx: 0, vz: 0 }; y += q[1]; return t; }), gone = [];
  const C = { root, L, n: 4, lean: 0, calm: 2, lost: 0, ax: 0, az: 0, px: null, pz: null, w: 0,
    // a shove: k how hard, side which way (1 left), from storey i up
    nudge(k, side = 1, from = 0) { L.forEach((t, i) => { if (i >= from) { t.vx += side * k * (.25 + i * .22); t.vz += k * .1 * i; } }); }, top() { const t = L[C.n - 1]; return t ? t.m.getWorldPosition(new T.Vector3()).setY(root.getWorldPosition(new T.Vector3()).y + t.y + t.h + (C.n === 4 ? .3 : 0)) : null; },
    fall(i) { for (let k = C.n - 1; k >= i; k--) { const t = L[k], st = G.in === 'ute' ? G.S : v.state; G.scene.attach(t.m); G.prop(t.m); const y = st.yaw, l = Math.hypot(t.x, t.z) || 1, a = t.x / l, b = t.z / l; gone.push({ m: t.m, r: t.r, h: t.h, vx: (st.vx || 0) * .8 + (Math.cos(y) * a + Math.sin(y) * b) * 2.6, vy: 1.7 + k * .2, vz: (st.vz || 0) * .8 + (-Math.sin(y) * a + Math.cos(y) * b) * 2.6, down: false }); C.lost++; } C.n = i; C.calm = 1.1; for (const t of L) { t.vx *= .3; t.vz *= .3; } },
    // still: it's stopped and nobody's driving (it only settles)
    step(dt, still) {
      const st = G.in === 'ute' ? G.S : v.state, vx = st.vx || 0, vz = st.vz || 0, y = st.yaw; C.calm -= dt; C.w += dt; if (C.px === null || still) { C.px = vx; C.pz = vz; } const k = 1 - Math.exp(-9 * dt); C.ax += ((vx - C.px) / dt - C.ax) * k; C.az += ((vz - C.pz) / dt - C.az) * k; C.px = vx; C.pz = vz;
      // pushed back, sideways and shaken: the faster you go on the rough, the more it's shaken
      const sp = Math.hypot(vx, vz), rough = still ? 0 : sp * (G.sealed(st.pos.x, st.pos.z) ? .012 : .17), T = C.w, big = (C.n > 1 ? 15 : 26) / Math.max(C.n > 1 ? 15 : 26, Math.hypot(C.ax, C.az)); let fx = -(C.ax * Math.cos(y) - C.az * Math.sin(y)) * big + rough * (Math.sin(T * 6.1) + Math.sin(T * 7.7 + 1) + Math.sin(T * 8.9 + 4)) * .4, fz = -(C.ax * Math.sin(y) + C.az * Math.cos(y)) * big + rough * (Math.sin(T * 6.7 + 2) + Math.sin(T * 7.3 + 5) + Math.sin(T * 9.4)) * .32; let X = 0, Z = 0; C.lean = 0;
      for (let i = 0; i < C.n; i++) {
        const t = L[i], K = C_SPRING[i], d = .4 * Math.sqrt(K), a = fx - K * t.x - d * t.vx, b = fz - K * t.z - d * t.vz; t.vx += a * dt; t.vz += b * dt; t.x += t.vx * dt; t.z += t.vz * dt; const l = Math.hypot(t.x, t.z) / C_MOST[i]; C.lean = Math.max(C.lean, l); if (l > 1) { if (!still && C.calm < 0) { C.fall(i); return true; } t.x /= l; t.z /= l; }
        fx -= a * .22; fz -= b * .22; X += t.x; Z += t.z; t.m.position.set(X, t.y, Z); t.m.rotation.set(t.z * 1.5, 0, -t.x * 1.5);
      } return false;
    },
    // what's come off: down it goes, and that's where it stays
    splat(dt) { for (const g of gone) { if (g.down) continue; g.vy -= 9.8 * dt; const p = g.m.position; p.x += g.vx * dt; p.y += g.vy * dt; p.z += g.vz * dt; g.m.rotation.x += dt * 3; const h = G.h(p.x, p.z); if (p.y < h) { g.down = true; p.y = h; g.m.rotation.set(0, g.m.rotation.y, 0); g.m.scale.set(1.75, .16, 1.55); G.sfx('thud', p, .8, .8, 14); G.sySfx('splat', p, 1, .95 + g.r * .2, 14); G.dust(p.x, h, p.z, 4, .6); } } },
  };
  return C;
}
const cakeLeft = n => n === 1 ? '1 storey' : n + ' storeys';
function* cakeOpen(G) {
  G.time(9.3); const [ux, uz, uy] = G.tspot(C_KERB), up = G.tspot([0, 0, 1, 0])[2], down = up + PI; G.me0(...G.townPoint(80.3, 11.9), up); yield G.town(); G.dogs(false); G.car('ute', ux, uz, uy); const cake = G.cake = makeCake(G);
  G.put('madman', ...G.townPoint(79.1, 11), up + .15, 'hips'); G.put('shaz', ...G.townPoint(82.4, 11.5), down); G.also((function* () { for (;;) { const dt = yield* tick(); cake.step(dt, true); } })()); yield .3;
  yield* play(G, [shot('at', T3(G, 93, -5, 3.6), T3(G, 81.4, 10, 1.2), { to: [T3(G, 87.4, 3.4, 2), T3(G, 81.6, 10.4, 1.3)], secs: 5.5, fov: 40 }), .5, C_ASK[0], shot('close', 'shaz'), C_ASK[1], C_ASK[2], shot('over', 'shaz', 'madman'), C_ASK[3], shot('close', 'shaz', { side: -1 }), G => { G.pose('shaz', 'point'); G.face('shaz', [ux, uz]); }, C_ASK[4],
    G => { G.pose('shaz', ''); G.face('shaz', down); G.face('madman', [ux, uz]); cake.nudge(1.6); }, shot('at', T3(G, 86.9, 4.7, .9), T3(G, 82.8, 6.9, 2), { to: [T3(G, 86.2, 5.7, 1.5), T3(G, 82.7, 6.9, 2.05)], secs: 3, fov: 44 }), 1.5, C_ASK[5],
    G => { G.face('madman', 'shaz'); }, shot('two', 'shaz', 'dazza'), C_GO[0], shot('close', 'shaz'), C_GO[1], shot('close', 'dazza'), C_GO[2], shot('close', 'shaz', { side: -1 }), C_GO[3], G => { cake.nudge(.8); }, shot('close', 'madman'), G => { G.pose('madman', 'arms'); }, C_GO[4]]);
}
/* What there is on the way. Holes in the road, each with a witch's hat stood in it and a pink ring sprayed round it: [how far along,
   how far left of the blue line, how big across]. A wheel in one shakes the cake; the quicker you're going, the worse. */
const C_HOLES = [[985, .1, .72], [1050, -1.1, .62], [1054, 1.3, .55], [1112, -3.9, .75], [1120, -.1, .72], [1190, .9, .6], [1195, -.9, .6], [1980, .2, .75], [2030, -3.8, .8], [2042, -.8, .6], [2090, .9, .6], [3330, 1.5, .8], [3337, -1.5, .72], [3410, .1, .8], [3480, -2.3, .7], [3487, 2.5, .7], [3565, .9, .7], [3571, -.9, .7], [3690, 0, .9], [3760, 2.1, .7], [3766, -2, .7], [3850, .3, .8], [3945, -.9, .7], [3952, 1.3, .7], [4060, .2, .8]];
const C_HOLE = [madman('Mind that hole. Council’s put a witch’s hat in it.', { gap: .1 }), madman('That’s what they call fixed.')], C_BUMP = new Quips([madman('That was a hole!'), madman('It had a hat on it! It had a HAT on it!'), madman('You missed one. Want to go back?'), madman('Me teeth! And me cake!')], 5);
const C_TRUCK = [madman('Truck. Big truck. Hold the cake.', { gap: .1 }), madman('I can’t hold the cake!')], C_PHEW = madman('…I just saw me whole life. There was a lot of fencing in it.');
const C_MAG = madman('Magpie! There’s a magpie after the cake! Give it the horn!'), C_PECK = new Quips([madman('It’s pecking the top off!'), madman('It’s got the icing! Horn!'), madman('Oi! That’s catering!')], 3.5), C_SHOO = madman('And stay out!'), C_FED = madman('It’s had enough. Lucky it doesn’t like marzipan.');
function roadHoles(G, W, cake) {
  const T = G.T, k = new FP.Kit(), rand = i => Math.abs(Math.sin(i * 127.1) * 43758.5) % 1; const L = C_HOLES.map(([d, l, r], n) => { const [x, z, dx, dz] = W.spot(d), p = [x + dz * l, z - dx * l], h = G.h(...p); const ring = new T.Shape().absellipse(0, 0, r + .56, r + 1.35, 0, 2 * PI); ring.holes.push(new T.Path().absellipse(0, 0, r + .36, r + .98, 0, 2 * PI)); k.add(new T.ShapeGeometry(ring, 14), 0xff2f86, p[0], h + .012, p[1], -PI / 2, 0, Math.atan2(-dz, dx) - PI / 2);
    for (const [m, c, up] of [[1.3, 0x8d857c, .016], [1, 0x0b0b0d, .024]]) k.add(new T.CircleGeometry(r * m, 13), c, p[0], h + up, p[1], -PI / 2, 0, rand(n) * 3, 1, .74 + rand(n + 9) * .3); for (let i = 0; i < 7; i++) { const a = rand(n * 7 + i) * 2 * PI, q = r * (1.1 + rand(i + n) * .6), s = .03 + rand(i * 3 + n) * .06; k.box(s, s, s, 0x5b5650, p[0] + Math.cos(a) * q, h + s / 2, p[1] + Math.sin(a) * q, 0, a); } return { x: p[0], z: p[1], y: h, r, w: [0, 0, 0, 0], hat: null }; });
  const hole = G.prop(k.mesh(false, new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, depthWrite: false }))); hole.renderOrder = 2;
  const c = new FP.Kit().box(.42, .035, .42, 0x1b1c1f, 0, .018, 0).tube(.155, .62, 0xff6a1f, 0, .34, 0, 0, 0, 0, 14, .035).tube(.112, .13, 0xf3f1ea, 0, .37, 0, 0, 0, 0, 14, .088).mesh(true), hats = G.prop(new T.InstancedMesh(c.geometry, c.material, L.length)), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(1.6, 1.6, 1.6); hats.frustumCulled = false; hats.castShadow = true;
  const draw = i => { const o = L[i].hat; hats.setMatrixAt(i, M.compose(P.set(o.x, o.y, o.z), Q.setFromEuler(E.set(o.rx, o.ry, o.rz)), S)); hats.instanceMatrix.needsUpdate = true; }; L.forEach((o, i) => { o.hat = { x: o.x, y: o.y - .03, z: o.z, rx: .06 * rand(i), ry: rand(i) * 3, rz: .08 * rand(i + 4), v: null }; draw(i); });
  return dt => {
    const st = G.S, p = [st.pos.x, st.pos.z], v = Math.hypot(st.vx, st.vz); let hit = 0; L.forEach((o, i) => {
      const d = Math.hypot(o.x - p[0], o.z - p[1]), q = o.hat; if (d < 7) [[.8, 0], [-.8, 0], [.8, 2.95], [-.8, 2.95]].forEach(([l, f], n) => { const [x, z] = ahead(p, st.yaw, f, l); if (!o.w[n] && Math.hypot(x - o.x, z - o.z) < o.r * .92) { o.w[n] = 1; const k = Math.min(1, v / 18); if (k > .12) { hit = Math.max(hit, k); cake.nudge(k * (.42 + o.r * .45), Math.sign(l)); G.sfx('thud', st.pos, .5 + k * .5, .8 + rand(i) * .2, 10); G.shake(.1 + .22 * k); } } }); else if (d > 12) o.w.fill(0);
      if (!q.v && d < 7) { const dx = q.x - p[0], dz = q.z - p[1], f = dx * Math.sin(st.yaw) + dz * Math.cos(st.yaw), l = dx * Math.cos(st.yaw) - dz * Math.sin(st.yaw); if (f < 4.5 && f > -1.6 && Math.abs(l) < 1.15 && v > 1) { const s = Math.sign(l) || 1; q.v = [st.vx * .8 + Math.cos(st.yaw) * s * v * .22, 2 + v * .16, st.vz * .8 - Math.sin(st.yaw) * s * v * .22]; G.sfx('crack', st.pos, .35, 1.5, 9); } }
      if (q.v) { q.v[1] -= 11 * dt; q.x += q.v[0] * dt; q.y += q.v[1] * dt; q.z += q.v[2] * dt; q.rx += dt * 7; q.rz += dt * 4; const h = G.h(q.x, q.z) + .14; if (q.y < h) { q.y = h; q.v[1] = Math.abs(q.v[1]) * .35; q.v[0] *= .6; q.v[2] *= .6; q.rx = q.rx * .5 + PI / 4; if (Math.hypot(...q.v) < 1) { q.v = null; q.rx = PI / 2; q.x += 0; o.w.fill(1); } } draw(i); }
    }); return hit;
  };
}
// The grain truck, coming the other way with its foot down. The wind off it gives the cake a shove, then a pull
function* cakeTruck(G, W, along, cake) {
  if (!G.VEH.mack.state || !G.VEH.mack.model.ready) return; yield () => along() > 1330; if (along() > 1800) return; const R = []; for (let d = along() + 720; d > 1000; d -= 24) { const [x, z, dx, dz] = W.spot(d); R.push([x - dz * 3.9, z + dx * 3.9]); } const y = face(R[0], R[1]), v = G.car('mack', ...R[0], y), D = G.driver('mack', R, { cap: 23 }); Object.assign(v.state, { v: 20, vx: Math.sin(y) * 20, vz: Math.cos(y) * 20 }); let said = 0, by = 9, t = 0;
  for (;;) {
    const dt = yield* tick(); t += dt; D.step(dt); const st = v.state, S = G.S, dx = st.pos.x - S.pos.x, dz = st.pos.z - S.pos.z, f = dx * Math.sin(S.yaw) + dz * Math.cos(S.yaw), l = dx * Math.cos(S.yaw) - dz * Math.sin(S.yaw), far = Math.hypot(dx, dz); if (!said && far < 330 && f > 0) { said = 1; G.also((function* () { for (const q of C_TRUCK) { yield () => !G.talking(); G.line(q.who, q.text, q); } })()); } if (said === 1 && far < 120) { said = 2; G.sfx('horn_truck', st.pos, 1, 1, 40); }
    if (by > 8 && f < 4 && Math.abs(l) < 9) { by = 0; cake.nudge(1.05, l < 0 ? 1 : -1); G.sfx('m_swish', null, 1, .45); G.shake(.3); } if (by < 9) { const was = by; by += dt; if (was < .4 && by >= .4) cake.nudge(.8, l < 0 ? -1 : 1); if (was < 2 && by >= 2 && !G.talking() && !G.wrecked('ute')) G.line(C_PHEW.who, C_PHEW.text); } if (t > 60 || (f < 0 && far > 260)) { G.home('mack'); return; }
  }
}
// A magpie that likes the look of it. It has a peck every few seconds till you've blown the horn at it three times, or it's full
function* cakeMagpie(G, along, cake) {
  yield () => along() > 2150; if (!cake.n) return; const b = G.bird('magpie'), T = G.T; b.M.root.scale.setScalar(2.1); const P = new T.Vector3(9, 7, -16), V = new T.Vector3(), to = new T.Vector3(), w = new T.Vector3(); let ph = 'wait', t = 0, all = 0, shoos = 0, pecks = 0, pt = null; const S = G.S, home = () => { const y = S.yaw, a = pt || P, vx = (P.x - a.x), vy = P.y - a.y, vz = P.z - a.z; pt = (pt || new T.Vector3()).copy(P); b.pos.set(S.pos.x + Math.cos(y) * P.x + Math.sin(y) * P.z, S.pos.y + P.y, S.pos.z - Math.sin(y) * P.x + Math.cos(y) * P.z); return [vx, vy, vz]; };
  G.cry(b.pos, 'fa_mag0', 1, 1, 30); G.line(C_MAG.who, C_MAG.text); G.say('Honk at it!', 'up');
  for (;;) {
    const dt = yield* tick(); t += dt; all += dt; if (ph === 'wait') { to.set(Math.sin(all * 1.4) * 2.6, 4.6 + Math.sin(all * 2.3) * .4, -5.5); if (t > 2.4) { ph = 'dive'; t = 0; G.cry(b.pos, 'fa_mag1', .8, 1.15, 20); } } else if (ph === 'dive') { const top = cake.top(); if (!top) { ph = 'off'; t = 0; continue; } w.copy(top).sub(S.pos); const y = S.yaw; to.set(w.x * Math.cos(y) - w.z * Math.sin(y), w.y, w.x * Math.sin(y) + w.z * Math.cos(y)); if (P.distanceTo(to) < .45) { pecks++; cake.nudge(1.15 / (.25 + .22 * (cake.n - 1)), Math.sin(all * 7) > 0 ? 1 : -1, cake.n - 1); G.sySfx('flap', b.pos, .8, .95 + (all % 1) * .15, 12); C_PECK.say(G, G.t); ph = 'up'; t = 0; } } else if (ph === 'up') { to.set(Math.sin(all * 1.4) * 3, 6, -6); if (t > 1) { ph = 'wait'; t = 0; } } else to.set(b.pos.x > S.pos.x ? 16 : -16, 12, -20);
    V.addScaledVector(w.copy(to).sub(P), dt * (ph === 'dive' ? 26 : 14)); V.multiplyScalar(Math.pow(ph === 'dive' ? .004 : .03, dt)); P.addScaledVector(V, dt); home(); const y = S.yaw; b.vel.set(S.vx + (Math.cos(y) * V.x + Math.sin(y) * V.z), V.y, S.vz + (-Math.sin(y) * V.x + Math.cos(y) * V.z)); G.flap(b, dt, true); b.M.root.visible = true;
    if (G.horn() && ph !== 'shoo' && ph !== 'off' && P.length() < 14) { shoos++; ph = 'shoo'; t = 0; V.y += 7; G.cry(b.pos, 'fa_mag0', 1, 1.3, 25); } if (ph === 'shoo' && t > 1.8) { ph = shoos >= 3 ? 'off' : 'wait'; t = ph === 'wait' ? 1 : 0; if (ph === 'off') G.line(C_SHOO.who, C_SHOO.text); } if (ph !== 'off' && ph !== 'dive' && (all > 24 || pecks >= 5)) { ph = 'off'; t = 0; if (!G.talking()) G.line(C_FED.who, C_FED.text); } if (ph === 'off' && t > 3.5) { b.M.root.visible = false; return; }
  }
}
function* cakeDrive(G, fresh) {
  const drop = PL.spot(...PL.AT.drop), [ux, uz, uy] = G.tspot(C_UTE), v = G.VEH.ute; let cake;
  const set = function* () { if (fresh) { G.time(9.4); G.dogs(false); G.stand(...G.townPoint(80, 12), uy); yield G.town(); } else G.free('shaz'); G.car('ute', ux, uz, uy); cake = G.cake ||= makeCake(G); G.into('ute'); G.seat('madman', 'ute'); G.S.v = G.S.vx = G.S.vz = 0; yield .3; };
  if (fresh) { yield* set(); G.open(); } else yield* G.black(set); G.locked = true; let left = C_TIME, crook = 0, seen = false; const st = () => G.S.pos;
  // the camera goes up, so you can see the road over four storeys of cake
  const c = v.spec, eye = [c.camBack, c.camUp, c.look, c.lookH]; Object.assign(c, { camBack: 8.8, camUp: 6.1, look: 8.5, lookH: .2 }); G.after = () => { [c.camBack, c.camUp, c.look, c.lookH] = eye; };
  G.goal('Take the cake to Dustwater Springs', { to: drop, r: 4.2, small: () => cakeLeft(cake.n), right: () => clock(left), urgent: () => left < 30, bar: ['Wobble', () => cake.lean] });
  G.also(chat(G, C_CHAT, 3.5, 11)); G.also((function* () { yield () => st().z < 1650 && st().z > 1300; yield () => !G.talking(); G.line(C_DIRT.who, C_DIRT.text); })());
  // the pair of them, on the side of the road with a car full of the wrong thing
  G.also((function* () { yield () => Math.hypot(st().x - 1002, st().z - 2587) < 420; const R = [[979, 2667], [1002, 2587], [1046, 2466], [1085, 2380]].map(([x, z], i, A) => { const a = A[Math.max(0, i - 1)], b = A[Math.min(3, i + 1)], q = Math.atan2(b[0] - a[0], b[1] - a[1]); return ahead([x, z], q, 0, 4.7); }), y = face(R[0], R[1]), from = ahead(R[0], y, 26); G.car('bomb', ...from, y); const c = G.VEH.bomb, D = G.driver('bomb', R, { cap: .8, pushed: true }); c.model.boot.rotation.x = -.62; const two = [['jaxon', .4], ['brayden', -.4]].map(([w, l]) => { const n = G.who(w), on = new G.T.Vector3(), back = -1.07 - .59 * n.s; G.put(w, ...ahead(from, y, back, l), y, 'shove'); return { w, l, n, on, back, lean: { torsoX: .62, headX: -.4, L: ['push', on], R: ['push', on], lock: 1, pin: true } }; });
    for (;;) { const dt = yield* tick(); D.step(dt); const p = [c.state.pos.x, c.state.pos.z], q = c.state.yaw;
      // hands on the boot the whole way: they go where it goes. (Knocked off it, they get up and catch it again)
      for (const { w, l, n, on, back, lean } of two) { const s = n.sy, [x, z] = ahead(p, q, back, l), off = Math.hypot(x - n.pos.x, z - n.pos.z); if (n.st !== 'sy') { s.carry = null; continue; } if (off > (s.carry ? .6 : .2)) { s.carry = null; G.walk(w, [x, z], 2, { thru: true }); continue; }
        const e = 1 - Math.exp(-dt * (s.carry ? 60 : 6)), [a, b] = ahead(p, q, -1.07, l); s.path = null; s.carry = lean; n.pos.x += (x - n.pos.x) * e; n.pos.z += (z - n.pos.z) * e; n.gy = G.h(x, z); n.yaw = q; n.sp = Math.max(0, c.state.v) * Math.exp(9 * dt); on.set(a, c.state.pos.y + .95, b); }
      const d = G.near(...p, 60); if (d && !seen) { seen = true; G.also((function* () { yield () => !G.talking(); for (const l of C_PUSH) { G.line(l.who, l.text, l); yield () => !G.talking(); yield l.gap || 0; } })()); } if (seen && !G.near(...p, 320)) break; } G.free('jaxon'); G.free('brayden'); })());
  const W = G.road({ x: ux, z: uz }, drop), hole = roadHoles(G, W, cake); let at = 0; const along = () => at; G.also(cakeTruck(G, W, along, cake)); G.also(cakeMagpie(G, along, cake)); G.also((function* () { yield () => at > 890; for (const l of C_HOLE) { yield () => !G.talking(); G.line(l.who, l.text, l); } })());
  for (;;) {
    const dt = yield* tick(); left -= dt; at = W.find(st().x, st().z, at || null).at; if (hole(dt) > .5) C_BUMP.say(G, G.t); const fell = cake.step(dt); cake.splat(dt); if (fell) { G.sfx('m_swish', null, .8, .7); G.shake(.2); if (cake.n) { C_LOST.say(G, G.t, true); G.pop(cakeLeft(cake.n) + ' left', 'bad'); } } else if (cake.lean > .82 && cake.calm < 0) C_WHOA.say(G, G.t);
    if (!cake.n) { crook += dt; if (crook > 1.1) G.fail('That was all of the cake'); continue; } if (left <= 0) G.fail('Too slow. They’ve sent out for sausage rolls'); if (G.wrecked('ute')) G.fail('The ute’s had it');
    if (Math.hypot(st().x - drop[0], st().z - drop[1]) < 5.4 && Math.abs(G.S.v) < 1.4) break;
  }
  G.star(0, cake.n >= 3); G.star(1, left >= 60); G.goal(null); G.hold(true);
}
const C_LIST = [bigsteve('Name?', { gap: .2 }), dazza('Yeah.', { gap: .3 }), bigsteve('Yeah… Yeah… You’re not on the list.'), madman('He’s the cake man.'), lilsteve('I love cake.', { gap: .3 }), bigsteve('I’m Big Steve. That’s Little Steve.', { gap: .6 }), madman('…Right.')];
const C_HIM = [crispin('Ah! The cake. And the help.'), crispin('Crispin. Just the one name. Surnames are for people who queue.'), crispin('Welcome to Dustwater Springs. Golf. Wellness. The biggest golf ball in the Southern Hemisphere.')];
const C_HOW = { 4: [crispin('Four storeys. Adequate.')], 3: [crispin('I ordered four storeys.'), madman('One of them got off at Nevertire.')], 1: [crispin('I ordered four storeys.'), madman('It’s a bungalow now.')] };
const C_FARM = [madman('What happened to the farm that was here?'), crispin('Bad luck, mostly. Things went missing. So sad.', { gap: .25 }), crispin('So cheap.', { gap: .3 }), crispin('There’s only one farm left on this road. Yours.'), crispin('Eleven thousand dollars. And you may keep the pen.', { gap: .3 }), dazza('Nah.', { gap: .5 }), crispin('…Nobody says no to the pen.')];
const C_BIT = [lilsteve('Can I have a corner bit?'), bigsteve('It’s round, Steve.', { gap: .5 }), lilsteve('…Can I have a round bit?')], C_BYE = crispin('Do think it over. It would be such a shame if something else went missing.');
function* cakeEnd(G, fresh) {
  if (fresh) { G.time(10); G.dogs(false); G.car('ute', ...PL.spot(...PL.AT.drop), IN); G.stand(...PL.spot(42, -6), IN); G.cake = makeCake(G); } G.locked = true; const cake = G.cake, n = Math.max(1, cake.n);
  yield* G.black(function* () { G.out(); G.car('ute', ...PL.spot(41.6, 2.6), IN); G.me0(...PL.spot(43.6, -1.5), IN); G.put('madman', ...PL.spot(43.2, -.1), IN + .1, 'hips'); G.put('bigsteve', ...PL.spot(46.1, -1.15), OUT, 'clip'); list(G); G.put('lilsteve', ...PL.spot(47, .75), OUT); G.put('crispin', ...PL.spot(50.2, -4.2), OUT); list(G);
    const pen = G.pen = new FP.Kit().tube(.009, .15, 0xe3b03f, 0, 0, 0, 0, 0, 0, 8).tube(.0095, .05, 0x1c1d21, 0, .05, 0, 0, 0, 0, 8).mesh(); G.give('crispin', 'R', here, G.prop(pen), [1.25, 0, 0], [0, .015, .05], true); pen.visible = false; yield .3; });
  G.also((function* () { for (;;) { const dt = yield* tick(); cake.step(dt, true); cake.splat(dt); } })());
  yield* play(G, [shot('at', G3(30, -8.5, 3.4), G3(47, 0, 1.6), { to: [G3(36.5, -6.6, 2.1), G3(47, -.2, 1.4)], secs: 5, fov: 42 }), 1.7, shot('over', 'dazza', 'bigsteve'), C_LIST[0], shot('close', 'dazza'), C_LIST[1], shot('close', 'bigsteve'), C_LIST[2], shot('close', 'madman'), C_LIST[3], shot('close', 'lilsteve'), C_LIST[4], shot('group', ['bigsteve', 'lilsteve'], { tall: 1.7, turn: .1, up: .1 }), C_LIST[5], shot('close', 'madman', { side: -1 }), C_LIST[6],
    must(G => { G.walk('crispin', PL.spot(46.3, -2.9), 1.5); }), shot('at', G3(49.2, -3.4, .7), G3(54, 0, 3.6), { to: [G3(44.6, -4.6, 1.5), G3(47.6, -2.9, 1.75)], secs: 2.6, fov: 48 }), .5, C_HIM[0], G => { G.face('crispin', OUT); }, shot('close', 'crispin'), C_HIM[1], G => { G.pose('crispin', 'welcome'); }, shot('at', G3(42.4, -5.6, 1.5), G3(37, 40, 9), { to: [G3(42.4, -5.6, 1.5), G3(36, 41, 11)], secs: 4, fov: 38 }), C_HIM[2], G => { G.pose('crispin', ''); },
    shot('at', G3(36.9, -.4, 1.7), G3(41.1, 2.5, 2.05), { fov: 44 }), .5, ...(C_HOW[n] || C_HOW[1]), shot('over', 'crispin', 'madman'), C_FARM[0], shot('close', 'crispin', { side: -1 }), C_FARM[1], C_FARM[2], shot('two', 'crispin', 'dazza'), C_FARM[3], must(G => { G.pen.visible = true; }), G => { G.pose('crispin', 'pen'); }, C_FARM[4], shot('close', 'dazza'), C_FARM[5], shot('close', 'crispin'), C_FARM[6], G => { G.pose('crispin', ''); },
    shot('group', ['bigsteve', 'lilsteve'], { tall: 1.7, turn: -.3, up: .1 }), ...C_BIT, shot('close', 'crispin', { side: -1, turn: .2 }), C_BYE]);
  const lost = 4 - cake.n; if (lost) G.bill(lost === 1 ? 'A storey of cake' : lost + ' storeys of cake', lost * 180);
}

/* ================================================================
   3. BIRD'S EYE. Over his fence with Angus's camera drone, to see where everybody's things have been going.
   ================================================================ */
const angus = voice('angus'), radio = phone('madman');
const E_PAD = [196.2, 341.8], E_OUT = [10.5, -229], E_TIME = 120, E_HITS = 3;      // (where Angus is, at the spray pad; where you fly it from: metres off the road, and along it from the gate; how long for the star; how many golf balls it can take)
const E_ASK = [angus('Hey! Perfect timing. I need someone to fly something, and I need someone to remind me what I was doing.', { gap: .2 }), madman('The drone, Angus.', { gap: .2 }), angus('The drone! Yes. It’s got a camera. It’s also got half my lunch in it, so fly it level.'), madman('Fly it over White Suit’s place. Get photos of anything that’s ours.'), madman('And watch out for the driving range. They’re not good, but there’s a lot of them.'), dazza('Yeah.', { gap: .15 }), angus('Loaded and ready. Go get it.')];
const E_BEE = [bigsteve('What’s that buzzing?', { gap: .2 }), lilsteve('It’s a big bee.', { gap: .3 }), bigsteve('That’s not a bee, Steve.', { gap: .2 }), lilsteve('…It’s a really big bee.')];
const E_SHOT = [
  { what: 'the blue drums', at: [92, -1.2, .7], also: [[92, -1.2, 2]], r: 30, fov: 34, cap: 'Whose drums?', go: radio('Round the back of the big tent. What’s he got stacked up there?'), got: radio('That’s our diesel. That’s our bloody drums.'), then: [crispin('That is not a bee. Steve! My seven iron!'), radio('They’ve seen you. Don’t sit still!')] },
  { what: 'the pond', at: [85, -41.5, .2], also: [[90, -45, .7]], r: 34, fov: 46, cap: 'Whose creek?', go: radio('Now the water. Follow that pipe. Where’s it come from?'), got: radio('He’s pinched the creek! Who pinches a creek?'), then: [crispin('It’s a drone, Steve, not your mother! Hit it!')] },
  { what: 'the plans in the tent', at: [78.4, 0, 1.75], also: [[78.4, 0, 2.6]], r: 19, fov: 30, cap: 'Whose FARM?', go: radio('There’s a board in the tent. Get down low and look in the front.'), got: radio('What’s that say on the ninth? …Get it out of there!'), then: [crispin('Not the plans! Close the tent! Somebody close the tent!')] },
];
const E_FORE = new Quips([steve('Fore!', { as: 'steve1' }), steve('Fore! Sorry! Fore!', { as: 'steve2' }), crispin('Keep your head down, Steve!'), steve('It’s the wind!', { as: 'steve3' }), crispin('That’s a forty-dollar ball!'), steve('I used to be good at this!', { as: 'steve1' }), lilsteve('Can we keep it?'), crispin('You’re fired! Not you, Steve. The other Steve.')], 6.5), E_OUCH = [radio('It’s all right! It only got the lunch!'), radio('That was the rest of the lunch! One more and it’s gone!')], E_HOME = radio('That’s the lot. Bring it home, and don’t bring any of them with it.');
const E_TELL = [madman('Drums. Ours. And a big fella waving at us.', { gap: .3 }), madman('Creek. Also ours.', { gap: .3 }), madman('And that’s the yard. That’s our whole yard, with golf all over it.'), madman('First hole, the sheds. Fourth hole, the silos. And the ninth…', { gap: .7 }), madman('The ninth hole’s the dunny.', { gap: .6 }), dazza('Nah.', { gap: .5 }), madman('I’ve never seen him this angry.')], E_BOOK = angus('That’s textbook. I’m writing that down. On paper this time, not my hand.', { gap: .2 });
const E_BOSS = [boss('Dazza! Quick one. How’s me dunny?', { gap: .3 }), dazza('…Yeah.', { gap: .3 }), boss('Built that meself, you know. Best seat on the farm.', { gap: .6 }), madman('You gonna tell him?', { gap: .3 }), dazza('Nah.')];

// where they all are, on the side of the road
function* eyeSpot(G) {
  const at = (a, b) => PL.spot(E_OUT[0] + a, E_OUT[1] + b); G.time(15.4); G.car('suv', ...at(-1.2, -6.5), UP); G.stand(...at(1.6, -1), UP); G.put('madman', ...at(3.1, -1.3), UP - .1, 'hips'); G.put('angus', ...at(.1, -1.6), UP + .1, 'clip').sy.tab = true; G.plane('drone', ...at(1.6, 2.4), UP); yield .2;
}
// and where they all are, over the fence. Every one of them's got a club
function eyeCrew(G) {
  const clubs = [['steve1', 41], ['steve2', 46], ['steve3', 51], ['crispin', 56]].map(([k, a]) => { const n = G.put(k, ...PL.spot(a, -61.5), UP - HP, 'golf'); if (!n.sy.club) { const c = new FP.Kit().tube(.009, .93, 0xb9c0c4, 0, -.465, 0, 0, 0, 0, 8).tube(.014, .26, 0x1c1d21, 0, -.13, 0, 0, 0, 0, 8).box(.12, .05, .03, 0x9aa1a5, -.04, -.93, .01).mesh(); G.own(k).torso.add(G.prop(c)); c.hold = { at: new G.T.Vector3(), q: new G.T.Quaternion(), way: -1, L: .06, R: .19, e: [.5, -.85, -.1] }; swing(c, 0, 0); n.sy.club = c; } n.sy.sw = 9; return { n, a, sw: 9 }; });
  G.put('lilsteve', ...PL.spot(90.6, -3.3), DOWN); G.put('bigsteve', ...PL.spot(88.4, -4.4), DOWN); return clubs;
}
/* The driving range, once they've noticed. They hit it at where you're going to be, so be somewhere else: hang about and they've got you.
   Each one's a real ball on a real arc, and anything in the way of it stops it. go: how long between them */
function* eyeRange(G, v, clubs, go, ouch) {
  const T = G.T, A = v.st, white = new T.MeshBasicMaterial({ color: 0xffffff }), pale = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, depthWrite: false }), geo = new T.SphereGeometry(.12, 12, 8), tail = new T.CylinderGeometry(.075, .01, 3.4, 7, 1, true).rotateX(HP).translate(0, 0, -1.7), balls = [], p = new T.Vector3(), q = new T.Vector3(), from = new T.Vector3(); let next = 2.2, turn = 0, shots = 0;      // (the first few go wide: that's your warning)
  const strike = g => {
    from.set(...G3(g.a, -60.6, .25)); let t = 1; for (let i = 0; i < 3; i++) { p.copy(A.pos).addScaledVector(A.vel, t); t = clamp(p.distanceTo(from) / 40, .75, 3.4); } const off = Math.max(1.9 - shots++ * .4, .3 + Math.random() * (1.25 + A.vel.length() * .06)), a = Math.random() * 2 * PI; p.x += Math.cos(a) * off; p.z += Math.sin(a) * off; p.y += (Math.random() - .5) * off;
    let b = balls.find(b => !b.on); if (!b) { if (balls.length > 11) return; b = { m: G.prop(new T.Mesh(geo, white)), v: new T.Vector3() }; b.m.add(b.tail = new T.Mesh(tail, pale)); b.tail.frustumCulled = false; balls.push(b); } b.on = true; b.t = 0; b.far = 1e9; b.m.visible = b.tail.visible = true; b.m.position.copy(from); b.v.copy(p).sub(from).divideScalar(t); b.v.y += 4.9 * t; G.sySfx('drive', from, 1, .94 + Math.random() * .12, 45); if (!E_FORE.say(G, G.t) && balls.length < 3) G.pop('Fore!', 'up');
  };
  for (;;) {
    const dt = yield* tick(); next -= dt; for (const g of clubs) { const s = g.n.sy; s.face = Math.atan2(A.pos.x - g.n.pos.x, A.pos.z - g.n.pos.z) - HP; const was = g.sw; g.sw = s.sw = was + dt; if (was < 0 && g.sw >= 0) strike(g); }
    if (next <= 0 && !A.landed) { const g = clubs[turn++ % clubs.length]; if (Math.hypot(A.pos.x - g.n.pos.x, A.pos.z - g.n.pos.z) < 125) { g.sw = -.8; next = go(); } else next = .4; }
    for (const b of balls) {
      if (!b.on) continue; b.t += dt; const m = b.m.position; q.copy(m); b.v.y -= 9.8 * dt; m.addScaledVector(b.v, dt); if (b.tail.visible) b.m.lookAt(p.copy(m).add(b.v)); if (b.t > 7) { b.on = b.m.visible = false; continue; }
      // the closest it got to the drone on the way
      const L = p.copy(m).sub(q).length() || 1e-6; p.divideScalar(L); const u = clamp((A.pos.x - q.x) * p.x + (A.pos.y - q.y) * p.y + (A.pos.z - q.z) * p.z, 0, L), near = Math.hypot(q.x + p.x * u - A.pos.x, q.y + p.y * u - A.pos.y - .06, q.z + p.z * u - A.pos.z);
      if (b.tail.visible && near < .62 && !A.crashed && !A.landed) { b.v.multiplyScalar(-.18); b.tail.visible = false; ouch(b.v, m); continue; } if (b.tail.visible && near > b.far && b.far < 3.2) { G.sfx('m_swish', m, .8, 1.5, 6); b.far = -1; } else if (b.far >= 0) b.far = near;
      const h = b.t > .12 && L > .02 ? G.cast(q, p, L + .1) : null; if (h) { m.copy(q).addScaledVector(p, Math.max(0, h.distance - .12)); b.v.multiplyScalar(-.28); b.v.y = Math.abs(b.v.y) * .5; b.tail.visible = false; if (L / dt > 9) G.sfx('thud', m, .4, 2.1, 12); } const y = G.h(m.x, m.z) + .12; if (m.y < y) { m.y = y; b.v.multiplyScalar(.45); b.v.y = Math.abs(b.v.y); if (b.v.y < .5) b.v.y = 0; b.tail.visible = false; }
    }
  }
}
function* eyeOpen(G) {
  G.time(14.8); const [x, z] = E_PAD; G.me0(x, z, 2.45); G.plane('drone', x + 1.15, z - 1.25, .4); G.put('angus', x + 2.1, z - 1.9, 2.45 - PI, '').sy.tab = true; G.put('madman', x + 2.5, z + .5, -2.1, 'hips'); yield .3; const P = (dx, h, dz) => [x + dx, G.h(x + dx, z + dz) + h, z + dz];
  yield* play(G, [shot('at', P(-8.5, 3.4, 7.5), P(1.4, 1.1, -1), { to: [P(-3.6, 1.9, 3.2), P(1.6, 1.25, -1)], secs: 5.5, fov: 42 }), .7, E_ASK[0], shot('close', 'madman'), E_ASK[1], G => { G.pose('angus', 'shrug'); }, shot('close', 'angus'), E_ASK[2], G => { G.pose('angus', ''); }, shot('at', P(.35, .75, -.1), P(1.15, .12, -1.25), { to: [P(.75, .5, -.55), P(1.15, .1, -1.25)], secs: 3, fov: 40 }), .9, shot('over', 'dazza', 'madman'), E_ASK[3], shot('close', 'madman', { side: -1 }), G => { G.pose('madman', 'point'); }, E_ASK[4], G => { G.pose('madman', ''); }, shot('close', 'dazza'), E_ASK[5], shot('two', 'angus', 'dazza'), E_ASK[6]]);
}
function* eyeFly(G, fresh) {
  const v = G.VEH.drone, A = v.st, at = q => G3(q[0], q[1], q[2]); let clubs, hits = 0, n = 0, t = 0, up = false, range = null; const pics = G.pics = [];
  yield* G.black(function* () { yield* eyeSpot(G); clubs = eyeCrew(G); G.into('drone'); A.sport = true; yield .3; }); G.locked = true; const home = [A.home.pos.x, A.home.pos.z], far = q => Math.hypot(A.pos.x - q[0], A.pos.y - q[1], A.pos.z - q[2]);
  const ouch = (d, p) => { hits++; A.vel.addScaledVector(d, -1.1); A.yawRate += hits % 2 ? 6 : -6; A.roll = hits % 2 ? .7 : -.7; G.sfx('crack', A.pos, .9, 1.5, 9); G.shake(.4); if (hits >= E_HITS) { G.ditch('drone'); return; } G.pop(hits === 1 ? 'Hit!' : 'Hit! One more and it’s gone', 'bad'); const l = E_OUCH[hits - 1]; G.line(l.who, l.text, l); };
  const aim = (S, only) => { const p = at(S.at), d = far(p), a = Math.atan2(p[0] - A.pos.x, p[2] - A.pos.z) - A.yaw, eye = new G.T.Vector3(A.pos.x, A.pos.y + .08, A.pos.z); return { d, near: d < S.r, clear: d < S.r && [S.at, ...S.also].some(q => G.los(eye, new G.T.Vector3(...at(q)))), square: Math.cos(a) > .62 }; };
  G.also((function* () { yield () => over([A.pos.x, A.pos.z], PL.spot(60, -10)) < 105; yield () => !G.talking(); if (!n) tell(E_BEE); })());
  G.also((function* () { for (;;) { const dt = yield* tick(); if (!A.landed) up = true; if (up) t += dt; for (const k of ['lilsteve', 'bigsteve']) G.face(k, [A.pos.x, A.pos.z]); if (A.crashed) { yield 1.1; G.fail(hits >= E_HITS ? 'They got it. It’s in the rough' : 'You’ve pranged the drone'); return; } } })());
  // one thing said after another; whatever's left of it goes when there's something newer to say
  let words = null; const tell = L => { words?.stop(); G.hush(); words = G.also((function* () { for (const l of L) { yield () => !G.talking(); G.line(l.who, l.text, l); yield () => !G.talking(); yield l.gap ?? .25; } })()); }; tell([E_SHOT[0].go]);
  G.goal('Take off, and fly over to Dustwater Springs', { to: () => PL.spot(...E_SHOT[0].at), r: 3, h: 9, line: false, right: () => up && t < E_TIME ? clock(E_TIME - t) : '' }); yield () => up;
  for (const S of E_SHOT) {
    let q = { d: 1e9 }, look = 0; const p = at(S.at); if (S === E_SHOT[0]) G.also((function* () { yield () => far(p) < 22; G.pose('lilsteve', 'wave'); })());
    G.tags([() => [p[0], p[1] + 1.2, p[2]]]); G.goal(() => q.near && !q.clear ? `Get a clear view of ${S.what}` : q.near && !q.square ? `Turn to face ${S.what}` : `Get a photo of ${S.what}`, { to: () => q.d > 60 ? [p[0], p[2]] : null, r: 3, h: 9, line: false, small: () => `${n}/${E_SHOT.length}`, right: () => t < E_TIME ? clock(E_TIME - t) : '', urgent: () => hits === E_HITS - 1, bar: ['Damage', () => hits / E_HITS] });
    const snap = G.btn('Take the photo', () => q.clear && q.square), look_ = G.also((function* () { for (;;) { q = aim(S); yield .1; } })()); yield snap; look_.stop(); const e = [A.pos.x, A.pos.y + .1, A.pos.z], pic = G.photo(e, p, S.fov); pics.push(pic); n++; G.flash(); G.sySfx('snap', null, 1); G.snap(pic, S.cap); G.also((function* () { yield 3.6; if (pics.at(-1) === pic) G.snap(null); })()); G.tags(); const next = E_SHOT[n]; tell([S.got, ...S.then, next ? next.go : E_HOME]); if (S === E_SHOT[0]) G.pose('lilsteve', '');
    if (!range) range = G.also(eyeRange(G, v, clubs, () => 2.9 - n * .4 + Math.random() * .5, ouch)); yield .5;
  }
  G.goal('Bring it back and land it', { to: home, r: 5, h: 6, line: false, right: () => t < E_TIME ? clock(E_TIME - t) : '', urgent: () => hits === E_HITS - 1, bar: ['Damage', () => hits / E_HITS] }); yield () => A.landed && over([A.pos.x, A.pos.z], home) < 26;
  G.star(0, !hits); G.star(1, t <= E_TIME); G.lunch = hits; G.goal(null); G.hold(true); G.pop('Down safe!', 'good'); yield .8;
}
function* eyeEnd(G, fresh) {
  if (fresh) { yield* eyeSpot(G); eyeCrew(G); G.pose('lilsteve', 'wave'); yield .2; G.pics = E_SHOT.map((S, i) => G.photo(G3(...[[82, -13, 5], [66, -30, 7], [66, 0, 2.3]][i]), G3(...S.at), S.fov)); } const at = (a, b) => PL.spot(E_OUT[0] + a, E_OUT[1] + b), W = (a, b, h) => G3(E_OUT[0] + a, E_OUT[1] + b, h), pics = G.pics;
  yield* G.black(function* () { G.out(); G.snap(null); G.time(16.4); G.plane('drone', ...at(2.6, -1.1), UP); G.me0(...at(1.5, -1.9), DOWN + .25); G.put('angus', ...at(1.3, -3.3), UP + .15, 'clip').sy.tab = true; G.put('madman', ...at(2.5, -2.9), UP + .7, 'hips'); yield .2; }); const [bx, by, bz] = G3(76.9, -.05, 1.8);
  yield* play(G, [shot('at', W(6.4, -7.6, 1.9), W(1.7, -2.4, 1.2), { to: [W(5.2, -6.2, 1.75), W(1.7, -2.4, 1.3)], secs: 4, fov: 40 }), .6, E_BOOK, shot('close', 'angus'), G => { G.snap(pics[0], E_SHOT[0].cap, true); G.sfx('m_swish', null, .5, 1.6); }, E_TELL[0], G => { G.snap(pics[1], E_SHOT[1].cap, true); G.sfx('m_swish', null, .5, 1.7); }, E_TELL[1], must(G => { G.snap(null); }), shot('at', [bx, by, bz], G3(78.6, 0, 1.75), { to: [G3(77.2, .12, 1.72), G3(78.6, .12, 1.7)], secs: 7, fov: 48 }), .4, E_TELL[2], shot('close', 'madman'), E_TELL[3], shot('at', G3(77.6, .95, 1.4), G3(78.6, 1.02, 1.36), { to: [G3(77.95, 1.12, 1.33), G3(78.6, 1.14, 1.31)], secs: 3.5, fov: 40 }), E_TELL[4], shot('close', 'dazza'), E_TELL[5], shot('two', 'angus', 'madman'), E_TELL[6],
    G => { G.twSfx('buzz', null, .8, 1, 20); }, .9, G => { G.pose('dazza', 'phone'); }, shot('close', 'dazza', { side: -1 }), E_BOSS[0], E_BOSS[1], E_BOSS[2], G => { G.pose('dazza', ''); G.face('madman', 'dazza'); }, shot('over', 'dazza', 'madman'), E_BOSS[3], shot('close', 'dazza'), E_BOSS[4]]);
  if (G.lunch) G.bill('Angus’s lunch', G.lunch * 14);
}

/* ================================================================
   4. HAPPY HOUR. Six blokes called Steve have come to turn the Royal into a juice bar.
   ================================================================ */
const merv = voice('merv'), dima = voice('dima'), reid = voice('reid'), nguyen = voice('nguyen');
const R_PIE = [82.4, 11.6], R_NEED = 3, R_FOUR = ['steve1', 'steve2', 'steve3', 'steve4'];      // (where Shaz is with the pies, on the footpath up the street)
const R_ASK = [merv('They’ve been in there since lunch. Drinking water. In the Royal.', { gap: .35 }), merv('One of them asked me for a coaster.', { gap: .3 })];
const R_BAR = [bigsteve('Attention, locals! This pub’s been acquired. From Monday, it’s a juice bar.', { gap: .35 }), dima('Juice… bar?', { gap: .35 }), madman('Say that again.', { gap: .3 }), bigsteve('Kale.', { gap: .8 }), madman('Dima. Which ones do you want?', { gap: .3 }), dima('Yes.', { gap: .2 })];
const R_YELL = new Quips([merv('Lovely left!'), dima('Is like chicken! Small chicken!'), madman('Kale? I’ll give ya kale!'), merv('Behind you, son!'), dima('You lift? You do not lift!'), merv('I’ve seen better at bingo!'), madman('That one’s got a glass jaw! And a glass everything else!'), merv('Mind the hanging baskets!'), bigsteve('That’s going in the report!')], 4.6), R_OW = [steve('I’m only casual!'), steve('Not the face! I’ve got a wedding!'), steve('Me bad knee! That was me good knee!'), steve('I’ll just be down here if anyone needs me.')], R_OI = new Quips([madman('Oi! Other blokes!'), dima('This is friend! You punch friend!')], 1.5);
const R_BIG = [bigsteve('Steve! Go and be large at them!', { gap: .4 }), lilsteve('I don’t want to hurt you. But I’ve got a payslip.', { gap: .5 })], R_THUD = [lilsteve('That was rude.', { gap: .5 }), madman('…Ow. Me hand.', { gap: .3 }), merv('He’s a sweet tooth, that one! Get him a pie!')], R_TICKLE = new Quips([lilsteve('Please don’t.'), lilsteve('That tickles.'), lilsteve('I bruise easy.'), lilsteve('I had soup for lunch. Just soup.')], 2.2), R_SHAZ = shaz('Steak and mushroom, love. On the house. Go!'), R_COME = new Quips([merv('He’s right behind you, son!'), lilsteve('Can you stop running, please?'), madman('Don’t let him hug ya!'), lilsteve('I’ve got short legs. For me size.')], 5);
const R_SIT = [lilsteve('Is that… steak and mushroom?', { gap: .6 }), lilsteve('Nobody’s ever bought me a pie before.', { gap: .4 }), bigsteve('Steve! Get up! That’s insubordination!', { gap: .3 }), lilsteve('I’m on me break.', { gap: .5 }), bigsteve('This isn’t over! I know people! They’re also called Steve!', { gap: .3 })];
const R_COP = [reid('Evening. What’s gone on here?', { gap: .4 }), merv('Bit of a breeze, Sergeant.', { gap: .7 }), reid('…A breeze.', { gap: .3 }), merv('Gusty.', { gap: .5 }), nguyen('Would any of you gentlemen like to make a statement?', { gap: .4 }), steve('I fell over.', { gap: .25, as: 'steve1' }), steve('I also fell over.', { gap: .4, as: 'steve3' }), reid('Dazza. You see anything?', { gap: .4 }), dazza('Nah.', { gap: .4 }), reid('Didn’t think so. Mind how you go. It’s breezy.')];

// two of them having a go at each other, a the one who's going to win it. ow: you've joined in, so he's yours now
function* brawl(G, a, b, secs, done) {
  const A = G.who(a), B = G.who(b); let next = .5 + Math.random() * .5, land = null, t = 0, yours = false; for (const [n, o] of [[A, b], [B, a]]) { Object.assign(n.sy, { pose: 'brawl', jab: 9, rec: 9, face: o }); } const ow = B.sy.ow; B.sy.ow = (...q) => { yours = true; ow?.(...q); };
  for (;;) {
    const dt = yield* tick(); t += dt; next -= dt; for (const n of [A, B]) { n.sy.jab += dt; n.sy.rec += dt; } if (yours) { B.sy.ow = ow; Object.assign(A.sy, { pose: 'puffed', face: b }); G.fight(b, { pow: .7 }); return; }
    if (next <= 0) { next = .7 + Math.random() * .8; const p = Math.random() < .62; (p ? A : B).sy.jab = 0; land = [.24, p ? B : A, p]; }
    if (land && (land[0] -= dt) <= 0) { land[1].sy.rec = 0; G.sfx('m_punch', land[1].pos, .55, land[2] && a === 'dima' ? .7 : .95, 9); land = null; }
    if (t > secs) { const x = B.pos.x - A.pos.x, z = B.pos.z - A.pos.z, l = Math.hypot(x, z) || 1; A.sy.jab = 0; yield .24; if (yours) continue; B.sy.ow = ow; G.sfx('m_punch', B.pos, 1, .7, 14); G.drop(b, x / l, z / l, 1.5); done?.(); A.sy.pose = 'cheer'; A.sy.face = 'me'; yield 1.8; A.sy.pose = 'arms'; return; }
  }
}
const R_AT = { dazza: [103.6, 8.9], madman: [105.1, 9.1], dima: [106.5, 9.3], merv: [104, 11.6] };
function* royalSet(G) { G.time(17.55); G.dead = 'Knocked out by a bloke called Steve'; G.stand(...G.townPoint(105, 2), G.tspot([0, 0, 0, 1])[2]); yield G.town(); G.dogs(false); G.put('merv', ...G.tspot([...R_AT.merv, 0, -1]), 'bench'); }
function* royalOpen(G) {
  yield* royalSet(G); const PUB = G.tspot([0, 0, 0, 1])[2], ON = G.tspot([0, 0, 1, 0])[2], BACK = ON + PI, P = (u, v) => G.townPoint(u, v); G.me0(...P(...R_AT.dazza), PUB); G.put('madman', ...P(...R_AT.madman), PUB - .15, 'hips'); G.put('dima', ...P(...R_AT.dima), PUB - .3, 'arms');
  // they come out through the bar's door one after the other, and line up along the front of it
  const L = [['bigsteve', 109.2, 11.1, 0], ['lilsteve', 110.6, 12.2, .5], ['steve1', 110.2, 10.4, 1.1], ['steve2', 111.7, 11.2, 1.6], ['steve3', 112.4, 12.3, 2.1], ['steve4', 113.1, 10.6, 2.6]]; for (const [k] of L) { G.put(k, ...P(113.9, 16), BACK); G.who(k).root.visible = false; }
  const hide = G.also((function* () { for (;;) { for (const [k] of L) if (!G.who(k).sy.out1) G.who(k).root.visible = false; yield; } })()); list(G); yield .3;
  yield* play(G, [shot('at', T3(G, 99.5, -3.5, 2.4), T3(G, 105, 11, 1.5), { to: [T3(G, 101.5, 3.4, 1.7), T3(G, 104.6, 11, 1.35)], secs: 5.5, fov: 44 }), .8, R_ASK[0], shot('close', 'merv'), R_ASK[1],
    G => { for (const w of ['madman', 'dima']) G.face(w, P(110, 11.4)); }, must(G => { for (const [k, u, v, wait] of L) G.also((function* () { yield wait; const n = G.who(k); n.sy.out1 = true; G.walk(k, [P(112.4, 15.7), P(112.4, 13.3), P(u, v)], 1.9, { thru: true }); yield () => !n.sy.path; G.face(k, P(104, 9)); })()); }), shot('at', T3(G, 117.7, 8.8, 1.5), T3(G, 110.9, 12.3, 1.4), { to: [T3(G, 116.7, 9.9, 1.45), T3(G, 109.9, 12.4, 1.3)], secs: 6, fov: 44 }), 3.4,
    G => { list(G); G.pose('bigsteve', 'clip'); }, R_BAR[0], shot('close', 'dima'), R_BAR[1], shot('close', 'madman'), R_BAR[2], shot('close', 'bigsteve'), R_BAR[3], shot('two', 'madman', 'dima'), G => { G.face('madman', 'dima'); }, R_BAR[4], shot('close', 'dima', { side: -1 }), R_BAR[5]]); hide.stop();
}
function* royalFight(G, fresh) {
  if (fresh) yield* royalSet(G); const P = (u, v) => G.townPoint(u, v), PUB = G.tspot([0, 0, 0, 1])[2]; G.fists = true; let fell = false, mine = 0, down = 0; const S = {};
  yield* G.black(function* () { G.meUp(); G.stand(...P(105, 1), PUB); G.view(PUB, .22); G.put('madman', ...P(98.8, .6), PUB); G.put('dima', ...P(111.8, .2), PUB); for (const [k, u, v] of [['steve1', 103.4, 6.6], ['steve2', 106.6, 6.9], ['steve3', 98.9, 1.85], ['steve4', 111.9, 1.45]]) { G.put(k, ...P(u, v), PUB + PI); S[k] = { mine: false, down: false }; G.who(k).sy.ow = () => { S[k].mine = true; }; } G.put('bigsteve', ...P(109, 11.2), PUB + PI, 'clip'); list(G); G.put('lilsteve', ...P(110.3, 11.8), PUB + PI, 'arms'); yield .1; });
  G.locked = true; for (const w of ['madman', 'dima']) G.who(w).sy.ow = () => R_OI.say(G, G.t); G.who('lilsteve').sy.solid = G.who('bigsteve').sy.solid = G.who('merv').sy.solid = true; G.goal('Sort out the Steves', { small: () => `${down}/4`, right: () => fell ? '' : 'Still standing' }); G.pop('Fists up!', 'up');
  for (const k of ['steve1', 'steve2']) G.fight(k, { pow: .7 }); G.also(brawl(G, 'madman', 'steve3', 27)); G.also(brawl(G, 'dima', 'steve4', 35)); G.tags(R_FOUR.map(k => () => { const n = G.who(k); return S[k].down ? null : [n.pos.x, n.pos.y + 1.95, n.pos.z]; }));
  for (;;) {
    const dt = yield* tick(); if (G.fell && !fell) { fell = true; G.pop('Down you go', 'bad'); } for (const k of R_FOUR) if (!S[k].down && G.down(k)) { S[k].down = true; down++; if (S[k].mine) { mine++; G.pop(['One!', 'Two!', 'Three!', 'All four!'][mine - 1], 'good'); } const l = R_OW[down - 1]; G.hush(); G.line(l.who, l.text, { as: k }); }
    if (down >= 4) break; R_YELL.say(G, G.t);
  }
  G.star(0, !fell); G.star(1, mine >= R_NEED); G.tags(); G.goal(null); yield 1.6;
}
function* royalPie(G, fresh) {
  const P = (u, v) => G.townPoint(u, v), PUB = G.tspot([0, 0, 0, 1])[2], ON = G.tspot([0, 0, 1, 0])[2]; let fell = false; if (fresh) { yield* royalSet(G); G.stand(...P(104.6, -.6), PUB); } G.fists = true; G.dead = 'Flattened by a man with a sweet tooth';
  yield* G.black(function* () {
    G.me0(...P(104.2, 1.2), PUB); G.put('madman', ...P(107.4, 2.9), PUB, ''); G.put('dima', ...P(101.8, .4), PUB, 'arms'); G.put('bigsteve', ...P(109, 11.2), PUB + PI, 'clip'); list(G); G.put('lilsteve', ...P(106.5, 11), PUB + PI); G.put('shaz', ...P(...R_PIE), PUB + PI, 'offer');
    [[99, 3.2, 1], [98.6, -1.6, 2.4], [109.2, 3.8, -.6], [112.6, -.6, 2]].forEach(([u, v, q], i) => { G.put('steve' + (i + 1), ...P(u, v), PUB + q).sy.low = 1; }); yield .2;
  });
  const big = G.who('lilsteve'); yield* play(G, [shot('close', 'bigsteve'), R_BIG[0], shot('at', T3(G, 103.2, 2.4, .7), T3(G, 106.9, 8, 1.75), { fov: 50 }), must(G => { G.walk('lilsteve', P(107.4, 4.35), 1.5); }), 2.6, shot('close', 'lilsteve'), R_BIG[1], shot('at', T3(G, 103.7, 3.5, 1.5), T3(G, 107.4, 3.7, 1.5), { fov: 40 }), G => { const m = G.who('madman').sy; m.pose = 'brawl'; m.jab = 0; m.rec = 9; }, .1, G => (function* () { const m = G.who('madman').sy; for (let t = 0; t < .5; ) { const dt = yield* tick(); t += dt; m.jab += dt; if (t - dt < .22 && t >= .22) { G.sfx('m_punch', big.pos, 1, .62, 14); G.shake(.12); } } m.pose = ''; })(), .5, R_THUD[0], shot('close', 'madman'), G => { G.pose('madman', 'clip'); }, R_THUD[1], shot('close', 'merv'), R_THUD[2]]);
  // up the street for a pie, with him coming after you
  G.meUp(); G.view(PUB + HP, .22); G.pose('madman', 'puffed'); G.locked = true; for (const w of ['madman', 'dima']) G.who(w).sy.ow = () => R_OI.say(G, G.t); const pie = G.prop(new FP.Kit().tube(.062, .035, 0xc9c2b4, 0, 0, 0, 0, 0, 0, 14, .072).tube(.074, .028, 0xc98a45, 0, .028, 0, 0, 0, 0, 14, .06).ball(.05, 0xb87434, 0, .036, 0, 1, .35, 1, 10).mesh()), hand = w => G.give(w, 'R', 'offer', pie, [0, 0, 0], [0, -.005, .02]); hand('shaz');
  G.also((function* () { yield 1.1; G.fight('lilsteve', { hp: 9999, pace: 3, pow: 1.1, solid: true, big: true, ow: () => { if (R_TICKLE.say(G, G.t)) G.sfx('thud', big.pos, .5, .7, 8); } }); for (;;) { yield 1; R_COME.say(G, G.t); } })());
  G.also((function* () { for (;;) { yield* tick(); if (G.fell && !fell) { fell = true; G.star(0, false); } } })());
  G.goal('Get a pie from Shaz', { to: P(R_PIE[0], R_PIE[1] - 1.2), r: 1.6, h: 1.6 }); const near = (w, r) => { const n = G.who(w); return G.near(n.pos.x, n.pos.z, r); }; yield G.btn('Take the pie', () => near('shaz', 2.6)); hand('dazza'); G.hush(); G.line(R_SHAZ.who, R_SHAZ.text); G.pose('shaz', 'point'); G.sfx('find', null, .7, 1);
  G.tags([() => [big.pos.x, big.pos.y + 2.35, big.pos.z]]); G.goal('Give Little Steve the pie', { right: () => Math.round(Math.hypot(G.me.x - big.pos.x, G.me.z - big.pos.z)) + ' m' }); yield G.btn('Give him the pie', () => near('lilsteve', 3.1) && !G.fell); G.calm('lilsteve'); G.face('lilsteve', 'me'); hand('lilsteve'); G.pie = pie; G.tags(); G.goal(null); G.hold(true); G.sfx('find', null, .8, .8); yield .9;
}
function* royalEnd(G, fresh) {
  if (fresh) yield* royalSet(G); const P = (u, v) => G.townPoint(u, v), PUB = G.tspot([0, 0, 0, 1])[2], ON = G.tspot([0, 0, 1, 0])[2], ROAD = PUB + PI; G.fists = true;
  yield* G.black(function* () {
    G.time(18.05); G.me0(...P(102.9, 8.7), PUB - .5); G.put('madman', ...P(101.2, 10.1), ON, 'arms'); G.put('dima', ...P(101.7, 12.1), ON + .2, 'arms'); G.put('merv', ...G.tspot([103.55, 11.6, 0, -1]), 'bench'); G.put('lilsteve', ...G.tspot([104.75, 11.6, 0, -1]), 'bench'); G.free('shaz'); G.put('bigsteve', ...P(106.9, 9.9), ON + PI, 'clip'); list(G);
    [[106.6, 6.2, .3], [107.6, 3.4, 1.9], [103.6, 4.8, 2.9], [100.6, 3.1, -.8]].forEach(([u, v, q], i) => { G.put('steve' + (i + 1), ...P(u, v), PUB + q).sy.low = 1; }); G.put('reid', ...P(99.2, -1.2), ON); G.put('nguyen', ...P(98.2, -2.6), ON);
    const pie = G.pie ||= G.prop(new FP.Kit().tube(.062, .035, 0xc9c2b4, 0, 0, 0, 0, 0, 0, 14, .072).tube(.074, .028, 0xc98a45, 0, .028, 0, 0, 0, 0, 14, .06).mesh()); G.give('lilsteve', 'R', 'offer', pie, [0, 0, 0], [0, -.005, .02]); yield .3;
  });
  yield* play(G, [shot('group', ['merv', 'lilsteve'], { tall: 1.5, turn: .3, up: .1, fov: 34 }), .4, R_SIT[0], shot('close', 'lilsteve'), R_SIT[1], shot('over', 'lilsteve', 'bigsteve'), G => { G.pose('bigsteve', 'wild'); }, R_SIT[2], shot('close', 'lilsteve', { side: -1 }), R_SIT[3], shot('at', T3(G, 104.5, 7.4, 1.5), T3(G, 108, 9.8, 1.2), { fov: 46 }), R_SIT[4], must(G => { G.pose('bigsteve', ''); G.walk('bigsteve', [P(108.5, 10.6), P(119, 11.2)], 4.6); }), .9,
    must(G => { G.walk('reid', P(103.6, 5.9), 1.5); G.walk('nguyen', P(102, 5.2), 1.45); }), shot('at', T3(G, 107.8, 1.2, 1.1), T3(G, 101.5, 1, 1.2), { to: [T3(G, 107.4, 2.6, 1.5), T3(G, 103, 5.6, 1.3)], secs: 4.4, fov: 44 }), 2.6, G => { for (const w of ['reid', 'nguyen']) G.face(w, 'merv'); }, R_COP[0], shot('close', 'merv'), R_COP[1], shot('close', 'reid'), R_COP[2], shot('close', 'merv', { side: -1 }), R_COP[3], G => { G.face('nguyen', P(106, 4.5)); }, shot('two', 'reid', 'nguyen'), R_COP[4], shot('at', T3(G, 105, 4.4, .75), T3(G, 106.7, 6.4, .3), { fov: 46 }), R_COP[5], shot('at', T3(G, 105.2, 3.4, .75), T3(G, 103.5, 5, .3), { fov: 46 }), R_COP[6], G => { G.face('reid', 'dazza'); }, shot('over', 'dazza', 'reid'), R_COP[7], shot('close', 'dazza'), R_COP[8], shot('close', 'reid', { side: -1 }), R_COP[9]]);
  G.bill('One pie, steak and mushroom', 7); G.bill('Hanging baskets at the Royal', 140);
}

/* ================================================================
   5. VALET PARKING. They took his ute.
   ================================================================ */
const matt = voice('matt'), dimaRadio = phone('dima');
const V_BAY = [163.4, 50.4], V_FROM = 430, V_CREW = ['steve1', 'steve2', 'steve3', 'steve4', 'steve5', 'steve6', 'steve7', 'bigsteve'], V_ENOUGH = 5, V_UTE = PL.AT.valet;      // (how many buggies before you can go for the ute)
const V_GONE = [madman('They took me ute.', { gap: .6 }), dima('He is too quiet. I do not like.', { gap: .4 }), madman('I’m not angry.', { gap: .5 }), matt('Uh oh. That’s Madman’s angry walk.', { gap: .2 }), madman('Matt. The big truck. Keys.', { gap: .3 }), matt('It’s not registered. Or legal. Or finished.', { gap: .9 }), madman('Dazza. You drive. I’m gonna hang out the window and use language.', { gap: .3 }), dazza('Yeah.')];
const V_ROAD = [madman('Eleven years I’ve had that ute. Never washed it once. That’s how you look after a ute.', { gap: 1.1 }), dimaRadio('Madman. Matt says, please be careful with truck.', { gap: .3 }), madman('Tell him I will.', { gap: .5 }), dimaRadio('He says he can hear you smiling.', { gap: 1.5 }), madman('There’s the gate. Don’t slow down, it’s rude.')];
const V_BOOK = steve('Sir! Sir! Do you have a booking?'), V_SIX = madman('Yeah. Table for six.'), V_LEASED = crispin('Not the brochure cars! Those are leased!'), V_EXCESS = crispin('Have you any idea what the excess is on those?!'), V_TENT = madman('Now the tent. I don’t like the tent.'), V_CHAN = crispin('My chandeliers!'), V_OOPS = madman('Whoops.');
const V_FLAT = new Quips([madman('That’s one!'), madman('Oh, that’s a good noise.'), madman('Do that one again.'), madman('I felt that in me fillings!'), madman('Lovely parking, that.')], 1.6);
const V_LOOSE = [crispin('Steve! Release the buggies!', { gap: .3 }), bigsteve('Ramming speed!', { gap: .55 }), bigsteve('…What’s ramming speed on these?', { gap: .35 }), steve('Nineteen. Downhill.', { gap: .4, as: 'steve7' })], V_CARTS = madman('Golf buggies. They’ve sent golf buggies.');
const V_HIT = new Quips([madman('That’s how you do a hole in one!'), steve('I’m telling the agency!'), madman('Fore!'), steve('That was a hire one!'), madman('Next!'), steve('Me sandwiches were in that!'), madman('Par for the course, that.')], 2.4), V_RAM = new Quips([bigsteve('Again! From the side this time!'), madman('Oi! They’re nibbling us!'), bigsteve('Surround them! Politely!'), madman('Get off! Shoo!')], 5);
const V_THERE = madman('There she is! There’s me girl!'), V_MIND = new Quips([madman('Mind the ute! MIND THE UTE!'), madman('Not her! Anything but her!')], 3), V_MIRROR = madman('That was me mirror! …Nah, she’s right. Keep going.');
const V_HER = [madman('There she is. There’s me girl.', { gap: .4 }), madman('…They’ve washed her.', { gap: .7 }), lilsteve('I did the wheels with a toothbrush.', { gap: .5 }), madman('Eleven years of dirt. That dirt was from me dad.', { gap: .5 }), lilsteve('I put it in a jar for you.', { gap: 1.1 }), madman('…Good man.', { gap: .5 }), madman('They’ve washed the dogs.', { gap: .3 }), lilsteve('They liked it.', { gap: .4 })];
const V_COST = [crispin('You absolute savages! Do you know what a chandelier costs?', { gap: .4 }), dazza('Nah.', { gap: .5 }), crispin('That’s it. No more pens. Tomorrow I’m bringing the bulldozers.', { gap: .3 }), crispin('…Mummy? It’s happening again.')];

const V_LINES = [[54, 0, 5], [36, 41, 3.6], [61, 30, 6], [82, -39, 15], [60, 15.5, 6.6], [29.4, -11.5, 10], [16, 12.4, 5], [16, -12.4, 5], [95, -4.5, 5], [92, -48, 3]].map(([a, b, r]) => [...PL.spot(a, b), r]);      // what the buggies steer round
const steves = G => { for (const k of V_CREW) G.free(k); };
// the resort as good as new, and who's there
function* valetSet(G) { G.time(17.45); G.resort(); G.dogs(false); G.dead = 'You broke yourself'; const [x, z] = PL.spot(V_UTE[0], V_UTE[1]); G.car('ute', x, z, PL.facing(V_UTE[2])); yield .1; }
const roof = (G, a, b, q) => { const n = G.put('crispin', ...PL.spot(a, b), PL.facing(q), 'hips'); n.gy = n.pos.y = PL.PLACE.y + 2.97; G.face('crispin', 'me'); return n; };
// you at the wheel with Madman beside you, this far along the road or at a spot in there
function truck(G, a, b, q) { let x, z, yaw; if (a === null) { const p = G.farmRoad.find(p => p.distance > V_FROM); x = p.x; z = p.z; yaw = p.yaw; } else { [x, z] = PL.spot(a, b); yaw = PL.facing(q); } G.car('monster', x, z, yaw); G.into('monster'); G.car('monster', x, z, yaw); G.seat('madman', 'monster'); G.who('madman').sy.solid = true; G.locked = true; }
const truckBar = G => ['Damage', () => 1 - G.hp('monster')];
// whatever else is going on: the truck's had it, or you've parked on the one thing you came for
function* valetWatch(G) { for (let told = false;;) { yield; if (G.wrecked('monster')) G.fail('You broke the big truck'); const q = G.crushed('ute'); if (q > 6.5) G.fail('You parked on Madman’s ute'); if (q > .4 && !told) { told = true; G.hush(); G.line(V_MIRROR.who, V_MIRROR.text); } const [x, z] = PL.spot(V_UTE[0], V_UTE[1] - 1.5); if (G.near(x, z, 8.5) && Math.abs(G.S.v) > 5) V_MIND.say(G, G.t); } }

function* valetOpen(G) {
  yield* valetSet(G); G.time(17.3); const [bx, bz] = V_BAY; G.me0(159.4, 48.2, 1.3); G.put('madman', 161.3, 50.4, HP); G.put('dima', 157.5, 52.4, 1.75, 'arms'); G.put('matt', 157.9, 54, 2.1); G.home('bmw'); G.home('suv');
  const sign = G.prop(new G.T.Group()), post = new FP.Kit().tube(.03, 1.2, 0xd9d4c6, 0, .6, 0).box(1.08, .72, .03, 0xf5f2ea, 0, 1.42, -.02).mesh(), pic = G.GOLF.place.pictures([{ id: 'gone', w: 1.02, h: .68, m: G.GOLF.place.put(0, 1.42, 0) }]); sign.add(post, pic); sign.position.set(bx, G.h(bx, bz), bz); sign.rotation.y = -HP; pic.material = pic.material.clone(); yield .3;
  yield* play(G, [shot('at', [160.9, G.h(161, 50) + 1.62, 49.7], [bx, G.h(bx, bz) + 1.36, bz], { to: [[161.7, G.h(161, 50) + 1.5, 50.1], [bx, G.h(bx, bz) + 1.4, bz]], secs: 3, fov: 40 }), 2.1, shot('close', 'madman'), V_GONE[0], shot('two', 'dima', 'matt'), G => { G.mind('matt', 'madman'); G.mind('dima', 'madman'); }, V_GONE[1], shot('close', 'madman', { side: -1 }), V_GONE[2],
    must(G => { G.walk('madman', [159.1, 53.1], 1.5); G.face('madman', 'matt'); }), shot('at', [156.7, G.h(157, 52) + 1.25, 56.3], [160.2, G.h(160, 51) + 1.25, 51.6], { fov: 46 }), .5, V_GONE[3], G => { G.face('matt', 'madman'); }, shot('over', 'matt', 'madman'), V_GONE[4], shot('close', 'matt'), V_GONE[5], shot('two', 'matt', 'madman'), G => { G.pose('matt', 'offer'); }, .5, G => { G.sfx('tin2', G.who('matt').pos, .7, 1.9, 9); }, .5, G => { G.pose('matt', ''); G.face('madman', 'dazza'); }, shot('close', 'madman', { side: -1 }), V_GONE[6], shot('close', 'dazza'), V_GONE[7]]);
  yield* G.shut();
}
function* valetDrive(G, fresh) {
  if (fresh) yield* valetSet(G); yield* G.black(function* () { G.time(17.45); for (const k of ['dima', 'matt']) G.free(k); G.meUp(); truck(G, null); G.view(G.S.yaw, .22); G.put('steve1', ...PL.spot(12.5, .4), OUT, 'point'); roof(G, 60.1, 27.4, -HP); yield .5; }); G.also(valetWatch(G)); G.also(chat(G, V_ROAD, 2.6, 1));
  const [gx, gz] = PL.spot(13, 0); G.goal('Take the big truck to Dustwater Springs', { to: PL.spot(18, 0), r: 5, h: 5, right: () => Math.round(over([G.me.x, G.me.z], [gx, gz])) + ' m' }); yield () => G.near(gx, gz, 62); G.hush(); G.line(V_BOOK.who, V_BOOK.text, { as: 'steve1' }); yield () => G.near(gx, gz, 26); G.pose('steve1', 'dodge'); yield .16; G.walk('steve1', PL.spot(16.5, -7.6), 6.2, { thru: true, pose: '' }); G.hush(); G.line(V_SIX.who, V_SIX.text); yield () => PL.local(G.me.x, G.me.z)[0] > 15.5;
}
function* valetCars(G, fresh) {
  if (fresh) { yield* valetSet(G); yield* G.black(function* () { truck(G, 17, 0, HP); G.view(G.S.yaw, .22); roof(G, 60.1, 27.4, -HP); yield .4; }); } G.also(valetWatch(G)); const cars = G.GOLF.cars, flat = () => cars.filter(w => w.flat).length, [tx, tz] = PL.spot(...PL.AT.tent); let n = flat();
  G.goal('Park on the brochure cars', { to: PL.spot(29.4, -11.5), r: 4, h: 2.4, small: () => flat() + '/6', bar: truckBar(G) }); G.pose('crispin', 'wild');
  while (n < 6) { yield () => flat() > n; n = flat(); G.pop(n < 6 ? n + ' of 6' : 'All six!', 'good'); if (n === 1) { G.hush(); G.line(V_LEASED.who, V_LEASED.text); } else if (n === 4) { G.hush(); G.line(V_EXCESS.who, V_EXCESS.text); } else V_FLAT.say(G, G.t, !G.talking()); }
  yield 1.2; G.hush(); G.line(V_TENT.who, V_TENT.text); G.goal('Now the tent', { to: PL.spot(70, 0), r: 5, h: 4, bar: truckBar(G) }); yield () => G.GOLF.place.tent.down; G.hush(); G.pop('Timber!', 'good'); yield .5; G.line(V_CHAN.who, V_CHAN.text); yield () => !G.talking(); G.line(V_OOPS.who, V_OOPS.text); G.goal(null); yield 1.7;
}

/* The buggies. They go round you like it's a western, and two or three at a time have a run at you. In front of the tyres they're
   flat; anywhere else they've had a nibble at the truck. W.n: how many are done for. */
function bugRow(G) { G.GOLF.place.take(); const L = G.bugs(V_CREW.length); L.forEach((w, i) => { const [x, z] = PL.spot(21.8 + i * 2.35, 11.4); w.st.pos.set(x, PL.PLACE.y, z); w.st.yaw = w.root.rotation.y = DOWN; w.root.rotation.x = w.root.rotation.z = 0; Object.assign(w, { out: false, ph: 'wait', t: .2 + i * .45, cd: 0, under: 0, dir: i % 2 ? 1 : -1, bz: 0 }); const n = G.seat(V_CREW[i], w.v, -1); n.sy.solid = true; }); return L; }
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function* buggies(G, L, W) {
  const S = G.S, off = (k, w) => (function* () { const n = G.who(k); yield () => n.st === 'sy' || n.st === 'wander'; n.st = 'sy'; const [a, b] = PL.local(n.pos.x, n.pos.z), side = b > 0 ? 1 : -1; G.walk(k, [PL.spot(a > 40 ? 104 : 14.5, side * 46), PL.spot(a > 40 ? 118 : 9, side * 52)], 5.4, { thru: true }); yield () => !n.sy.path; G.pose(k, 'puffed'); })();
  for (;;) {
    const dt = yield* tick(), o = G.obb(G.VEH.monster), tv = S.v, live = L.filter(w => !w.out); if (!o || !dt) continue; let going = live.filter(w => w.ph === 'go').length;
    for (const w of L) {
      const st = w.st, p = st.pos, i = L.indexOf(w), rx = p.x - o.cx, rz = p.z - o.cz, f = rx * o.fx + rz * o.fz, l = rx * o.lx + rz * o.lz;
      if (w.flat && !w.out) { w.out = true; w.ph = 'flat'; G.squash(w); W.n++; const s = l < 0 ? -1 : 1, k = V_CREW[i]; G.eject(k, o.lx * s * 4.6 + S.vx * .3, 5.6, o.lz * s * 4.6 + S.vz * .3); G.also(off(k, w)); G.sfx('mk_crunch', p, 1, .95 + Math.random() * .2, 20); G.sfx('mk_glass', p, .8, 1.1, 18); for (let q = 0; q < 14; q++) G.part('spark', p.x, p.y + .7, p.z, .3 + Math.random() * .4, (Math.random() - .5) * 7, 1 + Math.random() * 4, (Math.random() - .5) * 7); W.hit?.(k); }
      if (w.out) { const v = Math.hypot(st.vx, st.vz); if (v > .05) { const k = Math.max(0, 1 - 7 * dt / v); st.vx *= k; st.vz *= k; p.x += st.vx * dt; p.z += st.vz * dt; } continue; }
      w.t -= dt; w.cd -= dt; if (w.ph === 'wait') { if (w.t > 0) continue; w.ph = 'ring'; w.t = 1.5 + Math.random() * 3; } const boss = i === L.length - 1, d = Math.hypot(rx, rz); let tx, tz, sp, e = 0;
      if (w.ph === 'back') { st.v += (-4.6 - st.v) * Math.min(1, 6 * dt); st.yaw += w.dir * .7 * dt; if ((w.bz -= dt) < 0) { w.bz = .42; G.sfx('beep', p, .3, 1.25, 12); } if (w.t <= 0) { w.ph = 'ring'; w.t = 2.4 + Math.random() * 3.6; } }
      else {
        if (w.ph === 'go') { tx = o.cx + S.vx * .4; tz = o.cz + S.vz * .4; sp = 10.6; if (w.t <= 0) { w.ph = 'ring'; w.t = 2 + Math.random() * 3; } } else { const a = Math.atan2(rx, rz) + w.dir * .7, R = boss ? 20 : 12.5 + i % 3 * 2.4; tx = o.cx + Math.sin(a) * R; tz = o.cz + Math.cos(a) * R; sp = boss ? 7 : 8.4; if (w.t <= 0) { if (d < 32 && going < 3 && (!boss || live.length < 4)) { w.ph = 'go'; w.t = 4.5; going++; } else w.t = .8; } }
        let gx = tx - p.x, gz = tz - p.z, g = Math.hypot(gx, gz) || 1; gx /= g; gz /= g; for (const [x, z, r] of V_LINES) { const ex = p.x - x, ez = p.z - z, q = Math.hypot(ex, ez) || 1, k = clamp((r + 4.5 - q) / 4.5, 0, 1.4); if (k) { const s = gx * ez - gz * ex > 0 ? 1 : -1; gx += (ex / q * 1.1 + ez / q * s * .9) * k; gz += (ez / q * 1.1 - ex / q * s * .9) * k; } }
        const [a, b] = PL.local(p.x, p.z), ba = clamp((21 - a) / 4, 0, 1.5) - clamp((a - 100) / 4, 0, 1.5), bb = clamp((-58 - b) / 4, 0, 1.5) - clamp((b - 53) / 4, 0, 1.5); if (ba || bb) { const [x0, z0] = PL.spot(0, 0), [x1, z1] = PL.spot(ba, bb); gx += (x1 - x0) * 1.6; gz += (z1 - z0) * 1.6; } for (const m of live) if (m !== w) { const ex = p.x - m.st.pos.x, ez = p.z - m.st.pos.z, q = Math.hypot(ex, ez); if (q < 3 && q > .01) { gx += ex / q * (3 - q) * .5; gz += ez / q * (3 - q) * .5; if (q < 1.6) { p.x += ex / q * (1.6 - q) * .5; p.z += ez / q * (1.6 - q) * .5; } } }
        e = wrap(Math.atan2(gx, gz) - st.yaw); const turn = clamp(e * 3, -2, 2) * clamp(Math.abs(st.v) / 4, .3, 1); st.yaw += turn * dt; sp *= 1 - Math.min(.55, Math.abs(e) * .42); st.v += clamp(sp - st.v, -10 * dt, 5.5 * dt); w.root.rotation.z += (turn * st.v * .008 - w.root.rotation.z) * Math.min(1, 6 * dt);
      }
      p.x += Math.sin(st.yaw) * st.v * dt; p.z += Math.cos(st.yaw) * st.v * dt; w.root.rotation.y = st.yaw; w.root.rotation.x = Math.sin(G.t * 21 + i) * .006 * Math.min(1, Math.abs(st.v) / 5);
      // is it touching you?
      const c = Math.abs(Math.cos(st.yaw - S.yaw)), s = Math.abs(Math.sin(st.yaw - S.yaw)), inF = o.hl + c * 1.2 + s * .62 - Math.abs(f), inL = o.hw + s * 1.2 + c * .62 - Math.abs(l); if (inF <= 0 || inL <= 0) { w.under = Math.max(0, w.under - dt * 2); continue; }
      if (Math.abs(tv) > 2.2 && (f * Math.sign(tv) > o.hl * .25 || w.under) && inL > .3) { w.under += Math.abs(tv) * dt; p.x += S.vx * dt * .45; p.z += S.vz * dt * .45; st.v *= 1 - 4 * dt; if (w.under > 1.5) w.flat = true; continue; }
      if (w.cd <= 0 && Math.abs(st.v) > 2.5 && w.ph !== 'back') { w.cd = 1.5; w.ph = 'back'; w.t = 1 + Math.random() * .6; w.dir = Math.random() < .5 ? -1 : 1; S.vx += Math.sin(st.yaw) * .5; S.vz += Math.cos(st.yaw) * .5; st.v = -3.4; G.hurt('monster', 40); G.sfx('mk_crunch', p, .8, 1.25, 16); G.shake(.3); for (let q = 0; q < 6; q++) G.part('spark', p.x - o.lx * Math.sign(l) * .8, p.y + .8, p.z - o.lz * Math.sign(l) * .8, .25 + Math.random() * .3, (Math.random() - .5) * 5, 1 + Math.random() * 2, (Math.random() - .5) * 5); V_RAM.say(G, G.t); continue; }
      if (inF < inL) { p.x += o.fx * Math.sign(f) * inF; p.z += o.fz * Math.sign(f) * inF; } else { p.x += o.lx * Math.sign(l) * inL; p.z += o.lz * Math.sign(l) * inL; }
    }
  }
}
function* valetBugs(G, fresh) {
  const W = { n: 0 }, all = V_CREW.length; let L; if (fresh) { yield* valetSet(G); for (const w of G.GOLF.cars) G.squash(w); G.GOLF.place.tentFall(1, 0); yield* G.black(function* () { truck(G, 62, -6, -HP); G.view(G.S.yaw, .22); roof(G, 60.1, 27.4, -HP); L = bugRow(G); yield .5; }); }
  else { const v = G.VEH.monster; yield* G.black(function* () { G.S.v = G.S.vx = G.S.vz = 0; L = bugRow(G); yield .4; }); G.pose('crispin', 'point'); yield* play(G, [shot('close', 'crispin', { up: -.15 }), V_LOOSE[0], shot('at', G3(18.8, 5.4, 1.35), G3(30, 11.4, 1), { to: [G3(22, 5.2, 1.35), G3(33, 11.4, 1)], secs: 5, fov: 44 }), G => { G.pose('bigsteve', 'up'); }, V_LOOSE[1], shot('close', 'bigsteve', { turn: .3 }), G => { G.pose('bigsteve', ''); }, V_LOOSE[2], shot('at', G3(36.6, 7.4, 1.5), G3(37.1, 11.2, 1.25), { fov: 44 }), V_LOOSE[3]]); G.view(G.S.yaw, .22); }
  G.locked = true; G.music(true); G.also(valetWatch(G)); W.hit = () => { G.pop(W.n < all ? W.n + (W.n === 1 ? ' buggy!' : ' buggies!') : 'Every last one!', 'good'); V_HIT.say(G, G.t, !G.talking()); }; G.also(buggies(G, L, W)); G.pose('crispin', 'wild'); G.line(V_CARTS.who, V_CARTS.text);
  G.goal('Flatten the buggies', { small: () => W.n + '/' + all, bar: truckBar(G) }); G.tags(L.map(w => () => w.out ? null : [w.st.pos.x, w.st.pos.y + 2.05, w.st.pos.z])); yield () => W.n >= V_ENOUGH; yield .8; G.hush(); G.line(V_THERE.who, V_THERE.text);
  const [ux, uz] = PL.spot(V_UTE[0], V_UTE[1] - 9); G.goal('Get to Madman’s ute', { to: [ux, uz], r: 4.6, h: 3, small: () => W.n < all ? W.n + '/' + all + ' buggies' : 'All of them', bar: truckBar(G) }); yield () => G.near(ux, uz, 6.4) && Math.abs(G.S.v) < 10; G.star(0, W.n >= all); G.star(1, G.hp('monster') > .5); G.count = W.n; G.music(false); G.goal(null); G.tags(); G.hold(true); yield .7;
}
function* valetEnd(G, fresh) {
  if (fresh) { yield* valetSet(G); for (const w of G.GOLF.cars) G.squash(w); G.GOLF.place.tentFall(1, 0); G.GOLF.place.take(); } const n = G.count ?? 8;
  yield* G.black(function* () {
    G.time(17.72); G.me0(...PL.spot(55.2, 8.9), PL.facing(.5)); G.car('monster', ...PL.spot(43.5, 7.5), IN); const L = G.GOLF.bugs; for (const w of L) { const [a, b] = PL.local(w.st.pos.x, w.st.pos.z); if (!w.out || over([a, b], [59, 14]) < 10 || over([a, b], [43.5, 7.5]) < 7) w.root.visible = false; } steves(G); G.dogs(true); G.shine(true);
    if (fresh) { G.bugs(8).forEach((w, i) => { const [x, z] = PL.spot([72, 31, 66, 80, 49, 27, 69, 40][i], [14, 20, -14, 24, -17, 1, 26, 30][i]); w.st.pos.set(x, PL.PLACE.y, z); w.st.yaw = w.root.rotation.y = i * 1.7; G.squash(w); }); }
    G.put('madman', ...PL.spot(54.6, 7.6), PL.facing(.5)); G.put('lilsteve', ...PL.spot(60.1, 11.1), PL.facing(-2.3), 'sulk'); G.put('crispin', ...PL.spot(66, -14), PL.facing(-.6)); G.free('bigsteve'); yield .3;
    for (const d of G.MM.dogs) { const bow = new FP.Kit().ball(.026, 0xff7ab8, 0, 0, 0, 1, 1, 1, 8).add(new G.T.ConeGeometry(.045, .09, 8), 0xff7ab8, .05, 0, 0, 0, 0, HP).add(new G.T.ConeGeometry(.045, .09, 8), 0xff7ab8, -.05, 0, 0, 0, 0, -HP).mesh(); d.M.head.add(G.prop(bow)); bow.position.set(0, .115, -.01); }
    const jar = new FP.Kit().tube(.045, .1, 0x7a4d28, 0, .05, 0, 0, 0, 0, 12).tube(.05, .135, 0xcfe3e6, 0, .067, 0, 0, 0, 0, 12, .048).tube(.047, .02, 0xd9a534, 0, .142, 0, 0, 0, 0, 12).mesh(); G.give('lilsteve', 'R', 'offer', G.prop(jar), [0, 0, 0], [0, -.015, .01]); jar.visible = false; G.jar = jar;
    const bucket = G.prop(new FP.Kit().tube(.13, .26, 0x3a5f9a, 0, .13, 0, 0, 0, 0, 14, .16).tube(.15, .02, 0xeef6f8, 0, .25, 0, 0, 0, 0, 12).ball(.07, 0xffd24a, .05, .27, .02, 1.3, .7, 1, 8).mesh()), [bx, bz] = PL.spot(61.2, 11.4); bucket.position.set(bx, PL.PLACE.y, bz); yield .2;
  });
  G.also((function* () { const at = [[59.2, 13.6, 1.25], [60.9, 12.9, .95], [58.95, 15.6, 1.5], [59.5, 12.7, .8]].map(p => G3(...p)); for (let i = 0; ; i++) { yield .45; G.glint(at[i % 4]); } })());
  yield* play(G, [shot('at', G3(54, 13.3, 1.05), G3(60, 13.9, 1), { to: [G3(54.9, 13.1, 1.25), G3(60, 14, 1.05)], secs: 5, fov: 42 }), .9, must(G => { G.walk('madman', PL.spot(57.9, 12.9), 1.35); }), V_HER[0], .7, G => { G.face('madman', PL.spot(60, 14.4)); }, shot('close', 'madman'), .5, V_HER[1], G => { G.face('madman', 'lilsteve'); G.face('lilsteve', 'madman'); }, shot('close', 'lilsteve'), V_HER[2], shot('close', 'madman', { side: -1 }), V_HER[3], G => { G.pose('lilsteve', 'offer'); G.jar.visible = true; }, shot('two', 'lilsteve', 'madman'), V_HER[4],
    G => { G.give('madman', 'R', 'offer', G.jar, [0, 0, 0], [0, -.015, .01]); G.pose('madman', 'offer'); G.pose('lilsteve', ''); }, shot('close', 'madman', { wide: 1.35, tall: .9, up: -.12 }), V_HER[5], G => { G.jar.visible = false; G.pose('madman', ''); G.face('madman', PL.spot(60, 18)); }, shot('at', G3(56.9, 19.7, 2), G3(60.1, 17.6, 1.5), { fov: 34 }), .4, G => { G.sfx('mm_dusty1', G.who('madman').pos, .8, 1.15, 14); }, V_HER[6], shot('close', 'lilsteve', { side: -1 }), V_HER[7],
    must(G => { G.put('crispin', ...PL.spot(62.8, 3.6), PL.facing(-.8)); G.walk('crispin', PL.spot(57.3, 9), 3.4); G.face('crispin', 'dazza'); G.mind('madman', 'crispin'); }), shot('at', G3(53.4, 13.6, 1.5), G3(60.4, 6.4, 1.1), { to: [G3(53.4, 12.8, 1.5), G3(57.4, 9.4, 1.35)], secs: 2.6, fov: 46 }), 1.9, G => { G.pose('crispin', 'wild'); }, V_COST[0], shot('close', 'dazza'), V_COST[1], G => { G.pose('crispin', 'point'); }, shot('close', 'crispin'), V_COST[2],
    must(G => { G.pose('crispin', ''); G.walk('crispin', PL.spot(64.6, 3.4), 2.9); }), shot('at', G3(48.5, 19, 3.2), G3(61, 6.5, .7), { to: [G3(52, 13.6, 2.5), G3(65.6, 2.6, .9)], secs: 6, fov: 46 }), 2.9, G => { G.put('crispin', ...PL.spot(65.2, 1.4), PL.facing(-HP - .25), 'phone'); }, shot('close', 'crispin', { turn: .1, wide: 1.15, tall: .8 }), .6, V_COST[3], .8]);
  G.bill('Six brochure cars, leased', 214800); G.bill('Two chandeliers', 9000); G.bill(n + ' golf buggies', n * 4200); G.bill('One jar of dirt', 0);
}

/* ================================================================
   6. LAUNCH DAY. He's brought bulldozers. They're ours.
   ================================================================ */
const mummy = phone('mummy'), dunny = (text, o) => ({ ...dima(text, o), tin: true });
const L_DUN = [190.5, 39.5], L_PAD = [-3.5, -31.4], L_BOX = [-14.4, -38.5];
const L_OPEN = [crispin('Good morning! I have here a contract, signed by the landowner.', { gap: .3 }), madman('That says ‘The Boss’. In crayon.', { gap: .3 }), crispin('He’s an eccentric man.', { gap: .5 }), crispin('By lunchtime, this will be a wellness precinct. Starting with the ninth hole.', { gap: .5 }), madman('You’ve put a flag on the dunny.', { gap: .4 }), crispin('Steve! Bring up the bulldozers!', { gap: .4 }),
  bigsteve('Couldn’t get bulldozers, sir. It’s Sunday. So we borrowed some.', { gap: .4 }), crispin('From whom?', { gap: .5 }), bigsteve('…Them.', { gap: .5 }), madman('That’s me dozer.', { gap: .4 }), crispin('The dunny, Steve. If you please.', { gap: .4 }), dunny('Is occupied!', { gap: .3 }), madman('Dima’s in there!', { gap: .3 }), dazza('…Nah.')];
/* Six ways in, one each, and nobody's in anybody's way till they've been stopped there. The first one's the tractor, straight down from where they were
   all lined up. The rest have gone off round the sides, and they're waiting a hundred metres or more out, or behind something: the telehandler down the road,
   to come round the back of the dongas, the truck along the track behind the big bank of dirt, the dozer the other side of the big tree, the 9RX further down
   the road again, and the picker off the top one. They come in fast and slow right down for the last bit. */
const L_DRIVE = { tele: 'steve2', tractor: 'steve1', dozer: 'steve4', truck: 'steve3' }, L_ROW = { tele: [171.5, 92], tractor: [177.5, 91], dozer: [183.8, 90], truck: [189, 89] }, L_LANE = {
  tractor: [[177.5, 91], [183, 80], [188, 69], [191.8, 58], [191.4, 45]], tele: [[80, 1], [104, 8], [126, 17], [150, 20], [170, 20], [182, 22.5], [186.6, 29], [186.9, 35], [188.4, 38.8]],
  truck: [[176, 148], [190, 128], [200, 110], [203, 92], [202, 76], [197, 66], [191.8, 56], [191.3, 45]], dozer: [[136, -4], [148, -3], [158, -2], [170, 1], [181, 8], [186.4, 18], [186.5, 29], [186.7, 35], [188.4, 38.8]],
  rx: [[60, -8], [84, 3], [126, 16.5], [150, 20.5], [166, 16.5], [178, 14], [184.4, 18], [186, 26], [186.2, 33], [188.2, 38.8]], picker: [[110, 142], [120, 118], [134, 97], [150, 84], [170, 76], [185, 67], [191.6, 56], [191.3, 46]] };
// what's coming, when (seconds), how fast (m/s) to start with and for the last 45 metres, who's driving it, and who shouts about it
const L_WAVE = [['tractor', 0, 7, 1.65, 'steve1', madman('Tractor! Coming in from the north!')], ['tele', 13, 8, 2.1, 'steve2', madman('Telehandler! Round the back of the dongas!')], ['truck', 30, 9, 2.5, 'steve3', madman('Truck! By the big dirt pile!')], ['dozer', 37, 3.4, 1.6, 'steve4', madman('Oi! Get out of me dozer!')], ['rx', 58, 8, 2.4, 'steve5', madman('The big tractor! The really big one!')], ['picker', 64, 7, 2.1, 'bigsteve', bigsteve('Stand aside! I’ve got a cotton picker!')]];
// what's still lying about the place afterwards (well clear of where he makes a run for it). The rest have been taken home
const L_LEFT = { tractor: [186.5, 71, 2.2], picker: [178, 84, 2.6], dozer: [195, 63.4, -2.6] };
function mess(G) { G.cars(Object.keys(L_LANE).map(k => L_LEFT[k] ? [k, ...L_LEFT[k]] : [k, G.HOME[k].x, G.HOME[k].z, G.HOME[k].yaw])); }
const L_OUT = [steve('I was told there’d be lunch!'), steve('How do you even stop it?!'), steve('Thank you. I’ve been trying to get out for ages.'), steve('I’ve got a licence! …It’s a library card.'), steve('Yeah. That’s fair.'), bigsteve('Unhand me! I’ve got a clipboard!')];
const L_MEAN = [dunny('What is noise?'), crispin('Left a bit, Steve! No! Steve’s left!'), dunny('Ground is shaking. Is normal?'), crispin('It’s a toilet! How hard can it be?!'), dunny('Nobody come in!'), crispin('I’m paying you by the hour! Why am I paying you by the hour?!')], L_PAPER = dunny('Dazza. There is no paper.');
const L_BALL = [crispin('It doesn’t matter! I’ve still got my ball! You can see that ball from space!', { gap: .5 }), madman('Can ya.', { gap: .6 })];
const L_PLAN = [matt('I’ve run the numbers three times. It’ll fly.', { gap: .4 }), madman('How far’s it go?', { gap: .3 }), matt('It’s a rocket. Well, it will be. A hundred and fifty metres, if my sums are right.', { gap: .4 }), madman('And how far’s the golf ball?', { gap: .3 }), dima('One thousand, four hundred metres.', { gap: 1.1 }), matt('Right. Glasses off. Science time.', { gap: .4 }), madman('Angus stuck his camera on the front. Dazza, you steer.', { gap: .3 }), dazza('Yeah.', { gap: .3 })], L_RAIL = matt('She’s on the rail. Go to the control box and hit the big red button when you’re ready.');
const L_COUNT = ['Five!', 'Four!', 'Three!', 'Two!', 'One!', 'Ignition!'].map(s => matt(s, { gap: .12 })), L_UP = matt('Look at her go!');
const L_AIR = [madman('Follow the road! It’s on your left!'), matt('Go on, go on!'), madman('There it is! The big white one! You can’t miss it!')], L_MISS = [voice('angus')('Well. That’s a very expensive lawn dart.'), matt('Well, that’s data. Expensive data.'), matt('Oh no. That’s a rapid unscheduled disassembly.')], L_SPARE = [madman('Lucky he built a few.'), madman('Next one! We’ve got loads!'), madman('Aim for the big round thing, Dazza.')];
const L_POP = [crispin('My… my BALL!', { gap: .3 }), matt('Did you see that? Did you see that!', { gap: .3 }), bigsteve('Sir? It’s coming this way, sir.', { gap: .3 }), crispin('Don’t be absurd, Steve. It’s a mile aw—', { gap: 0 })], L_UNDER = [bigsteve('…Sir?', { gap: .5 }), { ...crispin('Get me out of my ball, Steve.', { gap: .4 }), tin: true }], L_ALIVE = crispin('You’ll never take me alive!');
const L_SLOW = crispin('Would you mind not walking next to me?'), L_CLUB = crispin('That’s my seven iron!'), L_HAT = crispin('That is a genuine panama!'), L_FLATB = crispin('Oh, you stupid little car.'), L_RUN = [madman('He’s getting away! …Slowly!'), crispin('Come on. Come on! There’s a hill!')];
const L_END = [crispin('You can’t prove a thing! He never says anything!', { gap: 1.5 }), dazza('Mate.', { gap: .8 }), dazza('You pinched our diesel. You washed his ute. And you put a golf hole on my dunny.', { gap: .5 }), dazza('So you can take your kale, and your pen, and your eleven grand, and putt right off.', { gap: 1.5 }), madman('…He talks.', { gap: .5 }), dima('Is beautiful.', { gap: .4 }), reid('I’ll take that as a statement.', { gap: .3 }), nguyen('Sarge? How do you spell ‘putt’?', { gap: .5 })];
const L_JOB = [lilsteve('Excuse me. Where do you want this?', { gap: .7 }), madman('…Who carries a tractor wheel?', { gap: .4 }), lilsteve('Can I work here?', { gap: .6 }), dima('…I like him.', { gap: .4 })];
const L_BOSS = [boss('Dazza! Everything all right?', { gap: .3 }), dazza('Yeah.', { gap: .3 }), boss('Place still in one piece?', { gap: .5 }), dazza('…Yeah, nah.', { gap: .4 }), boss('Good lad. Oh, and if a bloke in a hat turns up, I might’ve signed something.', { gap: .3 }), boss('Couldn’t find a pen.', { gap: 1.4 })];
const L_MUM = [crispin('Mummy? They’ve let me have one call.', { gap: .4 }), mummy('Eleven thousand dollars, Crispin? For a whole farm?', { gap: .4 }), crispin('I thought it was rather good.', { gap: .4 }), mummy('I’d have stolen it.', { gap: .6 }), mummy('Have you still got the contract?', { gap: .3 }), crispin('It’s in crayon, Mummy.', { gap: .5 }), mummy('Crayon is binding, darling.', { gap: .7 }), mummy('Put the kettle on. Mummy’s coming to Warren.', { gap: .8 })];

// the morning after: what's left of the resort, the flag on the dunny, everything else where it lives
function* launchSet(G, after) {
  if (after) mess(G); G.time(9.3); G.resort(); G.dogs(false); G.fists = true; for (const w of G.GOLF.cars) G.squash(w); G.GOLF.place.tentFall(1, 0); G.GOLF.place.take(); G.dead = 'You had one toilet to look after';
  const y = G.h(L_DUN[0] - 1.6, L_DUN[1]) + 2.25, flag = G.prop(new FP.Kit().tube(.016, 1.7, 0xf5f5f0, 0, .85, 0, 0, 0, 0, 6).box(.52, .34, .012, 0xd8322a, .27, 1.5, 0).box(.05, .2, .016, 0xffffff, .3, 1.5, 0).box(.13, .1, .016, 0xffffff, .26, 1.55, 0).mesh()); flag.position.set(L_DUN[0] - .5, y, L_DUN[1]); flag.rotation.y = 1.2; G.flag = flag; yield .1;
}
// a bit of paper, drawn on
function paper(G, w, h, draw) { const c = document.createElement('canvas'); c.width = 360; c.height = Math.round(360 * h / w); draw(c.getContext('2d'), c.width, c.height); const t = new G.T.CanvasTexture(c); t.colorSpace = G.T.SRGBColorSpace; t.anisotropy = 4; return G.prop(new G.T.Mesh(new G.T.PlaneGeometry(w, h), new G.T.MeshLambertMaterial({ map: t, side: G.T.DoubleSide }))); }
function contract(x, w, h) {
  x.fillStyle = '#fbf8ee'; x.fillRect(0, 0, w, h); x.fillStyle = '#1f3a2c'; x.textAlign = 'center'; x.font = 'italic 700 34px Georgia, serif'; x.fillText('Contract of Sale', w / 2, 58); x.font = '600 15px Georgia, serif'; x.fillText('ONE FARM, WITH DUNNY', w / 2, 84); x.fillStyle = '#b9b3a3'; for (let i = 0; i < 9; i++) x.fillRect(38, 112 + i * 21, (i % 4 === 3 ? .5 : 1) * (w - 76) - (i * 37 % 23), 5); x.fillStyle = '#1f3a2c'; x.font = '700 25px Georgia, serif'; x.fillText('$11,000', w / 2, 334);
  x.strokeStyle = '#d5452f'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 9; const L = { T: [[0, 0, 22, 2], [11, 1, 9, 34]], h: [[0, 0, 1, 34], [1, 18, 13, 15], [13, 15, 14, 34]], e: [[1, 24, 15, 22], [15, 22, 8, 12], [8, 12, 0, 24], [0, 24, 14, 34]], B: [[0, 0, 1, 35], [0, 0, 17, 8], [17, 8, 2, 17], [2, 17, 21, 26], [21, 26, 1, 35]], o: [[8, 14, 0, 24], [0, 24, 9, 35], [9, 35, 18, 24], [18, 24, 8, 14]], s: [[14, 14, 2, 18], [2, 18, 14, 27], [14, 27, 1, 35]] }; let at = 44; for (const [i, k] of [...'The Boss'].entries()) { if (k === ' ') { at += 26; continue; } for (const [a, b, c, d] of L[k]) { x.beginPath(); x.moveTo(at + a * 1.25, 384 + b * 1.35 + i % 3 * 5); x.lineTo(at + c * 1.25, 384 + d * 1.35 + i % 3 * 5); x.stroke(); } at += k === 'B' || k === 'T' ? 36 : 31; }
  x.strokeStyle = '#3a78c8'; x.lineWidth = 7; x.beginPath(); x.arc(w - 48, 470, 24, 0, 7); x.moveTo(w - 57, 463); x.lineTo(w - 57, 464); x.moveTo(w - 39, 463); x.lineTo(w - 39, 464); x.moveTo(w - 60, 475); x.quadraticCurveTo(w - 48, 488, w - 36, 475); x.stroke();
}
function* launchOpen(G) {
  yield* launchSet(G); const h = (x, z) => G.h(x, z); G.me0(186.4, 42.9, .15, ''); G.put('madman', 188.3, 42.5, -.1, 'hips'); G.put('crispin', 187.5, 46.2, PI, 'offer'); G.put('bigsteve', 189.2, 47.1, -2.8, 'clip'); list(G); G.put('steve1', 192.2, 49.2, -2.7, 'arms'); G.put('steve6', 193.4, 46.6, -2.1, 'arms'); G.put('dima', 262, -60, 0); const g0 = h(188.5, 41.5);
  const deed = paper(G, .3, .42, contract), big = paper(G, .3, .42, contract); G.give('crispin', 'R', 'offer', deed, [-1.05, 0, 0], [0, .06, .13]); big.position.set(187.45, h(187.5, 45) + 1.45, 45.3); big.rotation.y = PI; big.visible = false;
  const row = Object.entries(L_ROW); G.clear([[[188, 45], [184, 60], [180, 92]]], 5); G.cars(row.map(([n, at]) => [n, ...at, PI])); for (const [n] of row) G.seat(L_DRIVE[n], n, -1); yield .3;
  yield* play(G, [shot('at', [194.6, h(194, 52) + 2.7, 53.4], [188.6, h(188, 43) + 1.15, 42], { to: [[193.8, h(194, 52) + 2.2, 52], [188.4, h(188, 43) + 1.2, 42]], secs: 5, fov: 44 }), L_OPEN[0], G => { big.visible = true; deed.visible = false; }, shot('at', [187.36, h(187.5, 45) + 1.48, 44.5], [187.45, h(187.5, 45) + 1.455, 45.3], { to: [[187.47, h(187.5, 45) + 1.4, 44.66], [187.45, h(187.5, 45) + 1.4, 45.3]], secs: 3.4, fov: 42 }), .8, L_OPEN[1], G => { big.visible = false; deed.visible = true; }, shot('close', 'crispin'), L_OPEN[2], G => { G.pose('crispin', 'point'); deed.visible = false; }, L_OPEN[3],
    shot('at', [186.2, g0 + 1.5, 45.4], [190.3, g0 + 1.9, 39.6], { to: [[187.2, g0 + 1.6, 44], [190.3, g0 + 2.5, 39.6]], secs: 3, fov: 46 }), .7, L_OPEN[4], G => { G.pose('crispin', 'up'); }, shot('close', 'crispin', { side: -1 }), L_OPEN[5], G => { G.pose('crispin', ''); G.face('crispin', 'bigsteve'); G.face('bigsteve', 'crispin'); }, shot('close', 'bigsteve'), L_OPEN[6], shot('two', 'crispin', 'bigsteve'), L_OPEN[7], G => { G.face('bigsteve', 'madman'); }, L_OPEN[8],
    G => { for (const [n] of row) { const p = G.VEH[n].state.pos; for (let i = 0; i < 3; i++) G.dust(p.x + i - 1, p.y + .3, p.z - 2, 5, 1); } G.sfx('crankDiesel', G.VEH.dozer.state.pos, .9, .9, 40); G.sfx('airhiss', G.VEH.truck.state.pos, .7, 1, 40); }, shot('at', [179.4, h(180, 74) + 1.1, 71], [180.4, h(180, 91) + 1.9, 91], { to: [[180.2, h(181, 76) + 1.4, 75], [180.4, h(180, 91) + 1.9, 91]], secs: 3.4, fov: 52 }), .9, L_OPEN[9], G => { G.face('crispin', 'dazza'); G.pose('crispin', 'point'); }, shot('close', 'crispin'), L_OPEN[10],
    // the tractor straight at it, and the others off round the sides
    G => { const off = { tele: [[164, 86], [146, 82]], tractor: [[180, 82], [188, 69]], dozer: [[184.6, 82], [190, 70]], truck: [[195, 85], [206, 86]] }; for (const [n, at] of row) { const D = G.driver(n, [at, ...off[n]], { cap: n === 'dozer' ? 3 : n === 'tractor' ? .6 : 4.4 }); G.also((function* () { for (;;) { const dt = yield* tick(); if (!dt || !G.S0.scene) return; D.step(dt); G.smoke(G.VEH[n], dt * .5, 1.8); } })()); } G.sfx('crankDiesel', G.VEH.tractor.state.pos, .9, .8, 40); G.sfx('airhiss', G.VEH.truck.state.pos, .8, 1, 40); }, shot('at', [178.6, h(180, 70) + 1.5, 69.4], [180.4, h(180, 90) + 1.5, 88], { to: [[178.2, h(180, 70) + 1.7, 68.6], [181, h(180, 88) + 1.4, 85]], secs: 2.8, fov: 58 }), 2.7,
    shot('at', [186.6, g0 + 1.35, 41.2], [190.3, g0 + 1.25, 39.6], { fov: 42 }), .3, L_OPEN[11], G => { G.pose('madman', 'wild'); G.face('madman', 'dazza'); }, shot('two', 'madman', 'dazza'), L_OPEN[12], shot('close', 'dazza'), L_OPEN[13]]);
  yield* G.shut();
}
// anything standing in its way in the next few metres?
const ahead2 = (G, v, far) => { const p = v.state.pos, fx = Math.sin(v.state.yaw), fz = Math.cos(v.state.yaw); return Object.values(G.VEH).some(q => { if (q === v || q.kind !== 'ground' || !q.state || !q.model.root.visible) return false; const dx = q.state.pos.x - p.x, dz = q.state.pos.z - p.z, on = dx * fx + dz * fz; return on > 2 && on < far && Math.abs(dx * fz - dz * fx) < v.spec.halfW + q.spec.halfW + 1.5; }); };
// how far it is from the edge of that machine to here
const edge = (o, x, z) => { const dx = x - o.cx, dz = z - o.cz; return Math.hypot(Math.max(0, Math.abs(dx * o.fx + dz * o.fz) - o.hl), Math.max(0, Math.abs(dx * o.lx + dz * o.lz) - o.hw)); };
function* launchDunny(G, fresh) {
  if (fresh) yield* launchSet(G); const W = L_WAVE.map(([name, at, fast, cap, who, call]) => ({ name, R: L_LANE[name], at, fast, cap, who, call, ph: 'wait', v: G.VEH[name] })); let n = 0, best = 99, bike;
  yield* G.black(function* () {
    G.meUp(); for (const k of ['steve1', 'steve2', 'steve3', 'steve4', 'steve5', 'steve6', 'bigsteve']) G.free(k); G.stand(186.8, 44.6, 0); G.put('madman', 189.2, 42.6, -.4); G.put('crispin', 176.4, 58.6, PI * .75, 'wild'); G.put('dima', 262, -60, 0); bike = G.home('dirtbike', 183.4, 45.6, .5);
    G.clear([[[188, 46]], ...W.map(w => w.R)], 4); G.cars(W.map(w => [w.name, ...w.R[0], face(...w.R)])); for (const w of W) { G.seat(w.who, w.name, -1); w.D = G.driver(w.name, w.R, { cap: w.cap, near: .5 }); } yield .4;
  });
  const me = () => G.me, on = w => w.ph === 'go' || w.ph === 'wait', reach = () => { if (G.in !== 'foot' || G.fell) return null; let b = null, d = 1.9; for (const w of W) if (on(w)) { const q = edge(G.obb(w.v), me().x, me().z); if (q < d) { d = q; b = w; } } return b; };
  G.wave = W; G.goal('Save the dunny', { small: () => n + '/' + W.length, right: () => best > 98 ? '' : Math.max(0, Math.round(best)) + ' m', urgent: () => best < 25 }); G.tags(W.map(w => () => { if (!on(w) || G.t0 < w.at) return null; const o = G.obb(w.v); return [o.cx, o.top + .8, o.cz]; })); G.toast('Get to each machine and drag him out. The dirt bike’s there if you want it', 6); G.t0 = 0;
  G.also((function* () { for (;;) { yield G.btn('Drag him out', () => !!reach()); const w = reach(); if (!w) continue; w.ph = 'out'; w.stop = 0; n++; const o = G.obb(w.v), s = (me().x - o.cx) * o.lx + (me().z - o.cz) * o.lz < 0 ? -1 : 1, L = L_OUT[W.indexOf(w)]; G.sfx('cabOpen', w.v.state.pos, .9, 1, 14); G.sfx('m_swish', w.v.state.pos, .9, .9, 12); G.eject(w.who, o.lx * s * 3.6, 3.4, o.lz * s * 3.6); G.shake(.25); G.pop(n < W.length ? n + ' of ' + W.length : 'That’s all of them!', 'good'); G.hush(); G.line(L.who, L.text, { as: w.who }); G.also(leg(G, w.who)); yield .3; } })());
  G.also((function* () { for (const l of L_MEAN) { yield 7; yield () => !G.talking(); G.line(l.who, l.text, l); } })());
  for (;;) {
    const dt = yield* tick(), next = W.find(w => w.ph === 'wait'); G.t0 += dt; if (next && !W.some(w => w.ph === 'go')) G.t0 = Math.max(G.t0, next.at - 2.5); best = 99;      // (nobody coming? then the next one doesn't hang about)
    for (const w of W) {
      if (w.ph === 'wait' && G.t0 >= w.at) { w.ph = 'go'; w.D.halt = false; G.hush(); G.line(w.call.who, w.call.text, w.call); G.sfx('crankDiesel', w.v.state.pos, .9, .95, 60); }
      if (w.ph === 'wait') continue; if (w.ph === 'out') { w.D.halt = true; if ((w.stop += dt) < 2.6) w.D.step(dt); continue; } w.D.cap = w.D.left() > 45 && !ahead2(G, w.v, 26) ? w.fast : w.cap; w.D.step(dt); const d = edge(G.obb(w.v), ...L_DUN) - .9; best = Math.min(best, d); if (d < 25) W.close = true;
      if (d < .9) { G.sfx('crash', w.v.state.pos, 1, .9, 30); G.fail('They got the dunny. And Dima'); }
    }
    if (n >= W.length) break;
  }
  G.star(0, !W.close); G.tags(); G.goal(null); yield 1.2; yield () => !G.talking(); G.line(L_PAPER.who, L_PAPER.text, L_PAPER); yield () => !G.talking(); yield .5;
}
// up he gets, and off home: round whatever's in his way, and he's gone once nobody's looking
function* leg(G, k) { const n = G.who(k); yield () => n.st === 'sy' || n.st === 'wander'; n.st = 'sy'; n.sy.solid = true; const x = n.pos.x, z = n.pos.z; G.walk(k, z > 44 ? [150, 120] : [205, -16], 5); yield () => over([n.pos.x, n.pos.z], [x, z]) > 24 && G.hidden(n.pos.x, n.pos.z); G.free(k); }

// Matt's rocket, standing on the pad. Nose up
function padReady(G) { const R = G.MT.R; G.MT.welded = true; R.ph = 'pad'; R.t = 0; R.target = null; R.fail = false; R.vel.set(0, 0, 0); R.q.identity(); R.pos.set(L_PAD[0], G.MT.padY + .17, L_PAD[1]); R.tr.set(L_PAD[0] - 1.9, G.h(L_PAD[0] - 2, L_PAD[1]), L_PAD[1] - .4); G.MT.launchGear.visible = true; return R; }
function* padSet(G) {
  const was = { welded: G.MT.welded, stage: G.MT.stage }; G.after = () => { Object.assign(G.MT, was); G.pad(false); }; G.pad(true); padReady(G); G.time(11.2); for (const k of ['crispin', 'bigsteve']) G.free(k);
  const q = face(L_BOX, L_PAD); G.put('matt', -12.3, -35.4, q, 'hips'); G.put('madman', -10.3, -36.8, q - .5); G.put('dima', -9.6, -39.2, q, 'arms'); yield .2;
}
function* launchPad(G, fresh) {
  if (fresh) yield* launchSet(G, true);
  else { yield* G.black(function* () { G.goal(null); G.hold(true); for (let i = 1; i < 6; i++) G.free('steve' + i); G.clear([[[178.4, 60.4], [182.8, 56.6], [184.4, 54.4]]], 4, true); G.put('crispin', 178.4, 60.4, PI * .8); G.put('bigsteve', 180.2, 61, PI * .85, 'puffed'); G.put('madman', 181.2, 56, -.5, 'hips'); G.me0(182.8, 56.6, -.6); yield .2; }); yield* play(G, [shot('at', [184.4, G.h(184, 54) + 1.9, 54.4], [179, G.h(179, 60) + 1.2, 60.2], { fov: 40 }), G => { G.pose('crispin', 'wild'); }, .3, L_BALL[0], shot('close', 'madman'), L_BALL[1]]); }
  yield* G.black(function* () { yield* padSet(G); G.me0(-12.6, -39.8, face(L_BOX, L_PAD), ''); if (!fresh) mess(G); yield .3; }); const y = G.h(...L_PAD);
  yield* play(G, [shot('at', [-.6, y + .45, -26.6], [-3.5, y + 1.5, -31.4], { to: [[-1.4, y + .5, -27.4], [-3.5, y + 2.7, -31.4]], secs: 4.5, fov: 50 }), 1, L_PLAN[0], G => { G.face('madman', 'matt'); G.face('matt', 'madman'); G.pose('matt', ''); }, shot('over', 'matt', 'madman'), L_PLAN[1], shot('close', 'matt'), L_PLAN[2], shot('close', 'madman', { side: -1 }), L_PLAN[3], shot('close', 'dima'), L_PLAN[4], shot('two', 'matt', 'madman'), .5, shot('close', 'matt', { side: -1 }), L_PLAN[5], G => { G.face('madman', 'dazza'); }, shot('close', 'madman'), L_PLAN[6], shot('close', 'dazza'), L_PLAN[7]]);
  G.meUp(); G.stand(-9.4, -40.6, -1.1); const near = () => G.in === 'foot' && G.near(...L_BOX, 2.4); G.goal('Hit the big red button', { to: L_BOX, r: 1.1, h: 1.4 }); G.line(L_RAIL.who, L_RAIL.text); yield G.btn('Big red button', near); G.sfx('beep', null, .8, .8); G.goal(null); yield* countdown(G);
}
function* countdown(G) {
  const y = G.h(...L_PAD), q = face(L_BOX, L_PAD), R = padReady(G); G.me0(-13.2, -39.2, q); G.face('matt', L_PAD); G.face('madman', L_PAD); G.face('dima', L_PAD); G.pose('dima', 'head');
  yield* play(G, [shot('at', [-6.4, y + .6, -27.6], [-3.5, y + 1.7, -31.4], { fov: 48 }), L_COUNT[0], shot('close', 'matt'), L_COUNT[1], shot('two', 'madman', 'dima'), L_COUNT[2], shot('close', 'dazza'), L_COUNT[3], shot('at', [-2.6, y + .5, -30], [-3.5, y + .55, -31.4], { fov: 40 }), L_COUNT[4], G => { R.ph = 'ign'; R.t = 0; G.shake(.4); }, L_COUNT[5], .3]);
}
/* You're looking out of its nose. It goes where it's pointed at 47 metres a second, it wanders in the wind, and it droops a bit if you
   let it. It doesn't like the ground either: down low it lifts its nose a bit
   by itself. And it's easier the more goes you've had. */
function* flight(G, go) {
  const T = G.T, R = G.MT.R, p = R.pos, B = G.GOLF.place.ball.getWorldPosition(new T.Vector3()), r = PL.BALL.r, dir = Math.atan2(B.x - L_PAD[0], B.z - L_PAD[1]), f = new T.Vector3(), up = new T.Vector3(0, 1, 0), q = new T.Quaternion(), eye = new T.Vector3(), at = new T.Vector3(), y0 = G.h(...L_PAD); let yaw = dir + .5, pitch = 1.5, v = 4, t = 0, roll = 0, fuel = 1, ry = 0, rp = 0, near = 1e9;
  R.ph = 'boost'; R.t = 0; G.sfx('g_rocket', p, 1, .8, 90); G.shake(.8); G.hold(true); const nose = () => { f.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); R.q.copy(q.setFromUnitVectors(up, f)); }, move = dt => { t += dt; R.t = Math.min(t, 2.4); v += ((fuel > 0 ? 47 : 30) - v) * Math.min(1, dt * 1.1); nose(); p.addScaledVector(f, v * dt); R.vel.copy(f).multiplyScalar(v); };
  // off she goes, watched from the ground
  G.cam(() => { eye.set(-12.8, y0 + 1.3, -26.5); at.lerpVectors(at.set(L_PAD[0], y0 + 1.6, L_PAD[1]), p, .92); G.eye(eye, at, 46); }); const watch = G.line(L_UP.who, L_UP.text); while (t < 2.1) { const dt = yield* tick(); if (t > .8) pitch += (.42 - pitch) * dt * 1.4; move(dt); }
  // and now you've got it
  G.goal('Hit the golf ball', { small: () => Math.round(p.distanceTo(B)).toLocaleString('en-AU') + ' m', bar: ['Fuel used', () => 1 - fuel], hold: true }); G.tags([() => [B.x, B.y + r + 1.5, B.z]]); G.nose(true); if (!go) G.toast('You’re steering! Up is up', 4); let said = 0; pitch = .3;
  G.cam(() => { eye.copy(p).addScaledVector(f, 3.4); at.copy(eye).add(f); G.eye(eye, at, 58, roll); });
  try {
    for (;;) {
      const dt = yield* tick(); if (!dt) continue; const d = p.distanceTo(B), help = clamp(1 - d / (520 + go * 320), 0, 1) * (.35 + go * .4), low = clamp(1 - (p.y - G.h(p.x, p.z)) / 26, 0, 1), wx = Math.sin(t * .83) * .075 + Math.sin(t * 1.9 + 1) * .045, wy = Math.sin(t * 1.21 + 2) * .045 - .02 + (pitch < .02 && d > 90 ? low * (.3 + go * .2) : 0); fuel = Math.max(0, fuel - dt / 46);
      ry += (-G.raw.x * .62 - ry) * Math.min(1, dt * 5); rp += (G.raw.y * .5 - rp) * Math.min(1, dt * 5); const ey = wrap(Math.atan2(B.x - p.x, B.z - p.z) - yaw), ep = Math.atan2(B.y - p.y, Math.hypot(B.x - p.x, B.z - p.z)) - pitch; yaw += (ry + wx + (Math.abs(ey) < .5 ? clamp(ey * 1.4, -.5, .5) * help : 0)) * dt; pitch = clamp(pitch + (rp + wy + (fuel ? 0 : -.45) + (Math.abs(ep) < .4 ? clamp(ep * 1.4, -.4, .4) * help : 0)) * dt, -.9, .9); roll += (ry * .8 - roll) * Math.min(1, dt * 4); move(dt);
      if (said < L_AIR.length && !G.talking() && (said === 0 ? t > 3.4 : said === 1 ? d < 900 : d < 420)) { const l = L_AIR[said++]; G.line(l.who, l.text); }
      if (d < r + 1.6) return true; if (p.y < G.h(p.x, p.z) + .5) return false; if (d > near + 90 && near < 160 && !fuel) return false; near = Math.min(near, d); if (p.y > 260) pitch -= dt * .8;
    }
  } finally { G.nose(false); G.cam(null); G.goal(null); G.tags(); }
}
function* launchFly(G, fresh) {
  if (fresh) { yield* launchSet(G, true); yield* G.black(function* () { yield* padSet(G); G.me0(-13.2, -39.2, face(L_BOX, L_PAD)); yield .3; }); } const R = G.MT.R; let go = 0;
  while (!(yield* flight(G, go))) { G.boom(R.pos.x, R.pos.y + .3, R.pos.z, 4); R.ph = 'crash'; G.shake(.7); G.pop('Missed!', 'bad'); G.hush(); const l = L_MISS[go % 3], m = L_SPARE[go % 3], at = R.pos.clone(), e = at.clone().add({ x: 16, y: 7, z: -14 }); go++; e.y = Math.max(e.y, G.h(e.x, e.z) + 3); G.cam(() => G.eye(e, at, 46)); yield .5; G.line(l.who, l.text); yield () => !G.talking(); yield* G.black(function* () { G.cam(null); padReady(G); yield .3; }); G.line(m.who, m.text); yield 1; }
  G.star(1, !go); G.go = go;
}

/* The ball's had it. Off the tee, round the sky, and down on top of the bloke who owns it. */
function* launchPop(G) {
  const T = G.T, P = G.GOLF.place, R = G.MT.R, B = P.ball.getWorldPosition(new T.Vector3()), skin = G.prop(new T.Mesh(P.ball.geometry, P.ball.material)), yard = [178.4, 60.4], y = G.h(...yard); skin.userData.keep = true; skin.visible = false; let t = 0, fly = null; const run = G.also((function* () { for (;;) { const dt = yield* tick(); t += dt; fly?.(dt); } })());
  const whizz = () => { R.ph = 'crash'; P.pop(true); skin.visible = true; t = 0; G.sfx('g_shotgun', null, .8, 1.6); G.sySfx('pop', null, 1); G.sySfx('rasp', null, 1); G.shake(.4); fly = () => { const k = Math.max(.4, 1 - t * .16), a = t * (3.4 + t * .7), w = 6 + t * 7; skin.position.set(B.x - Math.sin(a) * w, B.y + 4 + t * 7 + Math.sin(t * 6.1) * 3, B.z - Math.cos(a) * w + w); const s = 1 + Math.sin(t * 31) * .12; skin.scale.set(k * s, k / s, k * s); skin.rotation.set(t * 7, t * 5, a); }; };
  // over the yard, sinking, right on top of him
  const home = () => { t = 0; G.sySfx('rasp', null, .8); fly = () => { const u = Math.min(1, t / 2.6), a = u * 9 + 1, w = 26 * (1 - u) ** 1.2; skin.position.set(yard[0] + Math.sin(a) * w, y + 1.6 + 26 * (1 - u) ** 1.5 + Math.sin(t * 9) * (1 - u), yard[1] + Math.cos(a) * w); const s = 1 + Math.sin(t * 34) * .13, k = .38 - u * .06; skin.scale.set(k * s, k / s, k * s); skin.rotation.set(t * 8, t * 6, a); }; }, rag = G.prop(PL.drape()); rag.position.set(yard[0], y, yard[1]); rag.visible = false;
  yield* G.black(function* () { G.goal(null); G.hold(true); G.put('crispin', ...yard, .5); G.put('bigsteve', 180.4, 61.2, .45, 'clip'); list(G); const q = G.GOLF.place; for (const k of ['matt', 'madman', 'dima']) G.pose(k, ''); R.ph = 'boost'; yield .2; });
  // the last hundred metres, from where it's going
  const from = B.clone().add({ x: -52, y: 26, z: -86 }), n = B.clone().sub(from).normalize(); G.MT.R.q.setFromUnitVectors(new T.Vector3(0, 1, 0), n); R.pos.copy(from); fly = () => { R.pos.copy(from).addScaledVector(n, Math.min(t, 2) * 53); };
  yield* play(G, [G => { t = 0; }, shot('at', G3(58, 20, 1.6), G3(36, 41, 10.5), { fov: 50 }), 1.72, G => whizz(), 2.4, shot('at', G3(44, 60, 2), G3(36, 41, 13), { to: [G3(44, 60, 2), G3(39, 36, 34)], secs: 2.2, fov: 58 }), 2,
    shot('two', 'crispin', 'bigsteve'), G => { fly = null; skin.visible = false; G.pose('crispin', 'head'); }, L_POP[0], G => { G.pose('matt', 'cheer'); G.pose('madman', 'cheer'); }, shot('group', ['matt', 'madman', 'dima'], { tall: 2.4 }), L_POP[1], G => { G.pose('crispin', ''); G.face('crispin', 'bigsteve'); }, shot('close', 'bigsteve'), L_POP[2], G => { skin.visible = true; home(); }, shot('at', [186.4, y + 1.2, 54.6], [180, y + 5.4, 60.6], { to: [[186.2, y + 1.3, 54.8], [179, y + 1.6, 60.6]], secs: 2.4, fov: 56 }), L_POP[3], function* () { yield () => t > 2.55 || G.skipped(); }, G => { fly = null; skin.visible = false; rag.visible = true; G.who('crispin').root.visible = false; G.who('crispin').sy.out = false; G.sySfx('flop', null, 1); G.twSfx('para', null, .8, .8, 20); G.dust(yard[0], y + .3, yard[1], 14, 1.4); G.shake(.3); t = 0; fly = () => { rag.scale.set(1, 1 + Math.sin(t * 13) * .035 * (t > 1.4 ? 1 : .3), 1); rag.rotation.y = Math.sin(t * 5) * .02; }; }, .9, L_UNDER[0], shot('at', [181.8, y + 1.5, 56.6], [178.4, y + 1, 60.4], { fov: 46 }), L_UNDER[1]]);
  run?.stop?.(); fly = null; G.rag = rag; G.who('crispin').root.visible = true; G.who('crispin').sy.out = true; skin.visible = false; P.pop(true);
}
const L_WAY = [[176.6, 63.4], [168, 73], [152, 81], [139, 96], [135, 118], [133, 142], [131.5, 166]];
function* launchChase(G, fresh) {
  if (fresh) { yield* launchSet(G, true); G.time(11.5); G.GOLF.place.pop(true); const r = G.rag = G.prop(PL.drape()); r.position.set(178.4, G.h(178.4, 60.4), 60.4); } else yield* launchPop(G); G.dead = 'Run over by a golf buggy'; let w, club;
  const L = [0]; for (let i = 1; i < L_WAY.length; i++) L[i] = L[i - 1] + over(L_WAY[i - 1], L_WAY[i]); const at = d => { let i = 1; while (i < L.length - 1 && L[i] < d) i++; const k = clamp((d - L[i - 1]) / (L[i] - L[i - 1]), 0, 1), a = L_WAY[i - 1], b = L_WAY[i]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, face(a, b)]; };
  yield* G.black(function* () { G.pad(false); G.rag.scale.set(1, .22, 1); for (const k of ['matt', 'dima', 'steve1', 'steve6']) G.free(k); w = G.bugs(1)[0]; const [x, z, q] = at(0); w.st.pos.set(x, G.h(x, z), z); w.st.yaw = w.root.rotation.y = q; G.put('bigsteve', 181.2, 62, -2.4); G.seat('crispin', w.v, -1); G.pose('crispin', 'up'); G.who('crispin').sy.solid = true; club = G.prop(new FP.Kit().tube(.01, .95, 0xc9ced3, 0, .42, 0, 0, 0, 0, 6).box(.05, .07, .12, 0x9aa1a8, 0, .9, .05).mesh()); G.give('crispin', 'L', [shake, G.who('crispin').sy], club); G.meUp(); G.stand(184.6, 57.4, -1); G.put('madman', 186.4, 59.3, -1.1, 'hips'); yield .3; });
  yield* play(G, [shot('at', [at(5)[0] + .4, G.h(172, 68) + 1.25, at(5)[1] + 1.4], [w.st.pos.x, w.st.pos.y + 1.25, w.st.pos.z], { fov: 38 }), .3, L_ALIVE, G => { G.sfx('beep', w.st.pos, .7, 1.4, 14); }, .35]);
  let n = 0, d = 0, v = 0, sp = 2.2, by = 0, told = 0, late = false, zoom = 0, flat = 0, dead = false, got = false; const near = () => over([G.me.x, G.me.z], [w.st.pos.x, w.st.pos.z]), hat = G.own('crispin').hat; G.goal('Catch Crispin', { right: () => Math.round(near()) + ' m' }); G.tags([() => [w.st.pos.x, w.st.pos.y + 2.2, w.st.pos.z]]); G.music(true);
  G.also((function* () { while (!got) { yield G.btn(n < 2 ? 'Grab him' : 'Pull him out', () => G.in === 'foot' && !G.fell && near() < 2.5 && (n ? n < 2 && zoom <= 0 || dead : told)); G.sfx('m_swish', w.st.pos, .9, 1, 10); G.shake(.15); G.hush(); n++; if (n === 1) { club.visible = false; G.pose('crispin', ''); G.pop('Got his club!', 'good'); G.line(L_CLUB.who, L_CLUB.text); sp = 3.6; zoom = 2.8; } else if (n === 2) { if (hat) hat.visible = false; G.pop('Got his hat!', 'good'); G.line(L_HAT.who, L_HAT.text); sp = 4; zoom = 3.4; } else got = true; yield .8; } })());
  while (!got) {
    const dt = yield* tick(); zoom -= dt; v += ((dead ? 0 : zoom > 0 ? 8.4 : sp) - v) * Math.min(1, dt * (zoom > 0 ? 2.6 : 1.4)); d += v * dt;      // (it finds a bit more when he's had a fright)
     const [x, z, q] = at(d); w.st.pos.set(x, G.h(x, z), z); w.st.v = v; w.st.yaw += wrap(q - w.st.yaw) * Math.min(1, dt * 2); w.root.rotation.y = w.st.yaw; w.root.rotation.x = Math.sin(G.t * 21) * .006 * v / 3;
    by = near() < 3 ? by + dt : 0; if (by > 1.3 && !told) { told = 1; G.hush(); G.line(L_SLOW.who, L_SLOW.text); } if (!late && !G.talking() && (n === 1 && zoom < 0 || d > 40)) { late = true; const l = L_RUN[n ? 1 : 0]; G.line(l.who, l.text); }
    if (n >= 2 && !dead && ((flat += dt) > 6.5 || d > L.at(-1) - 12)) { dead = true; G.sfx('beep', w.st.pos, .8, .7, 20); G.hush(); G.line(L_FLATB.who, L_FLATB.text); G.goal('Pull him out', { right: () => Math.round(near()) + ' m' }); }
    if (d > L.at(-1) - 1 && !dead) G.fail('He got away. At eight kilometres an hour');
  }
  G.goal(null); G.tags(); G.hold(true); G.music(false); G.pop('Gotcha!', 'good'); G.eject('crispin', 1.6, 3, -1.8); yield 1.5;
}
function* launchEnd(G, fresh) {
  if (fresh) yield* launchSet(G, true); let car, wheel;
  yield* G.black(function* () {
    G.goal(null); G.time(12); G.pad(false); G.GOLF.place.pop(true); G.bugs(0); G.free('bigsteve'); const y = G.h(188, 47); car = G.car('patrol', 194.4, 53.6, -2.5); G.home('dirtbike'); if (G.rag) G.rag.visible = false; const r = G.prop(PL.drape(7, 1.1)); r.position.set(186, G.h(186, 58), 58.6);
    G.put('crispin', 188.6, 46.8, PI, 'head'); const c = G.who('crispin'); if (c.P.hat) c.P.hat.visible = false; G.put('reid', 187.3, 48.1, 2.9, 'hips'); G.put('nguyen', 190, 48, -2.8); G.me0(188.3, 43.6, .05); G.put('madman', 186.3, 43.3, .5); G.put('dima', 190.3, 43.1, -.4, 'arms'); G.put('matt', 191.8, 44.4, -.9); G.put('lilsteve', 214, 40, -HP); G.pose('crispin', ''); wheel = G.prop(new G.T.Mesh(new G.T.TorusGeometry(.62, .24, 12, 26), new G.T.MeshLambertMaterial({ color: 0x1d1d1f }))); const hub = new FP.Kit().tube(.4, .16, 0xe2b52a, 0, 0, 0, HP, 0, 0, 18).mesh(); wheel.add(hub); G.who('lilsteve').root.add(wheel); wheel.position.set(0, 2.92, .06); wheel.rotation.x = .3; yield .4;
  });
  G.also((function* () { for (;;) { const dt = yield* tick(); G.smoke(G.VEH.tractor, dt * .6, 1.8); G.smoke(G.VEH.dozer, dt * .5, 1.8); } })()); const h = G.h(188, 45), look = k => G => { for (const w of ['madman', 'dima', 'matt', 'reid', 'nguyen', 'crispin']) if (w !== k) G.mind(w, k); };
  yield* play(G, [shot('at', [183.2, h + 1.9, 40.6], [189, h + 1.15, 47.5], { to: [[184, h + 1.7, 41.4], [188.8, h + 1.15, 47]], secs: 4, fov: 46 }), .7, G => { G.pose('crispin', 'point'); look('crispin')(G); }, L_END[0], look('dazza'), shot('group', ['madman', 'dima', 'matt'], { from: 0, tall: 2.3 }), .9, shot('close', 'dazza'), L_END[1], L_END[2], shot('close', 'crispin', { side: -1 }), G => { G.pose('crispin', ''); }, .6, shot('close', 'dazza', { side: -1 }), L_END[3], shot('two', 'crispin', 'reid'), .8, shot('close', 'madman'), L_END[4], shot('close', 'dima'), G => { G.pose('dima', 'head'); }, L_END[5], shot('close', 'reid'), L_END[6], shot('close', 'nguyen'), L_END[7],
    must(G => { G.pose('dima', ''); G.put('lilsteve', 200, 44.5, -HP, 'haul'); G.walk('lilsteve', [193.6, 44.6], 1.5, { thru: true, pose: 'haul' }); G.face('lilsteve', 'madman'); for (const k of ['madman', 'dima', 'matt']) { G.mind(k, 'lilsteve'); G.face(k, 'lilsteve'); } }), shot('at', [190.9, h + 1.35, 47.4], [195.2, h + 1.75, 44.3], { to: [[190.9, h + 1.35, 47.2], [193.8, h + 1.75, 44.5]], secs: 2.4, fov: 50 }), 1.6, L_JOB[0], shot('close', 'madman', { side: -1 }), L_JOB[1], shot('at', [190.4, h + 1.5, 47], [193.6, h + 2.3, 44.6], { to: [[190.7, h + 1.5, 46.8], [193.6, h + 2.3, 44.6]], secs: 3, fov: 54 }), L_JOB[2], shot('close', 'dima'), L_JOB[3],
    G => { G.twSfx('buzz', null, .8, 1, 20); }, .9, G => { G.pose('dazza', 'phone'); }, shot('close', 'dazza'), L_BOSS[0], shot('at', [203, h + 6.4, 39], [187.5, h + .8, 51], { to: [[205, h + 8.4, 37], [186.5, h + .6, 53]], secs: 3.4, fov: 52 }), 1.6, shot('close', 'dazza'), L_BOSS[1], L_BOSS[2], G => { G.sySfx('clang', null, .9); G.sfx('tin2', null, .9, .7); if (G.flag) { G.flag.rotation.z = -1.35; } }, .7, L_BOSS[3], shot('close', 'dazza', { side: -1 }), L_BOSS[4], L_BOSS[5]]);
  // and in the cells
  yield* G.black(function* () { G.meUp(); for (const k of ['madman', 'dima', 'matt', 'reid', 'nguyen', 'lilsteve']) G.free(k); G.time(18.95); G.stand(...G.townPoint(258, -10), 0); yield G.town(); const [x, z, q] = G.tspot([277.7, -24.4, 0, 1]); G.put('crispin', x, z, q, 'phone'); G.mind('crispin', null); G.lamp(T3(G, 278.6, -22.4, 2.3), 5); yield .5; });
  yield* play(G, [shot('at', T3(G, 277.7, -14.6, 2.1), T3(G, 277.7, -24.4, 1.75), { to: [T3(G, 277.7, -18, 1.8), T3(G, 277.7, -24.4, 1.5)], secs: 6.5, fov: 40 }), .8, L_MUM[0], L_MUM[1], shot('close', 'crispin'), L_MUM[2], L_MUM[3], L_MUM[4], shot('close', 'crispin', { side: -1 }), L_MUM[5], L_MUM[6], shot('close', 'crispin', { turn: .1 }), L_MUM[7]]);
  G.bill('One rocket' + (G.go ? ' (and ' + G.go + ' more)' : ''), 1900 * (1 + (G.go || 0))); G.bill('Dunny paper, 48 pack', 24); G.bill('One genuine panama hat', 380);
}

export const ACTS = { piece: [pieceOpen, pieceChase, pieceEnd], cake: [cakeOpen, cakeDrive, cakeEnd], eye: [eyeOpen, eyeFly, eyeEnd], royal: [royalOpen, royalFight, royalPie, royalEnd], valet: [valetOpen, valetDrive, valetCars, valetBugs, valetEnd], launch: [launchOpen, launchDunny, launchPad, launchFly, launchChase, launchEnd] };
