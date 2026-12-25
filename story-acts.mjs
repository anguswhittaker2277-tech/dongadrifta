// What happens in the story: who's in it, everything they say, and the missions one stage after another. Only fetched when you start
// one. A stage is a generator that's given G, which is everything THE STORY in index.html can do for it (see syHost there), and
// waits by yielding (see Run in story.mjs). fresh: you're starting here, after a fail, so it has to put everything in place itself.
//
// Forward is (sin yaw, cos yaw) and somebody's left is (cos yaw, -sin yaw), like everywhere else in the yard.
import { voice, shot, must, play, chat, Quips } from './story.mjs?v=1';
import * as PL from './story-place.mjs?v=1';
import * as FP from './fun-props.mjs?v=2';

const phone = who => (text, o) => voice(who)(text, { phone: true, ...o });
const boss = phone('boss'), dazza = voice('dazza'), madman = voice('madman'), jaxon = voice('jaxon'), brayden = voice('brayden');
const PI = Math.PI, HP = PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ahead = (p, yaw, f, l = 0) => [p[0] + Math.sin(yaw) * f + Math.cos(yaw) * l, p[1] + Math.cos(yaw) * f - Math.sin(yaw) * l], face = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const over = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/* ---------- who's only in the story ---------- */
// An earpiece and a curly wire for the Steves. A white suit's lapels, a cravat and a panama for him. (P: their joints, see buildFarmer)
const bits = (T, par, list) => { const k = new FP.Kit(); list(k); const m = k.mesh(false); par.add(m); return m; };
const wire = (T, P) => bits(T, P.head, k => { k.ball(.022, 0xe9e2d0, -.128, .02, .01, 1, 1, 1, 8); for (let i = 0; i < 7; i++) k.ball(.0085, 0xe9e2d0, -.13 - Math.sin(i * 1.9) * .008, -.01 - i * .021, -.025 - i * .009, 1, 1, 1, 6); });
const suit = (T, P) => {
  const W = 0xe9e4d6, D = 0xcfc8b4, TEAL = 0x2f7f77;
  // a cravat down the V of it, the lapels either side, two buttons, a hanky, and the skirt of the jacket
  bits(T, P.torso, k => { k.box(.13, .1, .016, 0xdfe9f2, 0, .37, .164, -.22).box(.09, .1, .016, 0xdfe9f2, 0, .3, .178, -.06).box(.04, .1, .012, 0xdfe9f2, 0, .22, .18).box(.058, .2, .02, TEAL, 0, .335, .178, -.13).ball(.036, TEAL, 0, .432, .146, 1.2, .85, .75, 10); for (const s of [-1, 1]) k.box(.062, .17, .016, W, s * .083, .365, .178, -.17, s * .12, s * .16).box(.05, .16, .016, W, s * .045, .225, .188, 0, s * .06, s * .27).box(.045, .05, .018, D, s * .112, .418, .16, -.3, s * .2, s * .5).box(.1, .013, .012, D, s * .1, .06, .178, 0, s * .25); k.box(.006, .2, .008, D, 0, .06, .181); for (const y of [.13, .05]) k.ball(.013, 0xa98a52, .014, y, .184, 1, 1, .5, 8); k.box(.052, .036, .012, TEAL, .118, .3, .189, -.05, .3).box(.03, .03, .01, 0xf6f2e6, .116, .322, .188, -.05, .3, .7); });
  const skirt = bits(T, P.torso, k => k.tube(.212, .17, 0xf4f1e7, 0, -.07, 0, 0, 0, 0, 24, .186)); skirt.scale.z = .92;
  P.hat.clear(); bits(T, P.hat, k => k.tube(.275, .014, 0xf3e9cd, 0, .315, .012, -.04, 0, 0, 28).tube(.182, .042, 0x23262b, 0, .342, .01, 0, 0, 0, 22, .178).tube(.176, .1, 0xf3e9cd, 0, .405, .01, 0, 0, 0, 22, .148).ball(.148, 0xf3e9cd, 0, .452, .01, 1, .22, 1, 16).box(.035, .02, .2, 0xe0d4b3, 0, .482, .01));
};
const BLACK = { top: 0x1b1d21, legs: 0x202327, shoe: 0x121315 }, steveOf = (look, size = 1) => ({ name: 'Steve', size, paint: BLACK, extra: wire, look: { m: .5, w: .5, skin: 1, hair: 'crop', hc: 1, hat: 'cap', hatc: 1, shirt: 'tee', sc: 4, legs: 'long', lc: 2, shoes: 'boots', shc: 1, gl: 'sunnies', fh: 0, ...look } });
export const PEOPLE = {
  crispin: { name: 'Crispin', paint: { top: 0xf4f1e7, legs: 0xf1ede1, shoe: 0xb07a43, sleeve: .97 }, extra: suit, look: { h: .72, w: .3, m: .05, skin: 0, hair: 'crop', hc: 4, hat: 'akubra', shirt: 'drill', sc: 5, legs: 'long', lc: 4, shoes: 'boots', shc: 2, gl: 'none', fh: 2 } },
  bigsteve: steveOf({ h: .12, w: .35, m: .3, hair: 'buzz', hc: 2, hat: 'none', fh: 1 }, .84), lilsteve: steveOf({ h: 1, w: 1, m: .9, skin: 2, hair: 'bald', hat: 'none', gl: 'none' }, 1.22),
  steve1: steveOf({ h: .55, skin: 0, hc: 3, fh: 3 }), steve2: steveOf({ h: .7, w: .4, skin: 3, hc: 2 }), steve3: steveOf({ h: .4, w: .7, m: .7, skin: 1, hair: 'mullet', hc: 1 }), steve4: steveOf({ h: .62, w: .6, skin: 4, hc: 2, hair: 'buzz', hat: 'none' }), steve5: steveOf({ h: .5, w: .3, m: .2, skin: 0, hc: 0, fh: 2 }), steve6: steveOf({ h: .8, w: .5, skin: 2, hc: 4 }),
};
export const POSES = {
  welcome: Q => { Object.assign(Q, { shLx: -.5, shRx: -.5, shLz: 1.05, shRz: -1.05, elL: -.5, elR: -.5, headX: -.08, torsoX: -.06 }); return [.5, -.5]; },
  // a pen, held out for you to take
  pen: (Q, t) => { Object.assign(Q, { shRx: -1.28, shRz: -.08, elR: -.3 + Math.sin(t * 2.2) * .03, shLx: .28, shLz: .1, elL: -1.3 }); return [.9, .12]; },
  // behind somebody's car, with your back into it
  shove: (Q, t) => { Object.assign(Q, { torsoX: .55, shLx: -1.75, shRx: -1.75, shLz: .1, shRz: -.1, elL: -.25, elR: -.25, headX: -.3 }); return [0, 0]; },
};
const SHOVE = { torsoX: .5, shLx: -1.7, shRx: -1.7, elL: -.25, elR: -.25, headX: -.25 };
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
  const [tx, tz] = P_TANK; G.put('madman', 158, 47.6, HP); G.put('jaxon', 42.6, -.9, HP, 'arms'); G.put('brayden', ...ahead(P_CAR, P_CAR[2], -1.9, 1.2), .8, 'clip'); yield .2;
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
  G.locked = true; const D = G.driver('bomb', R, { cap: 12, tough: .3 }), cans = []; let left = 6, got = 0, far = 0, over_ = false; const me = () => G.S.pos, gap = () => Math.hypot(me().x - st().x, me().z - st().z);
  const beam = new T.MeshBasicMaterial({ color: 0xffcb48, transparent: true, opacity: .34, depthWrite: false, fog: false, side: T.DoubleSide });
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
    if (!over_ && (D.rams >= P_NEED || D.at > 0 && st().z > P_SEAL + 210 || D.left() < 30)) { over_ = true; if (st().z < P_SEAL) G.star(1); D.halt = true; G.tags(); G.goal(D.rams >= P_NEED ? 'They’re done!' : 'It’s conking out!', { hold: true }); if (D.rams < P_NEED) G.also((function* () { yield () => !G.talking(); for (const l of P_CONK) { G.line(l.who, l.text, l); yield () => !G.talking(); } })()); }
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
  const T = G.T, root = G.prop(new T.Group()), v = G.VEH.ute; v.model.body.add(root); root.position.set(0, 1.07, -.66); const ICE = 0xf49ab5, GOLD = 0xe3b03f, CREAM = [0xfbf0da, 0xffffff, 0xfbf0da, 0xffffff], paint = new T.MeshLambertMaterial({ vertexColors: true });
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
/* What there is on the way. Holes in the road, each with a witch's hat stood in it: [how far along, how far left of the blue line, how big
   across]. A wheel in one shakes the cake; the quicker you're going, the worse. */
const C_HOLES = [[985, .1, .72], [1050, -1.1, .62], [1054, 1.3, .55], [1112, -3.9, .75], [1120, -.1, .72], [1190, .9, .6], [1195, -.9, .6], [1980, .2, .75], [2030, -3.8, .8], [2042, -.8, .6], [2090, .9, .6], [3330, 1.5, .8], [3337, -1.5, .72], [3410, .1, .8], [3480, -2.3, .7], [3487, 2.5, .7], [3565, .9, .7], [3571, -.9, .7], [3690, 0, .9], [3760, 2.1, .7], [3766, -2, .7], [3850, .3, .8], [3945, -.9, .7], [3952, 1.3, .7], [4060, .2, .8]];
const C_HOLE = [madman('Mind that hole. Council’s put a witch’s hat in it.', { gap: .1 }), madman('That’s what they call fixed.')], C_BUMP = new Quips([madman('That was a hole!'), madman('It had a hat on it! It had a HAT on it!'), madman('You missed one. Want to go back?'), madman('Me teeth! And me cake!')], 5);
const C_TRUCK = [madman('Truck. Big truck. Hold the cake.', { gap: .1 }), madman('I can’t hold the cake!')], C_PHEW = madman('…I just saw me whole life. There was a lot of fencing in it.');
const C_MAG = madman('Magpie! There’s a magpie after the cake! Give it the horn!'), C_PECK = new Quips([madman('It’s pecking the top off!'), madman('It’s got the icing! Horn!'), madman('Oi! That’s catering!')], 3.5), C_SHOO = madman('And stay out!'), C_FED = madman('It’s had enough. Lucky it doesn’t like marzipan.');
function roadHoles(G, W, cake) {
  const T = G.T, k = new FP.Kit(), rand = i => Math.abs(Math.sin(i * 127.1) * 43758.5) % 1; const L = C_HOLES.map(([d, l, r], n) => { const [x, z, dx, dz] = W.spot(d), p = [x + dz * l, z - dx * l], h = G.h(...p); for (const [m, c, up] of [[1.3, 0x77706a, .012], [1, 0x151417, .02]]) k.add(new T.CircleGeometry(r * m, 13), c, p[0], h + up, p[1], -PI / 2, 0, rand(n) * 3, 1, .74 + rand(n + 9) * .3); for (let i = 0; i < 7; i++) { const a = rand(n * 7 + i) * 2 * PI, q = r * (1.1 + rand(i + n) * .6), s = .03 + rand(i * 3 + n) * .06; k.box(s, s, s, 0x5b5650, p[0] + Math.cos(a) * q, h + s / 2, p[1] + Math.sin(a) * q, 0, a); } return { x: p[0], z: p[1], y: h, r, w: [0, 0, 0, 0], hat: null }; });
  const hole = G.prop(k.mesh(false, new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, depthWrite: false }))); hole.renderOrder = 2;
  const c = new FP.Kit().box(.42, .035, .42, 0x1b1c1f, 0, .018, 0).tube(.155, .62, 0xff6a1f, 0, .34, 0, 0, 0, 0, 14, .035).tube(.112, .13, 0xf3f1ea, 0, .37, 0, 0, 0, 0, 14, .088).mesh(true), hats = G.prop(new T.InstancedMesh(c.geometry, c.material, L.length)), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(1.25, 1.25, 1.25); hats.frustumCulled = false; hats.castShadow = true;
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
    const dt = yield* tick(); t += dt; all += dt; if (ph === 'wait') { to.set(Math.sin(all * 1.4) * 2.6, 4.6 + Math.sin(all * 2.3) * .4, -5.5); if (t > 2.4) { ph = 'dive'; t = 0; G.cry(b.pos, 'fa_mag1', .8, 1.15, 20); } } else if (ph === 'dive') { const top = cake.top(); if (!top) { ph = 'off'; t = 0; continue; } w.copy(top).sub(S.pos); const y = S.yaw; to.set(w.x * Math.cos(y) - w.z * Math.sin(y), w.y, w.x * Math.sin(y) + w.z * Math.cos(y)); if (P.distanceTo(to) < .45) { pecks++; cake.nudge(1.15 / (.25 + .22 * (cake.n - 1)), Math.sin(all * 7) > 0 ? 1 : -1, cake.n - 1); G.cry(b.pos, 'fa_clack', 1, 1, 12); C_PECK.say(G, G.t); ph = 'up'; t = 0; } } else if (ph === 'up') { to.set(Math.sin(all * 1.4) * 3, 6, -6); if (t > 1) { ph = 'wait'; t = 0; } } else to.set(b.pos.x > S.pos.x ? 16 : -16, 12, -20);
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
  G.also((function* () { yield () => Math.hypot(st().x - 1002, st().z - 2587) < 420; const R = [[979, 2667], [1002, 2587], [1046, 2466], [1085, 2380]].map(([x, z], i, A) => { const a = A[Math.max(0, i - 1)], b = A[Math.min(3, i + 1)], q = Math.atan2(b[0] - a[0], b[1] - a[1]); return ahead([x, z], q, 0, 4.7); }), y = face(R[0], R[1]), from = ahead(R[0], y, 26); G.car('bomb', ...from, y); const c = G.VEH.bomb, D = G.driver('bomb', R, { cap: .8 }); c.model.boot.rotation.x = -.62; G.put('jaxon', ...ahead(from, y, -1.75, .45), y); G.put('brayden', ...ahead(from, y, -1.75, -.45), y); for (const w of ['jaxon', 'brayden']) G.who(w).sy.carry = SHOVE;
    for (;;) { const dt = yield* tick(); D.step(dt); const p = [c.state.pos.x, c.state.pos.z], q = c.state.yaw; for (const [w, l] of [['jaxon', .45], ['brayden', -.45]]) G.walk(w, ahead(p, q, -1.5, l), .85, { thru: true }); const d = G.near(...p, 60); if (d && !seen) { seen = true; G.also((function* () { yield () => !G.talking(); for (const l of C_PUSH) { G.line(l.who, l.text, l); yield () => !G.talking(); yield l.gap || 0; } })()); } if (seen && !G.near(...p, 320)) break; } G.free('jaxon'); G.free('brayden'); })());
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
  yield* G.black(function* () { G.out(); G.car('ute', ...PL.spot(41.6, 2.6), IN); G.me0(...PL.spot(43.6, -1.5), IN); G.put('madman', ...PL.spot(43.2, -.1), IN + .1, 'hips'); G.put('bigsteve', ...PL.spot(46.1, -1.15), OUT, 'clip'); G.put('lilsteve', ...PL.spot(47, .75), OUT); G.put('crispin', ...PL.spot(50.2, -4.2), OUT); const b = new FP.Kit().box(.22, .3, .014, 0xb98a55, 0, 0, 0).box(.19, .26, .006, 0xffffff, 0, -.01, .01).mesh(); G.own('bigsteve').elL.add(G.prop(b)); b.position.set(.02, -.34, .1); b.rotation.set(-.9, 0, .2);
    const pen = G.pen = new FP.Kit().tube(.009, .15, 0xe3b03f, 0, 0, 0, 0, 0, 0, 8).tube(.0095, .05, 0x1c1d21, 0, .05, 0, 0, 0, 0, 8).mesh(); G.own('crispin').can.add(G.prop(pen)); pen.visible = false; pen.rotation.x = PI / 2; yield .3; });
  G.also((function* () { for (;;) { const dt = yield* tick(); cake.step(dt, true); cake.splat(dt); } })());
  yield* play(G, [shot('at', G3(30, -8.5, 3.4), G3(47, 0, 1.6), { to: [G3(36.5, -6.6, 2.1), G3(47, -.2, 1.4)], secs: 5, fov: 42 }), 1.7, shot('over', 'dazza', 'bigsteve'), C_LIST[0], shot('close', 'dazza'), C_LIST[1], shot('close', 'bigsteve'), C_LIST[2], shot('close', 'madman'), C_LIST[3], shot('close', 'lilsteve'), C_LIST[4], shot('group', ['bigsteve', 'lilsteve'], { tall: 1.7, turn: .1, up: .1 }), C_LIST[5], shot('close', 'madman', { side: -1 }), C_LIST[6],
    must(G => { G.walk('crispin', PL.spot(46.3, -2.9), 1.5); }), shot('at', G3(49.2, -3.4, .7), G3(54, 0, 3.6), { to: [G3(44.6, -4.6, 1.5), G3(47.6, -2.9, 1.75)], secs: 2.6, fov: 48 }), .5, C_HIM[0], G => { G.face('crispin', OUT); }, shot('close', 'crispin'), C_HIM[1], G => { G.pose('crispin', 'welcome'); }, shot('at', G3(42.4, -5.6, 1.5), G3(37, 40, 9), { to: [G3(42.4, -5.6, 1.5), G3(36, 41, 11)], secs: 4, fov: 38 }), C_HIM[2], G => { G.pose('crispin', ''); },
    shot('at', G3(36.9, -.4, 1.7), G3(41.1, 2.5, 2.05), { fov: 44 }), .5, ...(C_HOW[n] || C_HOW[1]), shot('over', 'crispin', 'madman'), C_FARM[0], shot('close', 'crispin', { side: -1 }), C_FARM[1], C_FARM[2], shot('two', 'crispin', 'dazza'), C_FARM[3], must(G => { G.pen.visible = true; }), G => { G.pose('crispin', 'pen'); }, C_FARM[4], shot('close', 'dazza'), C_FARM[5], shot('close', 'crispin'), C_FARM[6], G => { G.pose('crispin', ''); },
    shot('group', ['bigsteve', 'lilsteve'], { tall: 1.7, turn: -.3, up: .1 }), ...C_BIT, shot('close', 'crispin', { side: -1, turn: .2 }), C_BYE]);
  const lost = 4 - cake.n; if (lost) G.bill(lost === 1 ? 'A storey of cake' : lost + ' storeys of cake', lost * 180);
}

export const ACTS = { piece: [pieceOpen, pieceChase, pieceEnd], cake: [cakeOpen, cakeDrive, cakeEnd] };
