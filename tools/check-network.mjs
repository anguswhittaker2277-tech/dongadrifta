// Run with node --test tools/check-network.mjs. How players see each other move: the clock they share, and
// real driving sent down a slow and uneven line and drawn on somebody else's screen. No browser needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARRY, DELAY, EASE, SILENT, SharedClock, Timeline, Track, UNEVEN, nextSend, packAircraft, packCar, readCar, readPlace, sendNpcPose, skipSnapshot } from '../multiplayer.mjs';
import { createRoom } from '../server/room.mjs';
import { AT, FLAG, FLEET, VERSION } from '../yard-rules.mjs';
import { bot } from './yard-bots.mjs';

// The same "random" numbers every time.
const dice = (seed = 1) => () => (seed = (seed*16807)%2147483647)/2147483647;
const near = (a, b, by, what) => assert.ok(Math.abs(a-b) <= by, `${what}: ${a} is not within ${by} of ${b}`);

/* ---------- the updates ---------- */
test('a car update is short, whole numbers, and reads back as it was', () => {
  const c = { x: -123.456, y: 12.34, z: 98.765, yaw: 4, pitch: -.2, roll: .1, vx: -33.33, vy: 1.26, vz: 20, steer: -.5, throttle: .73, brake: 1, rpm: 5432, slip: -.4, flags: FLAG.hand|FLAG.spin, dive: .01, lean: -.02, heave: -.123 };
  const u = packCar('trophy', 7, 123456, c), back = readCar(JSON.parse(JSON.stringify(u)));
  assert.ok(u.every(Number.isInteger)); assert.equal(back.car, 'trophy'); assert.equal(back.t, 123456); assert.equal(back.flags, FLAG.hand|FLAG.spin);
  for (const [got, want, by] of [[back.p, [c.x, c.y, c.z], .0051], [back.v, [c.vx, c.vy, c.vz], .051], [back.q, [c.yaw-2*Math.PI, c.pitch, c.roll], .00051],
    [back.n, [c.steer, c.throttle, c.brake, c.rpm, c.slip, c.dive, c.lean, c.heave], 5]]) got.forEach((x, i) => near(x, want[i], by, 'value '+i));
  // The longest there could be, after eleven days in the same yard.
  const worst = packCar('monster', 19999999, 1e9, { x: -4999.99, y: -49.99, z: -4999.99, yaw: -3.1, pitch: -3.1, roll: -3.1, vx: -69.4, vy: -69.9, vz: -69.4, steer: -.61, throttle: -1, brake: 1, rpm: 9999, slip: -3.1, flags: 63, dive: -.999, lean: -.999, heave: -.999 });
  assert.ok(JSON.stringify(worst).length < 150, JSON.stringify(worst).length+' bytes');
  const plane = packAircraft('duster', 1, 5, { x: 1, y: 2, z: 3, yaw: 1, vx: 60, vy: -3, vz: 1, tank: 1900, motor: .8, ng: 1, rotor: .5, spd: 61.2, flags: FLAG.spray }), air = readCar(plane);
  assert.deepEqual([air.air, air.car, air.n], [true, 'duster', [1900, .8, 1, .5, 61.2]]);
  for (const bad of [null, [], u.slice(1), u.with(3, .5), u.with(AT.car, FLEET.length), u.with(2, null)]) assert.equal(readCar(bad), null);
  assert.deepEqual(readPlace('ute', 5, [1, 2, 3, 0, 0, 0, .1, .2, .3, .4, 10]).v, [0, 0, 10]);
});

/* ---------- the clock ---------- */
test('the clock settles on the quickest answer, and never skips', () => {
  const rand = dice(3), theirs = my => my*1.00005+777000, clock = new SharedClock(); let worst = 0, last = null;
  for (let now = 0; now < 600000; now += 16) {
    if (now < 1000 ? now%192 === 0 : now%4992 === 0) { const out = 20+80*rand(), back = 20+80*rand(); clock.heard(now-out-back, theirs(now-back), now); }
    if (!clock.ready) continue;
    const at = clock.at(now);
    if (now > 20000) worst = Math.max(worst, Math.abs(at-theirs(now)));
    if (last !== null && now > 1500) assert.ok(at-last > 14 && at-last < 18, 'a frame took '+(at-last));
    last = at;
  }
  assert.ok(worst < 25, 'out by '+worst.toFixed(1)+' ms');
  const exact = new SharedClock(); exact.heard(0, 1050, 100); assert.equal(exact.at(100), 1100); exact.heard(200, 1500, 900); assert.equal(exact.at(900), 1900, 'a slow answer changes nothing');
  assert.deepEqual([exact.stamp(900), exact.stamp(900), exact.stamp(900.2)], [1900, 1901, 1902], 'stamps always go up');
  const host = new SharedClock(); host.keep(5000); assert.equal(host.at(5250), 250);
});

test('it draws 150 ms back, 200 on an uneven line, and gets from one to the other smoothly', () => {
  const line = new Timeline(); let last = null;
  const run = (from, to, late) => { for (let now = from; now < to; now += 10) { if (now%50 === 0) line.heard(now-late(now), now); const t = line.time(now); if (last !== null) assert.ok(t-last >= 8 && t-last <= 12, 'a 10 ms frame took '+(t-last)); last = t; } return to-10-last; };
  near(run(0, 2000, () => 40), DELAY, 1, 'steady'); near(run(2000, 4000, now => now%500 ? 40 : 160), UNEVEN, 1, 'uneven'); near(run(4000, 9000, () => 40), UNEVEN, 1, 'not back straight away'); near(run(9000, 16000, () => 40), DELAY, 1, 'steady again');
});

/* ---------- drawing somebody ---------- */
const at = (t, x, more) => ({ t, car: 'bmw', p: [x, 0, 0], v: [20, 0, 0], q: [0, 0, 0], n: [0], ...more });
test('a straight line between updates, then on at the last speed for a third of a second', () => {
  const T = new Track(); assert.equal(T.draw(0, 0), null);
  T.add(at(1000, 0)); T.add(at(1050, 1)); T.add(at(1100, 3));
  assert.equal(T.look(999), null, 'not there yet'); near(T.look(1025).p[0], .5, 1e-9, 'half way'); near(T.look(1075).p[0], 2, 1e-9, 'half way along the next');
  near(T.look(1200).p[0], 5, 1e-9, 'carrying on'); near(T.look(1100+CARRY).p[0], 10, 1e-9, 'as far as it goes'); near(T.look(9000).p[0], 10, 1e-9, 'and it stops there');
  assert.equal(T.add(at(1100, 50)), false); assert.equal(T.add(at(1010, 50)), false); assert.equal(T.add(at(NaN, 50)), false); assert.equal(T.ups.length, 3);
  const turn = new Track(); turn.add(at(0, 0, { q: [3.1, 0, 0] })); turn.add(at(100, 1, { q: [-3.1, 0, 0] })); near(Math.abs(turn.look(50).q[0]), Math.PI, .001, 'the short way round');
  near(turn.look(200).q[0], -3.1+.0832, .001, 'and it keeps turning');
});

test('a correction is let out over a tenth of a second', () => {
  const T = new Track(); T.add(at(0, 0)); T.add(at(50, 1)); let x = T.draw(150, 300).p[0]; near(x, 3, 1e-9, 'carrying on');
  T.add(at(100, 1.5, { v: [0, 0, 0] })); T.add(at(150, 1.5, { v: [0, 0, 0] })); T.add(at(200, 1.5, { v: [0, 0, 0] }));            // it had braked
  near(T.draw(150, 300).p[0], 3, 1e-9, 'nothing moves at first'); let last = 3;
  for (let ms = 10; ms <= EASE; ms += 10) { const now = T.draw(150+ms, 300+ms).p[0]; assert.ok(now <= last && last-now < .25, 'moved '+(last-now)); last = now; }
  near(last, 1.5, 1e-9, 'all gone after '+EASE+' ms');
});

test('back at the start, or in another car, isn’t a drive across the yard', () => {
  for (const next of [at(100, 300), at(100, 4, { jump: true }), at(100, 2, { car: 'ute' })]) {
    const T = new Track(); T.add(at(0, 0)); T.add(at(50, 1)); T.add(next);
    near(T.draw(99, 250).p[0], 1, 1e-9, 'stays put'); near(T.draw(100, 251).p[0], next.p[0], 1e-9, 'then it’s there');
    const L = new Track(); L.add(at(0, 0)); L.add(at(50, 1)); L.draw(140, 290); L.add(next); near(L.draw(141, 291).p[0], next.p[0]+.041*20, 1e-9, 'the same when it’s late');
  }
  const T = new Track(); T.add(at(0, 0)); T.draw(10, 10); T.add(at(SILENT+100, 90)); assert.equal(T.draw(SILENT, SILENT+150), null, 'after a long silence it starts again');
  near(T.draw(SILENT+100, SILENT+250).p[0], 90, 1e-9, 'where it is now');
});

/* ---------- the real thing ---------- */
// A line with 40 to 100 ms of lag that nothing overtakes on, and a stall now and then when nothing gets through.
function line(rand, { min = 40, max = 100, stall = 220, every = 2500 } = {}) {
  let free = 0, next = every*rand();
  return now => { if (now > next) { free = Math.max(free, now+stall); next = now+stall+every*(.5+rand()); } return free = Math.max(free+.01, now+min+(max-min)*rand()); };
}
// Bots drive, everything goes through the real server, and one player draws them all at the given frame rate.
function watch({ fps = 60, seconds = 40, seed = 1, names = ['bmw', 'buggy', 'ute'], lag = {}, late = () => false, pace = .9 } = {}) {
  const rand = dice(seed), post = []; let now = 0;
  const room = createRoom({ now: () => now, later: (f, ms) => post.push([now+ms, f]) });
  const send = (when, f) => post.push([when, f]);
  const joinAs = (id, take) => { const up = line(rand, lag), down = line(rand, lag); const conn = room.open({ send: text => { const when = down(now); send(when, () => take(JSON.parse(text))); }, close() {} }); const say = o => { const text = JSON.stringify(o); send(up(now), () => conn.message(text)); }; say({ k: 'join', v: VERSION, id, key: 'secret-'+id, run: 1, name: id }); return say; };
  // Everyone's own clock is a bit different.
  const player = (id, skew, take) => { const clock = new SharedClock(), mine = () => now*(1+skew)+skew*1e9, p = { id, clock, mine, seq: 0 }; p.say = joinAs(id, m => { if (m.k === 'clk') clock.heard(m.c, m.s, mine()); else take?.(m, p); }); p.ask = () => p.say({ k: 'clk', c: mine() }); return p; };
  const drawn = new Map(), line2 = new Map(), ids = new Map();
  const me = player('viewer', 3e-5, (m, p) => {
    if (m.k === 'room') for (const q of m.players) ids.set(q[1], q[0]); if (m.k === 'in') ids.set(m.p[1], m.p[0]);
    if (Array.isArray(m)) for (const [n, ...c] of Array.isArray(m[0]) ? m : [m]) { const u = readCar(c), id = ids.get(n); if (!drawn.has(id)) { drawn.set(id, new Track()); line2.set(id, new Timeline()); } const when = p.clock.at(p.mine()); line2.get(id).heard(u.t, when); drawn.get(id).add(u); }
  });
  const drivers = names.map((name, i) => ({ ...player('driver'+i, (i-1)*4e-5), bot: bot(name, { from: i*3, pace }), path: [] }));
  const out = drivers.map(() => []), STEP = 1000/120, frame = 1000/fps; let nextFrame = 0;
  for (let k = 0; now < seconds*1000; k++) {
    now = k*STEP;
    post.sort((a, b) => a[0]-b[0]); while (post.length && post[0][0] <= now) post.shift()[1]();
    for (const p of [me, ...drivers]) if (now < 1200 ? k%24 === 0 : k%600 === 0) p.ask();
    for (const [i, d] of drivers.entries()) { d.bot.step(STEP); d.path.push([now, d.bot.c.x, d.bot.c.z, d.bot.c.yaw]);
      if (d.clock.ready && now > 1500 && k%6 === i && !late(now)) d.say(d.bot.update(++d.seq, d.clock.stamp(d.mine()))); }
    if (now >= nextFrame && me.clock.ready) { nextFrame += frame; if (nextFrame < now) nextFrame = now+frame;
      const shared = me.clock.at(me.mine());
      for (const [i, d] of drivers.entries()) { const T = drawn.get(d.id); if (!T) continue; const t = line2.get(d.id).time(shared), s = T.draw(t, shared); if (s) out[i].push({ now, t, x: s.p[0], z: s.p[2], yaw: s.q[0], delay: shared-t, held: !s.b }); } }
  }
  return { drivers, out, room };
}
// The most a drawn car's movement in one frame is out from its true speed, and the furthest it's drawn from where it really was.
function judge({ drivers, out }) {
  let jump = 0, twist = 0, off = 0, held = 0, frames = 0, slow = 0;
  for (const [i, d] of drivers.entries()) {
    const where = t => { const k = t*.12, a = d.path[Math.floor(k)], b = d.path[Math.floor(k)+1] || a, f = k-Math.floor(k); return [a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f, a[3]+(b[3]-a[3])*f]; };
    for (let k = 1; k < out[i].length; k++) {
      const a = out[i][k-1], b = out[i][k]; if (b.now < 3000) continue; frames++;
      const t1 = b.now-b.delay, t0 = a.now-a.delay, [x0, z0, w0] = where(t0), [x1, z1, w1] = where(t1);
      jump = Math.max(jump, Math.hypot((b.x-a.x)-(x1-x0), (b.z-a.z)-(z1-z0))); twist = Math.max(twist, Math.abs(Math.atan2(Math.sin(b.yaw-a.yaw-w1+w0), Math.cos(b.yaw-a.yaw-w1+w0))));
      off = Math.max(off, Math.hypot(b.x-x1, b.z-z1)); held += b.held; slow += b.delay > 175;
    }
  }
  return { jump, twist: twist*180/Math.PI, off, held: held/frames, slow: slow/frames, frames };
}

test('on a good line other cars are drawn within a hand’s width of where they were', () => {
  const s = judge(watch({ lag: { min: 20, max: 30, stall: 0 } }));
  assert.ok(s.jump < .03, 'jump '+s.jump); assert.ok(s.off < .15, 'off by '+s.off); assert.equal(s.slow, 0); assert.ok(s.held < .001, 'late '+s.held);
});

// 40 to 100 ms on the way to the server, the same again on the way back, and stalls of 220 ms on both.
for (const fps of [30, 60, 144]) test(`no car visibly jumps with 40 to 100 ms of lag and 220 ms stalls, at ${fps} fps`, t => {
  let worst = { jump: 0, twist: 0, off: 0 }, slow = 0;
  for (const seed of [1, 2, 3]) { const s = judge(watch({ fps, seed, seconds: 30 })); for (const k in worst) worst[k] = Math.max(worst[k], s[k]); slow = Math.max(slow, s.slow); assert.ok(s.frames > fps*50); }
  t.diagnostic(`the most a car skipped in one frame was ${(worst.jump*100).toFixed(0)} cm and ${worst.twist.toFixed(1)} degrees. It was never more than ${worst.off.toFixed(2)} m out`);
  // A car at 90 km/h does 42 cm in a frame at 60 fps. Out by this much of that is a slight change of speed, not a jump.
  assert.ok(worst.jump < .15*Math.max(1, 60/fps), 'jumped '+worst.jump.toFixed(2)+' m'); assert.ok(worst.twist < 4*Math.max(1, 60/fps), 'twisted '+worst.twist.toFixed(1)+' degrees'); assert.ok(worst.off < 1.5, 'out by '+worst.off.toFixed(2)); assert.ok(slow > .5, 'it noticed the line was uneven');
});

/* ---------- sending ---------- */
test('20 updates a second at any frame rate', () => {
  for (const fps of [20, 24, 30, 50, 60, 90, 120, 144]) for (const hz of [20, 10]) {
    let count = 0, due = 0;
    for (let i = 0; i < fps*10; i++) { due -= 1/fps; if (due <= 1e-8) { count++; due = nextSend(due, 1/hz); } }
    assert.ok(Math.abs(count-hz*10) <= 1, fps+' fps, '+count+' updates');
  }
  assert.equal(nextSend(-2, 1/20), 1/20);
});

test('a slow connection keeps actions and drops obsolete transforms', () => {
  assert.equal(skipSnapshot({ k: 's' }, 5000), false);
  for (const k of ['s', 'c', 'mx']) assert.equal(skipSnapshot({ k }, 9000), true);
  for (const k of ['npc', 'w', 'pg', 'wild', 'pv']) assert.equal(skipSnapshot({ k }, 5000), true);
  for (const k of ['chat', 'boom', 'door', 'yard']) assert.equal(skipSnapshot({ k }, 1e6), false);
  assert.equal(skipSnapshot({ k: 'pv', full: true }, 1e6), false);
});

test('people standing still are sent less often', () => {
  const cache = new Map(), pose = (x, arm = 0) => ['Dima', '', x, 0, 0, 0, 0, 0, 1, 1, [arm, 0], 'home', 4, 100];
  assert.equal(sendNpcPose(cache, pose(1), 0), true); assert.equal(sendNpcPose(cache, pose(1, .01), .1), false); assert.equal(sendNpcPose(cache, pose(1, .2), .1), true);
  assert.equal(sendNpcPose(cache, pose(1.1, .2), .2), true); assert.equal(sendNpcPose(cache, pose(1.1, .2), .3), false); assert.equal(sendNpcPose(cache, pose(1.1, .2), .6), true);
});
