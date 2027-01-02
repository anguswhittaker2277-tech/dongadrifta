// Pigs in the wheat, for Night Shift: the hunt off the back of Madman's ute, Graham, and the mob that comes through when it's all on fire. They're
// the same pigs that live round the yard (buildPig in index.html), only these go where they're told. What G can do is in syHost in index.html.
import * as THREE from 'three';
import { voice, Quips } from './story.mjs?v=9';
import { LONG, SIDES, along, where, left } from './story-paddock.mjs?v=1';

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a), any = L => L[Math.floor(Math.random() * L.length)];
function* tick() { return yield dt => dt || false; }
const madman = voice('madman'), A = new THREE.Vector3(), B = new THREE.Vector3(), E = new THREE.Euler(), Q = new THREE.Quaternion();

/* ---------- pigs ---------- */
export class Pigs {
  // fire: what's burning, so they know what's still standing. on: { dead(a, how), out(a) }
  constructor(G, fire) { Object.assign(this, { G, fire, list: [], targets: [], laid: new Map(), mine: 0, his: 0, t: 0, loud: 0, on: {} }); for (const [k, s] of [['sow', 1], ['brown', 1.1], ['spot', .9], ['boar', 1.15], ['sow', .8], ['brown', .95], ['spot', 1.05], ['sow', .9]]) this.make(k, s); this.big = this.make('boar', 1.75); this.big.big = true; }
  make(kind, s) {
    const a = this.G.pig(kind, s); Object.assign(a, { s0: s, up: false, there: false, hurt: 0, hp: 0, path: [], vel: new THREE.Vector3(), spin: new THREE.Vector3(), q: new THREE.Quaternion(), dir: new THREE.Vector3(), sore: 0 }); a.M.root.visible = false; this.list.push(a);
    // (one for the front half of him and one for the back)
    for (const e of [1, -1]) this.targets.push({ on: () => a.up, at: v => v.set(a.pos.x + Math.sin(a.yaw) * .3 * a.s * e, a.gy + .46 * a.s, a.pos.z + Math.cos(a.yaw) * .3 * a.s * e), r: .36 * s, hot: () => false, shot: (p, d) => { if (!a.up) return; const far = p.distanceTo(this.G.camera.position); a.hurt += 10 * clamp(1.25 - far / 42, .45, 1.05); a.dir.copy(d); a.hit = (a.hit || 0) + 1; if (a.hit < 4) this.G.blood(p.clone(), d, 5); } });
    return a;
  }
  // Off one goes, through those places one after the other (any of them can be somewhere that moves: a function). Nobody to spare? Then whoever's lying dead furthest away
  send(pts, o = {}) {
    const cam = this.G.camera.position, a = o.who || this.list.find(q => !q.big && !q.there) || this.list.filter(q => !q.big && !q.up && q.pos.distanceTo(cam) > 24).sort((p, q) => q.pos.distanceTo(cam) - p.pos.distanceTo(cam))[0]; if (!a) return null;
    const at = p => typeof p === 'function' ? p() : p, [x, z] = at(pts[0]), to = at(pts[1]); a.pos.set(x, this.G.h(x, z), z); Object.assign(a, { gy: a.pos.y, yaw: Math.atan2(to[0] - x, to[1] - z), path: pts.slice(1), sp0: o.sp || 8, sp: (o.sp || 8) * .8, hp: o.hp ?? 15 + 12 * a.s, full: o.hp, hurt: 0, hit: 0, sore: 0, st: 'sy', up: true, there: true, still: false, root: 0, t: rnd(0, 9), sway: rnd(.1, .24), hid: this.stood(x, z) >= 0, wide: !!o.wide, route: null, o }); this.about?.out(a.pos, .6); a.M.root.visible = true; this.G.hoof(a, .01); return a;
  }
  off(a) { a.up = a.there = a.still = false; a.M.root.visible = false; }
  // that one's just standing there, having its tea
  pose(i, x, z, yaw) { const a = this.list[i], y = this.G.h(x, z); a.pos.set(x, y, z); Object.assign(a, { gy: y, yaw, sp: 0, st: 'sy', root: .85, up: false, there: true, still: true }); a.M.root.visible = true; this.G.hoof(a, .01); return a; }
  clear() { for (const a of this.list) this.off(a); this.rise(1e9); }
  // what they've run through is knocked about while they're in it, and it's stood up again behind them: that's how you can tell where they are. (Unless it's been burnt since)
  rise(t) { const g = this.G.wheat.grid; for (const [k, due] of this.laid) if (due < t) { this.laid.delete(k); if (this.stood(g.x(k), g.z(k)) === k) this.G.wheat.look(k, 255); } }
  get running() { return this.list.filter(a => a.up); }
  // which bit of wheat's standing there, or -1 if there's none
  stood(x, z) { const k = this.G.wheat.grid.at(x, z); return k >= 0 && (this.fire?.cell(x, z) >= 0 ? this.fire.at(x, z) === 1 : left(x, z)) ? k : -1; }
  cry(a, name, vol = 1, gap = .3) { if (this.loud > this.t) return; this.loud = this.t + gap; this.G.squeal(a.pos, name, vol, rnd(.92, 1.1) / Math.sqrt(a.s), 26); }
  step(dt) { this.t += dt; if (this.laid.size) this.rise(this.t); for (const a of this.list) if (a.there) { if (a.still) { a.t += dt; this.G.hoof(a, dt); } else if (a.up) this.run(a, dt); else this.fall(a, dt); } }
  run(a, dt) {
    const { G } = this, p = a.pos; a.t += dt; a.sore = Math.max(0, a.sore - dt); a.hit = 0;
    if (a.hurt > 0) { a.hp -= a.hurt; a.hurt = 0; if (a.hp <= 0) return this.die(a, 'shot', a.dir.x, a.dir.z); a.sore = a.big ? .5 : 1.5; G.got('hit'); this.cry(a, any(['fa_squeal', 'fa_squeal_b']), 1.25); }
    let to = a.path[0]; if (!to) return this.off(a); if (typeof to === 'function') to = to(); const dx = to[0] - p.x, dz = to[1] - p.z; if (Math.hypot(dx, dz) < 2.4 && typeof a.path[0] !== 'function') { a.path.shift(); if (!a.path.length) { if (a.o.done) a.o.done(a); else if (a.o.away && !G.hidden(p.x, p.z, 84)) a.path.push([p.x + Math.sin(a.yaw) * 18, p.z + Math.cos(a.yaw) * 18]); else this.off(a); } return; }
    // (round whatever's parked in there, and not through it)
    const g = this.about && typeof a.path[0] !== 'function' ? this.about.next(a, p.x, p.z, to[0], to[1], this.t) : to, w = wrap(Math.atan2(g[0] - p.x, g[1] - p.z) + Math.sin(a.t * 2.6) * a.sway * (a.sore ? 3 : 1) - a.yaw), sp = a.sp0 * (a.sore ? a.big ? .8 : 1.2 : 1); a.yaw += clamp(w, -3.4 * dt, 3.4 * dt); a.sp += (sp * (1 - Math.min(.45, Math.abs(w) * .4)) - a.sp) * Math.min(1, dt * 3.2);
    p.x += Math.sin(a.yaw) * a.sp * dt; p.z += Math.cos(a.yaw) * a.sp * dt; this.about?.out(p, .45); p.y = a.gy = G.h(p.x, p.z);
    // in a hurry, and it's taller than they are: up over the top of it in leaps, like something coming up for air
    const u = (a.t * 1.3 + a.sway * 37) % 1 / .7, h = a.o.hop && u < 1 ? a.hid ? 1 : .3 : 0; if (h) p.y = a.gy += Math.sin(u * PI) * .95 * h; G.hoof(a, dt); if (h) { a.M.body.rotation.x -= Math.cos(u * PI) * .42 * h; for (const L of a.M.legs) L.rotation.x += ((L.front ? -.9 : .8) - L.rotation.x) * Math.sin(u * PI) * h; }
    // through the wheat: it's all pushed over where he is, so you can see him coming before you can see him
    const k = this.stood(p.x, p.z), v = 200 + (Math.round(a.yaw / (PI / 4)) % 8 + 8) % 8, lay = i => { if (i < 0) return; if (!this.laid.has(i)) G.wheat.look(i, v); this.laid.set(i, this.t + (a.o.wake || 1.5)); }; lay(k); if (a.wide) for (const s of [1.7, -1.7]) lay(this.stood(p.x + Math.cos(a.yaw) * s, p.z - Math.sin(a.yaw) * s));
    if (k >= 0) { if ((a.rustle = (a.rustle || 0) - dt) <= 0) { a.rustle = a.wide ? .09 : .22; this.chaff(a, a.wide ? 2 : 1, 1.05); } } else if (a.hid) { this.chaff(a, a.big ? 14 : 7, .5); G.dust(p.x, p.y + .2, p.z, a.big ? 7 : 3, .55); this.on.out?.(a); if (Math.random() < .6) this.cry(a, any(['fa_squeal', 'fa_squeal_b', 'fa_grunt0', 'fa_snort']), 1.1); } a.hid = k >= 0;
    this.each?.(a, dt);
  }
  chaff(a, n, y) { for (let i = 0; i < n; i++) this.G.part('grain', a.pos.x + rnd(-.5, .5), a.gy + y + rnd(0, .3), a.pos.z + rnd(-.5, .5), rnd(.5, 1), Math.sin(a.yaw) * rnd(1, 5) + rnd(-1.5, 1.5), rnd(1.5, 4), Math.cos(a.yaw) * rnd(1, 5) + rnd(-1.5, 1.5)); }
  // head over trotters. how: shot, or the front of the ute
  die(a, how, dx = 0, dz = 0, k = 1) {
    const { G } = this; if (!a.up) return; a.up = false; a.st = 'tumble'; a.t = 0; a.vel.set(Math.sin(a.yaw) * a.sp * .85 + dx * 2.6 * k, 2 + k * .8, Math.cos(a.yaw) * a.sp * .85 + dz * 2.6 * k); a.spin.set(rnd(6, 10), rnd(-2, 2), rnd(-4, 4)).multiplyScalar(a.big ? .6 : 1); a.q.setFromEuler(E.set(0, a.yaw, 0, 'YXZ')); a.pos.y = a.gy + .28 * a.s;
    A.set(a.pos.x, a.gy + .5 * a.s, a.pos.z); G.blood(A, B.set(dx, .5, dz), a.big ? 40 : 18); G.splat(a.pos.x, a.pos.z, .7 * a.s); this.loud = 0; this.cry(a, 'fa_scream', 1.1, .5); if (how === 'shot') { this.mine++; G.got('kill'); } else this.his++; this.on.dead?.(a, how);
  }
  fall(a, dt) {
    const { G } = this; if (a.st === 'down') { if (a.downT < 3) { a.downT += dt; G.hoof(a, dt); } return; } a.t += dt; a.vel.y -= 9.8 * dt; a.pos.addScaledVector(a.vel, dt); a.q.multiply(Q.setFromEuler(E.set(a.spin.x * dt, a.spin.y * dt, a.spin.z * dt, 'XYZ'))); a.gy = G.h(a.pos.x, a.pos.z); const floor = a.gy + .25 * a.s;
    if (a.pos.y < floor) {
      a.pos.y = floor; if (a.vel.y < -1.2) { G.sfx('thud', a.pos, Math.min(.9, -a.vel.y * .16 * a.s), 1.15 / a.s, 14); G.dust(a.pos.x, a.gy + .15, a.pos.z, a.big ? 8 : 4, .6); } a.vel.y = Math.abs(a.vel.y) * .25; a.vel.x *= .6; a.vel.z *= .6; a.spin.multiplyScalar(.55);
      if (a.vel.length() < 1.3) { const { x, y, z, w } = a.q; a.st = 'down'; a.downT = 0; a.yaw = Math.atan2(2 * (w * y + x * z), 1 - 2 * (y * y + x * x)); a.restQ = new THREE.Quaternion().setFromEuler(E.set(0, a.yaw, (Math.random() < .5 ? 1 : -1) * PI / 2, 'YXZ')); a.fromQ = a.q.clone(); G.splat(a.pos.x + rnd(-.3, .3), a.pos.z + rnd(-.3, .3), .9 * a.s); }
    } G.hoof(a, dt);
  }
}

/* ---------- the hunt ---------- */
const OFF = madman('Hold on to something! Not me!'), CALL = { l: new Quips([madman('Left! Your left!'), madman('Out of the left!')], 2), r: new Quips([madman('Right side! Coming out!'), madman('On the right! Look!')], 2), on: new Quips([madman('Straight ahead! They’re coming right at us!')], 2), by: new Quips([madman('Right beside ya! Look down!')], 2), all: new Quips([madman('They’re everywhere! Just shoot!')], 2) };
const GOOD = new Quips([madman('Bacon!'), madman('That’s Sunday sorted!'), madman('Ooh, right in the crackling!'), madman('Ham! Ham everywhere!'), madman('That one’s for the freezer!')], 5), HIS = new Quips([madman('That’s one for me!'), madman('Bumper counts!'), madman('Ha! Didn’t even brake!'), madman('Put that on my side!')], 3), WIDE_OF = new Quips([madman('That’s the wheat, Dazza! Pigs are the ones with legs!'), madman('You’ve shot the moon, mate!')], 14);
const QUIET = [madman('Gone a bit quiet.', { gap: .5 }), madman('What’s that in the wheat?'), madman('That’s not a pig. That’s a bloody bus.')], GRAHAM = [madman('GRAHAM! It’s Graham!'), madman('He ate me boots, Dazza! I was in ’em!')], AGAIN = new Quips([madman('He’s having a go at me ute!'), madman('He’s coming round again!'), madman('Shoot him up the Graham!')], 2), DOWN = madman('…Rest in pieces, Graham.'), GONE = madman('Yeah, keep walking, Graham!');

// N: the night (see story-night.mjs). Comes back when the ute's stopped at the other end, or Graham's had enough and so has everybody else
export function* hunt(G, N) {
  const H = N.pigs, v = G.VEH.ute, u = { s: 0, d: 0 }, st = () => v.state, R = []; for (let s = 9; s < LONG - 2; s += 7) R.push(along(s)); R.push([45.5, 336.2], [53.6, 340.8], [58.6, 347.4], N.park.slice(0, 2));
  const D = G.driver('ute', R, { cap: 5.7, near: 3.2, pushed: true }), eng = G.hum('e_uteOn', 16), at = (s, d) => along(u.s + s, d); let rams = 0, miss = 0, shots = G.ammo; H.mine = H.his = 0;
  // where something is from the driver's seat: how far in front, and how far off to the left
  const from = p => { const q = st(), x = p.x - q.pos.x, z = p.z - q.pos.z, f = Math.sin(q.yaw), c = Math.cos(q.yaw); return [x * f + z * c, x * c - z * f]; };
  const shove = (x, z, k) => { const q = st(); q.vx += x * k; q.vz += z * k; q.r += rnd(.12, .22) * (Math.random() < .5 ? -1 : 1) * k * .5; };
  H.on = { dead: (a, how) => { miss = 0; if (a.big) return; if (how === 'shot') GOOD.say(G, G.t); else HIS.say(G, G.t); } };
  // anything in front of the ute goes under it, and that's one to Madman
  H.each = a => { if (Math.abs(st().v) < 2) return; const [f, l] = from(a.pos), y = st().yaw; if (!a.big) { if (f < 4.9 && f > 1 && Math.abs(l) < 1.15) { H.die(a, 'ute', Math.sin(y), Math.cos(y), 2.4); G.sfx('thud', a.pos, 1, .8, 22); G.shake(.3); } } else if (!a.calm && Math.abs(l) < 1.05 + .5 * a.s && f < 5 && f > -2.4) ram(a, f, l); };
  const ram = (a, f, l) => { const q = st(), s = l < 0 ? -1 : 1, [x, z] = [Math.cos(q.yaw) * s, -Math.sin(q.yaw) * s], front = f > 4; a.calm = 1.6; rams++; G.sfx('crash', a.pos, .8, .8, 30); G.sfx('thud', a.pos, 1, .6, 30); G.shake(.75); if (front) { a.hurt += 30; q.v *= .7; } shove(-x, -z, front ? .8 : 2.1); if (G.F.hp > 40) G.cop(9, -x, -z); G.dust(a.pos.x, a.gy + .4, a.pos.z, 8, .8); H.cry(a, 'fa_squeal', 1.4, .2); a.sp = -1; a.pos.x += x * .35; a.pos.z += z * .35; a.on = 'lead'; const g = s * 4.4, t = s < 0 && u.s < SIDES[1] - 70 ? 1 : -1; a.path = s === t ? [at(9, g), at(24, g * 1.3), at(36, t * 9), at(46, t * 14)] : [at(9, g), at(24, g * .3), at(38, -g * .4), at(50, -g), at(56, t * 13)]; a.o.done = () => stalk(a, t); };      // (back into the wheat when he's done, unless there's room for him to come round the other side)
  const stalk = (a, s) => { a.on = 'stalk'; a.sp0 = 9.4; a.path = [at(20, s * 15), at(30, s * 15)]; a.o.done = () => charge(a, s); }, charge = (a, s) => { a.on = 'ram'; a.sp0 = 11.5; AGAIN.say(G, G.t, true); a.path = [() => { const q = st(), f = Math.sin(q.yaw), c = Math.cos(q.yaw), [, l] = from(a.pos), w = l < 0 ? -1 : 1; return [q.pos.x + f * 1.6 + c * w + q.vx * .15, q.pos.z + c * 1.6 - f * w + q.vz * .15]; }]; };
  G.also((function* () { try { for (;;) { const dt = yield* tick(); D.step(dt); G.rode(); [u.s, u.d] = where(st().pos.x, st().pos.z); eng.at(st().pos, .5, 1 + Math.abs(st().v) * .12); if (H.big.calm > 0) H.big.calm -= dt; const n = G.ammo; if (n < shots && G.armed) { miss++; if (miss > 4) { miss = 0; WIDE_OF.say(G, G.t); } } shots = n;
    for (const a of H.list) if (a.up && !a.hid && Math.cos(a.yaw - Math.atan2(G.me.x - a.pos.x, G.me.z - a.pos.z)) > -.2) N.blaze.spot(a.pos.x + Math.sin(a.yaw) * .62 * a.s, a.gy + .6 * a.s, a.pos.z + Math.cos(a.yaw) * .62 * a.s, .34 * a.s, .9, a.big ? [1, .3, .12] : [1, .92, .5]); } } finally { eng.stop(); } })());
  // one after the other, so many seconds between them
  const mob = (n, gap, f, o) => G.also((function* () { for (let i = 0; i < n; i++) { H.send(f(i).map(([s, d]) => at(s, d)), { sp: rnd(7.6, 8.8), ...o }); yield gap * rnd(.7, 1.3); } })());
  /* The wheat's eight metres off on your right the whole way round. On your left it's all stubble: 45 m of it to the fence along the bottom, as far as you can see up the far side, and not much at all along the top. So
     they're either in the wheat and they come out of it right in front of you, or they're way out there in the dark filling up on what the header dropped, and they've got to get past you to get home */
  const gone = { away: true }, near = (n, o = 14) => { CALL.r.say(G, G.t, true); mob(n, .5, i => [[o + 4 + i, -18], [o + i, -8.5], [o + 8 + i, 0], [o + 15 + i, 10], [o + 24 + i * 3, 44]], gone); }, under = n => { CALL.r.say(G, G.t, true); mob(n, .45, i => { const o = 10.5 + i * 1.6; return [[o + 1, -19], [o + 2.5, -7], [o + 5, 5], [o + 12, 44]]; }, gone); };
  const home = (n, far) => { CALL.l.say(G, G.t, true); trot(n, far); }, trot = (n, far) => { const x = far * .68 + 13; while (far < 92 && !G.hidden(...at(x - 7, far), 74)) far += 9; mob(n, .35, i => [[x - 7 + i * 3.2, far + i % 2 * 5], [x + i * 2, 6], [x + 3 + i * 2, -9], [x + 8 + i * 2, -26]]); };
  const by = n => { CALL.by.say(G, G.t, true); mob(n, .55, i => [[-9 - i, -18], [2 - i, -6.4], [22, -4.4 - i * .5], [38, -5.4], [47, -24]]); }, head = n => { CALL.on.say(G, G.t, true); mob(n, .4, i => { const w = i % 2 ? 1 : -1; return [[66, -18], [57, -5], [34, w * (1.4 + i * .5)], [-12, w * (2.2 + i * .9)], [-26, -20]]; }); };
  const MOBS = [[14, () => near(3)], [42, () => by(3)], [66, () => home(4, 42)], [SIDES[0] - 26, () => under(4)], [SIDES[0] + 8, () => head(4)], [SIDES[0] + 40, () => { CALL.all.say(G, G.t, true); mob(3, .5, i => [[19 + i, -18], [15 + i, -8.5], [24 + i, 0], [31, 12], [42, 46]], gone); trot(3, 54); }]];
  const tally = () => G.goal('Get more pigs than Madman', { small: () => `You ${H.mine} · Madman ${H.his}` }); tally(); G.music('pig'); G.line(OFF.who, OFF.text); let t = 0; const slow = () => t > 130;
  G.also((function* () { for (;;) t += yield* tick(); })());
  for (const [s, f] of MOBS) { yield () => u.s >= s || slow(); f(); }
  // and then there was one
  yield () => u.s >= SIDES[0] + 72 || slow(); G.music(null); for (const l of QUIET.slice(0, 1)) { yield () => !G.talking(); G.line(l.who, l.text); } const g = H.big, hp = G.pc ? 460 : 370; if (!slow()) {
    H.send([at(-22, -24), at(-4, -15), at(16, -14), at(34, -14.5)], { who: g, sp: 8.8, hp, wide: true }); g.calm = 0; g.on = 'stalk'; g.o.done = () => charge(g, -1); yield 1.3; for (const l of QUIET.slice(1)) { yield () => !G.talking(); G.line(l.who, l.text); }
    yield () => !g.up || g.on === 'lead' || !g.hid || slow(); G.music('giants'); G.goal('Stop Graham wrecking the ute', { bar: ['Graham', () => g.up ? clamp(g.hp / hp, 0, 1) : 0] }); G.also((function* () { for (const l of GRAHAM) { yield () => !G.talking(); if (!g.up) return; G.line(l.who, l.text); } })());
    yield () => !g.up || u.s > LONG - 34 || slow(); G.music(null); if (!g.up) { G.slow(1.7); N.graham = true; yield () => g.st === 'down'; yield .5; G.line(DOWN.who, DOWN.text); if (u.s < LONG - 92) { yield 2.4; head(4); } } else { g.calm = 99; g.on = ''; g.path = [at(12, -9), at(26, -30)]; g.o.done = null; g.sp0 = 10; yield () => !G.talking(); G.line(GONE.who, GONE.text); } tally();
  }
  if (rams) G.bill('Graham-shaped dents', rams * 640); yield () => D.done() || slow(); D.halt = true; yield () => Math.abs(st().v) < .5 || slow(); yield () => !G.talking(); G.goal(null); H.on = {}; H.each = null; N.tally = [H.mine, H.his]; yield .4;
}

/* ---------- when it's on fire ---------- */
// Everything that lives in there comes out at once, straight through the middle of whoever's in the way. from, to: where from and where to. hit(a, dt): somebody it might have run into
export function* stampede(G, H, from, to, n, hit) {
  H.each = hit; const go = []; for (let i = 0; i < n; i++) { const d = rnd(-5, 5); const a = H.send([[from[0] + rnd(-2, 2), from[1] + d], [(from[0] + to[0]) / 2 + rnd(-3, 3), (from[1] + to[1]) / 2 + d * 1.3], [to[0], to[1] + d * 1.8], [to[0] + 34, to[1] + d * 3]], { sp: rnd(8.4, 9.6), hop: true, wide: i % 2 }); if (a) go.push(a); yield rnd(.1, .4); }
  let t = 0; yield dt => (t += dt) > 12 || !go.some(a => a.up); H.each = null;
}
