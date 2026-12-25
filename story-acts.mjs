// What happens in the story: who's in it, everything they say, and the missions one stage after another. Only fetched when you start
// one. A stage is a generator that's given G, which is everything THE STORY in index.html can do for it (see syHost there), and
// waits by yielding (see Run in story.mjs). fresh: you're starting here, after a fail, so it has to put everything in place itself.
//
// Forward is (sin yaw, cos yaw) and somebody's left is (cos yaw, -sin yaw), like everywhere else in the yard.
import { voice, shot, must, play, chat, Quips } from './story.mjs?v=1';
import * as PL from './story-place.mjs?v=1';

const phone = who => (text, o) => voice(who)(text, { phone: true, ...o });
const boss = phone('boss'), dazza = voice('dazza'), madman = voice('madman'), jaxon = voice('jaxon'), brayden = voice('brayden');
const PI = Math.PI, HP = PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ahead = (p, yaw, f, l = 0) => [p[0] + Math.sin(yaw) * f + Math.cos(yaw) * l, p[1] + Math.cos(yaw) * f - Math.sin(yaw) * l], face = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const over = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/* ---------- who's only in the story ---------- */
export const PEOPLE = {};
export const POSES = {};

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
  if (fresh) { G.time(7); G.car('bomb', ...P_CAR); G.into('bmw'); G.S.pos.set(200, 0, 460); G.VEH.bomb.state.pos.set(210, 0, 480); } G.locked = true; const v = G.VEH.bomb;
  yield* G.black(function* () {
    // wherever they pulled up, or the nearest bit of road to it
    const st = v.state.pos, L = G.farmRoad.filter(p => p.distance > 20 && p.distance < 2250 && (p.distance < 780 || p.distance > 1040)); let best = L[0]; for (const p of L) if (Math.hypot(p.x - st.x, p.z - st.z) < Math.hypot(best.x - st.x, best.z - st.z)) best = p; const at = [best.x, best.z], y = best.yaw; G.cleaned = at;
    G.car('bomb', ...ahead(at, y, 0), y); v.model.boot.rotation.x = -1.1; G.goal(null); G.hold(true); G.car('bmw', ...ahead(at, y, -12.4, -.4), y + .1); G.out();
    G.put('jaxon', ...ahead(at, y, -3, .62), y + PI, 'sulk'); G.put('brayden', ...ahead(at, y, -3, -.62), y + PI); G.put('madman', ...ahead(at, y, -5.3, .75), y, 'hips'); G.me0(...ahead(at, y, -5.3, -.75), y); yield .1;
    const q = ahead(at, y, 13, 9), r = ahead(at, y, -4.5, 0); G.sceneOn(); G.S0.want = 1; G.shot('at', [q[0], G.h(...q) + 2.2, q[1]], [r[0], G.h(...r) + 1, r[1]], { fov: 34 });
  });
  const smoking = G.also((function* () { for (;;) { const dt = yield* tick(); G.smoke(v, dt * .5, 1.6); } })());
  yield* play(G, [must(() => {}), 1.4, shot('close', 'madman'), P_ASK[0], shot('two', 'jaxon', 'brayden'), P_ASK[1], P_ASK[2], shot('over', 'jaxon', 'madman'), P_ASK[3], shot('close', 'jaxon'), P_ASK[4], shot('close', 'brayden'), P_ASK[5], shot('close', 'madman'), P_ASK[6], shot('close', 'brayden', { side: -1 }), { ...P_ASK[7], gap: .5 },
    shot('two', 'jaxon', 'brayden', { side: -1 }), P_WHY[0], G => { G.pose('jaxon', 'shrug'); }, P_WHY[1], G => { G.pose('jaxon', ''); }, shot('close', 'madman', { side: -1 }), P_WHY[2], shot('close', 'brayden'), P_WHY[3], shot('close', 'madman'), G => { G.pose('madman', 'arms'); }, P_WHY[4], P_WHY[5],
    G => { G.twSfx('buzz', null, .8, 1, 20); }, .9, G => { G.pose('dazza', 'phone'); }, shot('close', 'dazza'), ...P_END, G => { const p = ahead([v.state.pos.x, v.state.pos.z], v.state.yaw, 3.1); G.bang(p[0], G.h(...p) + 1, p[1]); v.model.boot.rotation.x = 0; }, shot('group', ['jaxon', 'brayden'], { tall: 2.5, fov: 40 }), .9, shot('close', 'dazza', { side: -1 }), ...P_BANG]);
  const lost = G.lost ?? 6; if (lost) G.bill(lost === 1 ? 'A can of diesel' : lost + ' cans of diesel', lost * 45); const h = G.damage; if (h > .04) G.bill('Panel work on the BMW', Math.round(h * 34) * 100); G.bill('A new boot for the thieves’ car', 0);
}

export const ACTS = { piece: [pieceOpen, pieceChase, pieceEnd] };
