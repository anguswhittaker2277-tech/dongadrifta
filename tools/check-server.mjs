// Run with node --test tools/check-server.mjs. The yard server: who gets in, what's passed on, what's thrown
// out, whose laps count, and how much twenty cars send. Nothing to install.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { createRoom } from '../server/room.mjs';
import { serve } from '../server/node.mjs';
import { joinServer, LapBook } from '../server-link.mjs';
import { SharedClock, readCar } from '../multiplayer.mjs';
import { AT, COURSES, FLAG, FLEET, LIMITS, VERSION, cleanName, lapFault, quickest } from '../yard-rules.mjs';
import { bot } from './yard-bots.mjs';

// A yard with its own time, so half a minute takes no time at all.
function yard(options = {}) {
  let now = 1e6, timers = [];
  const room = createRoom({ now: () => now, later: (f, ms) => timers.push([now+ms, f]), ...options });
  const go = ms => { const end = now+ms; for (;;) { timers.sort((a, b) => a[0]-b[0]); if (!timers.length || timers[0][0] > end) break; const [at, f] = timers.shift(); now = at; f(); } now = end; };
  function join(id, more = {}) {
    const p = { id, got: [], shut: null }, line = room.open({ send: text => p.got.push(JSON.parse(text)), close: (code, why) => { p.shut = [code, why]; line.closed(); } });
    p.raw = text => line.message(text); p.say = o => p.raw(JSON.stringify(Array.isArray(o) ? o : { f: id, ...o })); p.drop = () => line.closed();
    p.take = k => { const out = p.got.filter(m => k === undefined || m.k === k); p.got = k === undefined ? [] : p.got.filter(m => m.k !== k); return out; };
    p.say({ k: 'join', v: VERSION, id, key: 'secret-'+id, run: 1, name: id, ...more });
    return p;
  }
  return { room, go, join, get now() { return now; }, get t() { return now-1e6; } };
}
const car = (seq, t, more = {}, name = 'bmw') => { const u = Array(21).fill(0); u[AT.seq] = seq; u[AT.t] = t; u[AT.car] = FLEET.indexOf(name); for (const k in more) u[AT[k]] = more[k]; return u; };
const cars = p => p.got.filter(Array.isArray);

test('the first one in hosts, everyone gets a number and hears who comes and goes', () => {
  const y = yard(), a = y.join('anna'), b = y.join('bert');
  const [first] = a.take('room'), [second] = b.take('room');
  assert.deepEqual([first.host, first.n, second.host, second.n], ['anna', 1, 'anna', 2]);
  assert.deepEqual(second.players.map(p => p.slice(0, 3)), [['anna', 1, 'anna'], ['bert', 2, 'bert']]);
  assert.deepEqual(a.take('in').map(m => m.p[0]), ['bert']);
  b.say({ k: 'bye' });
  assert.deepEqual(a.take('out').map(m => m.f), ['bert']);
  assert.equal(y.join('cara').take('room')[0].n, 2, 'a number somebody left is used again');
});

test('only our own game gets in, and only so many', () => {
  const y = yard();
  for (const [bad, why] of [[{ v: 99 }, 'version'], [{ id: '<b>' }, 'id'], [{ key: 'x' }, 'id'], [{ want: 'old' }, 'nocode']]) {
    const p = y.join('anna', bad); assert.equal(p.take('no')[0].why, why); assert.ok(p.shut);
  }
  let shut = null; y.room.open({ send() {}, close: code => { shut = code; } }); y.go(9000); assert.equal(shut, null); y.go(2000); assert.equal(shut, 4000, 'a connection that says nothing is closed');
  for (let i = 0; i < LIMITS.players; i++) assert.equal(y.join('player'+i).take('room').length, 1);
  assert.equal(y.join('onemore').take('no')[0].why, 'full');
  assert.equal(y.join('anna', { want: 'new' }).take('no')[0].why, 'taken');
  assert.equal(y.join('player3', { key: 'somebody-else' }).take('no')[0].why, 'id', 'nobody can take over another player');
});

test('a yard stays open while somebody is still on their way in', () => {
  const y = yard(); assert.equal(y.room.empty, true);
  const line = y.room.open({ send() {}, close() {} }); assert.equal(y.room.empty, false, 'connected, and about to say who they are');
  line.message(JSON.stringify({ k: 'join', v: VERSION, id: 'anna', key: 'secret-anna', run: 1, name: 'Anna', want: 'new' })); assert.equal(y.room.empty, false);
  assert.equal(y.join('bert', { want: 'old' }).take('room').length, 1, 'their mate can find it');
  line.message('{"k":"bye"}'); line.closed(); assert.equal(y.room.empty, false, 'the mate is still here');
  const gone = yard(), caller = gone.room.open({ send() {}, close() {} }); caller.closed(); assert.equal(gone.room.empty, true, 'they hung up without joining');
});

test('names are cleaned up, short, and never the same twice', () => {
  assert.equal(cleanName('  Angus\n '), 'Angus');
  assert.equal(cleanName('<img src=x>'), 'img srcx');
  assert.equal(cleanName('abcdefghijklmnopqrstuvwxyz'), 'abcdefghijkl');
  assert.equal(cleanName('\u202e\u0000\u200b'), 'Player');
  assert.equal(cleanName('Matt', ['MATT', 'Matt 2']), 'Matt 3');
  assert.equal(cleanName('Christopherson', ['Christopher']), 'Christophers');
  assert.equal(cleanName({}), 'object Objec');
  const y = yard(); y.join('anna', { name: 'Matt' });
  const b = y.join('bert', { name: 'matt<script>' }), c = y.join('cara', { name: 'matt' });
  assert.equal(b.take('room')[0].name, 'mattscript'); assert.equal(c.take('room')[0].name, 'matt 2');
  c.say({ k: 'chat', n: 'Matt', t: 'hello' });
  assert.equal(b.take('chat')[0].n, 'matt 2', 'chat carries the name the server knows');
});

test('car updates go to everyone else, with the player’s number in front', () => {
  const y = yard(), a = y.join('anna'), b = y.join('bert'), c = y.join('cara');
  for (const p of [a, b, c]) p.take();
  b.say(car(1, y.t, { x: 1234, vx: 100 }));
  assert.deepEqual(cars(a), [[2, ...car(1, y.t, { x: 1234, vx: 100 })]]); assert.deepEqual(cars(c), cars(a)); assert.deepEqual(b.got, []);
  // With more in, they go out together every 25 ms.
  const d = y.join('dave'), e = y.join('erin'); for (const p of [a, b, c, d, e]) p.take();
  for (const p of [a, b, c]) p.say(car(2, y.t+1, { x: 1234 }));
  assert.equal(d.got.length, 0); y.go(30);
  assert.deepEqual(cars(d)[0].map(u => u[0]), [1, 2, 3]); assert.deepEqual(cars(a)[0].map(u => u[0]), [2, 3]);
  // So does the way everyone's standing. Something that has to arrive goes straight on, after whatever was waiting.
  d.take(); b.say(car(3, y.t+1, { x: 1234 })); b.say({ k: 's', t: 5 }); assert.equal(d.got.length, 0); b.say({ k: 'chat', t: 'hey' });
  assert.deepEqual(d.got.map(m => Array.isArray(m) ? m.map(u => Array.isArray(u) ? u[0] : u.k) : m.k), [[2, 's'], 'chat']);
  y.go(30); assert.equal(d.got.length, 2, 'and nothing twice');
});

test('what couldn’t be true goes nowhere', () => {
  const y = yard(), a = y.join('anna'), b = y.join('bert'); y.go(1000); a.take();
  let seq = 0; const send = (more, name) => { y.go(50); b.say(car(++seq, more.t ?? y.t, more, name)); const through = cars(a).length; a.take(); return through; };
  assert.equal(send({ x: 0, vx: 300 }), 1);
  assert.equal(send({ x: 150, vx: 300 }), 1);
  assert.equal(send({ x: 300, vx: 990 }), 0, '99 m/s in the BMW');
  assert.equal(send({ x: 300, vx: 300 }, 'dozer'), 0, '30 m/s in the dozer');
  assert.equal(send({ x: 5000, vx: 300 }), 0, '47 m in a tenth of a second');
  assert.equal(send({ x: 5000, vx: 300, flags: FLAG.jump }), 1, 'but back to the start is fine');
  assert.equal(send({ x: 5000, t: y.t-5000 }), 0, 'five seconds old');
  assert.equal(send({ x: 5000, t: y.t+5000 }), 0, 'from the future');
  assert.equal(send({ x: 5000 }), 1); assert.equal(send({ x: 5000, t: y.t }), 0, 'the same time twice');
  assert.equal(send({ x: 5000.5 }), 0, 'not whole numbers');
  assert.equal(send({ car: 99 }), 0, 'no such car');
  for (const text of ['[1,2,3]', '[', '{"k":"s","f":"bert"', 'null', '5', '[' + Array(80).fill(123).join() + ']', JSON.stringify({ k: 's', f: 'anna' }), JSON.stringify({ k: 'w', f: 'bert' }), JSON.stringify({ k: 'yard', f: 'bert' }),
    JSON.stringify({ k: 'lapok', f: 'bert' }), JSON.stringify({ k: 'x', f: 'bert', pad: 'y'.repeat(LIMITS.message) })]) b.raw(text);
  assert.deepEqual(a.got, []);
  assert.ok(!b.shut); b.say({ k: 's', x: 1 }); assert.equal(a.take('s').length, 1, 'and an honest message still gets through');
  assert.equal(send({ z: 890000, flags: FLAG.jump }), 1, 'Warren’s fine');
  assert.equal(send({ z: LIMITS.far*100+1, flags: FLAG.jump }), 0, 'off the edge of the map isn’t');
  // Teleporting all over the place runs out too.
  let jumps = 0; for (let i = 1; i < 50; i++) jumps += send({ x: i*9000, flags: FLAG.jump });
  assert.ok(jumps < 20, jumps+' jumps');
});

test('nobody can flood the yard', () => {
  const y = yard(), a = y.join('anna'), b = y.join('bert'); y.go(1000); a.take();
  let seq = 0; for (let i = 0; i < 1000; i++) { y.go(1); b.say(car(++seq, y.t)); }
  assert.ok(cars(a).length < 100, cars(a).length+' of 1000 updates in a second'); a.take();
  b.take(); assert.ok(b.shut, 'and somebody who keeps it up is shown out');
  // Twenty a second for a minute is all let through, stalls and all.
  const c = y.join('cara'); a.take(); let sent = 0;
  for (let i = 0; i < 60; i++) { a.say({ k: 's' }); y.go(750); for (let k = 4; k >= 0; k--) { c.say(car(++seq, y.t-k*50)); sent++; } for (let k = 0; k < 5; k++) { y.go(50); c.say(car(++seq, y.t)); sent++; } }
  assert.equal(cars(a).length, sent); a.take();
  for (let i = 0; i < 50; i++) a.say({ k: 'chat', t: 'hey' }); assert.ok(c.take('chat').length < 6);
});

test('messages for one player only go to them, and the clock is the server’s', () => {
  const y = yard(), a = y.join('anna'), b = y.join('bert'), c = y.join('cara'); for (const p of [a, b, c]) p.take();
  a.say({ k: 'jack', to: 'cara', veh: 'bmw' }); assert.equal(b.got.length, 0); assert.equal(c.take('jack').length, 1);
  y.go(4321); b.say({ k: 'clk', c: 17.5 }); assert.deepEqual(b.take('clk'), [{ k: 'clk', c: 17.5, s: y.t }]); assert.equal(a.got.length, 0);
});

test('a dropped player keeps their place for half a minute', () => {
  const y = yard(), a = y.join('anna'), b = y.join('bert'); y.go(1000); a.take(); b.drop();
  for (let i = 0; i < 10; i++) { y.go(1000); a.say({ k: 's' }); }
  assert.equal(a.take('out').length, 0);
  a.say({ k: 'chat', t: 'where’d you go' });
  const b2 = y.join('bert'), back = b2.take('room')[0]; assert.deepEqual([back.n, back.host], [2, 'anna']); assert.equal(a.take('in')[0].back, true);
  assert.deepEqual(b2.got.map(m => m.k), ['chat'], 'and hears what they missed, but not every step everyone took');
  const c = y.join('cara'); a.take(); c.drop(); const quiet = secs => { for (let i = 0; i < secs; i++) { y.go(1000); a.say({ k: 's' }); } return a.take('out').map(m => m.f); };
  assert.deepEqual(quiet(32), ['cara']); assert.deepEqual(quiet(30), ['bert'], 'who went quiet without hanging up, so has a bit longer');
});

test('when the host goes, the yard goes to whoever’s been there longest', () => {
  const y = yard(), a = y.join('anna'), b = y.join('bert'), c = y.join('cara'); for (const p of [a, b, c]) p.take();
  const keep = (secs, ...who) => { for (let i = 0; i < secs*2; i++) { y.go(500); for (const p of who) p.say({ k: 's' }); } };
  a.drop(); keep(10, b, c); assert.equal(b.take('host').length, 0, 'ten seconds off is nothing');
  const again = y.join('anna'); assert.equal(again.take('room')[0].host, 'anna'); again.drop();
  keep(17, b, c); assert.deepEqual(c.take('host').map(m => m.f), ['bert']);
  assert.equal(y.join('anna').take('room')[0].host, 'bert', 'back too late to carry on');
  b.say({ k: 'bye' }); assert.deepEqual(c.take('host').map(m => m.f), ['anna'], 'gone at once if they leave');
  b.take(); const d = y.join('dave'); d.take(); c.say({ k: 'w', t: 1 }); assert.equal(d.got.length, 0, 'only the host moves the animals');
});

test('a host with the game in the background hands the yard on, and old sounds aren’t kept for anyone', () => {
  const y = yard(), a = y.join('anna'), b = y.join('bert');
  const go = (secs, ...busy) => { for (let i = 0; i < secs; i++) { y.go(1000); for (const p of [a, b]) p.say(busy.includes(p) ? { k: 's' } : { k: 'clk', c: 1 }); } };
  go(20); assert.equal(b.take('host').length, 0, 'both in the background: nobody better to give it to');
  go(10, a, b); go(14, b); assert.equal(b.take('host').length, 0);
  go(3, b); assert.deepEqual(b.take('host').map(m => m.f), ['bert']); assert.deepEqual(a.take('host').map(m => m.f), ['bert'], 'and they’re told');
  b.drop(); a.say({ k: 'snd', n: 'bang' }); a.say({ k: 'seat', a: 'enter' });
  assert.deepEqual(y.join('bert').got.map(m => m.k), ['room', 'seat']);
});

/* ---------- laps ---------- */
const real = (() => { const b = bot('bmw', { pace: 1 }); b.step(60000); return b.laps[1].map(s => s*1000); })();

test('a lap that was really driven counts, and an impossible one doesn’t', () => {
  const lap = { c: 'ground', a: 'bmw', ms: real.at(-1), cp: real };
  assert.ok(lap.ms > 18000 && lap.ms < 30000, 'the test lap took '+lap.ms);
  assert.equal(lapFault(lap), '');
  const quick = k => ({ ...lap, ms: lap.ms*k, cp: real.map(t => t*k) });
  assert.equal(lapFault(quick(.4)), 'too fast'); assert.equal(lapFault(quick(.01)), 'too fast between checkpoints'); assert.equal(lapFault(quick(.7)), '');
  assert.match(lapFault({ ...lap, cp: real.slice(1) }), /missed/); assert.match(lapFault({ ...lap, cp: real.with(4, NaN) }), /add up/);
  assert.match(lapFault({ ...lap, cp: real.with(3, real[5]) }), /order/); assert.match(lapFault({ ...lap, ms: 5000 }), /add up/);
  assert.match(lapFault({ ...lap, cp: real.with(4, real[5]-20) }), /too fast between/, 'one leg in no time');
  assert.match(lapFault({ ...lap, a: 'dozer' }), /too fast/); assert.match(lapFault({ ...lap, a: 'ute' }), /wrong vehicle/); assert.match(lapFault({ ...lap, c: 'moon' }), /no such/);
  assert.match(lapFault({ ...lap, c: '__proto__' }), /no such/); assert.match(lapFault(undefined), /no such/);
  for (const C of Object.values(COURSES)) for (const a of C.who) assert.ok(quickest(C, a).lap > 5000);
});

test('the server answers every lap, however often it’s sent, and keeps the best', () => {
  const saved = [], y = yard({ save: b => saved.push(JSON.stringify(b)) }), a = y.join('anna'), b = y.join('bert'); a.take(); b.take();
  const lap = (id, k = 1) => ({ k: 'lap', id, c: 'ground', a: 'bmw', ms: real.at(-1)*k, cp: real.map(t => t*k) });
  a.say(lap('one')); a.say(lap('one')); assert.deepEqual(a.take('lapok').map(m => m.id), ['one', 'one']);
  assert.equal(b.take('rec').length, 1, 'one record, not two');
  b.say(lap('two', 1.2)); assert.equal(b.take('lapok').length, 1); assert.equal(a.take('rec').length, 1); assert.equal(a.take('rec').length, 0, 'slower: no record');
  b.say(lap('three', .3)); assert.deepEqual(b.take('lapno'), [{ k: 'lapno', id: 'three', why: 'too fast' }]);
  b.say(lap('four', .9)); assert.deepEqual(y.room.best.ground.bmw, ['bert', Math.round(real.at(-1)*.9)]); assert.equal(saved.length, 2);
  assert.deepEqual(y.join('cara').take('room')[0].best.ground.bmw[0], 'bert');
});

test('a lap has to match where the server saw the car', () => {
  const y = yard(), a = y.join('anna'), room = a.take('room')[0], driver = bot('bmw', { pace: 1 });
  let seq = 0; const at = [], points = COURSES.ground.pts; y.go(1000);
  const drive = (ms, online = true) => { for (let t = 0; t < ms; t += 50) { driver.step(50); y.go(50); if (online) a.say(driver.update(++seq, y.t)); } };
  while (driver.laps.length < 1) drive(50);
  const t0 = y.t, before = driver.laps.length; while (driver.laps.length < before+1) drive(50);
  const cp = driver.laps.at(-1).map(s => s*1000), good = { k: 'lap', c: 'ground', a: 'bmw', ms: cp.at(-1), cp, born: room.born, at: [t0, ...cp.map(t => t0+t)] };
  a.say({ ...good, id: 'mine' }); assert.deepEqual(a.take('lapok').map(m => m.id), ['mine']);
  // The same lap, claimed for a time when the car was somewhere else on the track.
  a.say({ ...good, id: 'moved', at: good.at.map(t => t-4000) }); assert.match(a.take('lapno')[0].why, /wasn’t at/);
  // Half of it out of touch: the half that was seen still has to be right, and it is.
  const t1 = y.t, laps = driver.laps.length; drive(6000); drive(10000, false); while (driver.laps.length < laps+1) drive(50);
  const cp2 = driver.laps.at(-1).map(s => s*1000);
  a.say({ ...good, id: 'gap', ms: cp2.at(-1), cp: cp2, at: [t1, ...cp2.map(t => t1+t)] }); assert.deepEqual(a.take('lapok').map(m => m.id), ['gap']);
  assert.equal(points.length, cp.length);
  // Helped round by a reset.
  const [x, z] = points[3]; y.go(50); a.say(car(++seq, y.t, { x: x*100, z: z*100, flags: FLAG.jump })); y.go(50);
  a.say({ ...good, id: 'reset', at: [y.t-cp.at(-1)-1, ...cp.map(t => y.t-cp.at(-1)-1+t)] }); assert.match(a.take('lapno')[0].why, /somewhere else|wasn’t at/);
});

test('laps stay on the device until there’s an answer', () => {
  let disk = null; const book = () => new LapBook(() => JSON.parse(disk || 'null'), laps => { disk = JSON.stringify(laps); });
  const sent = [], up = { up: true, send: m => sent.push(m.id) }, first = book(); first.add({ c: 'ground', a: 'bmw', ms: 1 });
  const id = first.laps[0].id;
  first.send({ up: false }, 0); assert.equal(sent.length, 0);
  const later = book(); assert.equal(later.laps[0].id, id, 'still there after closing the game');
  later.send(up, 0); later.send(up, 5000); assert.equal(sent.length, 1); later.send(up, 10000); assert.deepEqual(sent, [id, id]);
  later.send({ up: false }, 11000); later.send(up, 12000); assert.equal(sent.length, 3, 'straight away once it’s back');
  assert.equal(later.answered('other'), null); assert.equal(later.answered(id).ms, 1); assert.equal(book().laps.length, 0);
});

/* ---------- over real connections ---------- */
test('twenty cars use under 60 KB a second each, and none of it goes missing', async t => {
  const server = await serve({ port: 0 }); t.after(() => server.close());
  const names = ['bmw', 'suv', 'ute', 'buggy', 'trophy'], url = 'ws://localhost:'+server.port, links = [];
  for (let i = 0; i < 20; i++) {
    const clock = new SharedClock(), p = { heard: 0, bad: 0, from: new Set(), clock, bot: bot(names[i%5], { from: i%11, pace: .5+.02*i }), seq: 0, sent: 0 };
    p.link = await joinServer(url, { code: 'TEST', id: 'player'+i, key: 'secret-'+i, run: 1, name: 'Player '+i, clock,
      onMessage: m => { if (m.k !== 'c') return; p.heard++; p.from.add(m.f); if (!readCar(m.c)) p.bad++; } });
    links.push(p);
  }
  await wait(300); assert.equal(links[0].link.room.players.length, 20);
  let longest = 0; const drive = () => { for (const p of links) { p.bot.step(50); const u = p.bot.update(++p.seq, p.clock.stamp(performance.now())); longest = Math.max(longest, JSON.stringify(u).length); p.link.car(u); p.sent++; } };
  const use = () => [...server.sockets].map(s => [s.sock.bytesRead, s.sock.bytesWritten]);
  const timer = setInterval(drive, 50); t.after(() => clearInterval(timer));
  await wait(500); const start = use(), at = performance.now(); await wait(4000);
  const secs = (performance.now()-at)/1000, used = use().map(([r, w], i) => (r+w-start[i][0]-start[i][1])/secs/1000);
  clearInterval(timer); await wait(200);
  t.diagnostic(`each player: ${Math.min(...used).toFixed(1)} to ${Math.max(...used).toFixed(1)} KB/s, longest update ${longest} bytes`);
  assert.ok(Math.max(...used) < 45, 'cars alone: '+Math.max(...used).toFixed(1)+' KB/s'); assert.ok(longest < LIMITS.car, longest+' bytes');
  const total = links.reduce((n, p) => n+p.sent, 0);
  for (const p of links) { assert.equal(p.heard, total-p.sent); assert.equal(p.from.size, 19); assert.equal(p.bad, 0); p.link.close(); }
  await wait(100); assert.equal(server.rooms.get('TEST').empty, true);
});

test('a dropped connection comes back by itself, with what mattered', async t => {
  let server = await serve({ port: 0 }); const port = server.port; t.after(() => server.close());
  const got = [], rooms = [], states = [], clock = new SharedClock();
  const a = await joinServer('ws://localhost:'+port, { code: 'TEST', id: 'anna', key: 'secret-anna', run: 1, name: 'Anna', clock, onMessage: () => {}, onRoom: (r, again) => rooms.push(again), onState: s => states.push(s) });
  const b = await joinServer('ws://localhost:'+port, { code: 'TEST', id: 'bert', key: 'secret-bert', run: 1, name: 'Bert', clock: new SharedClock(), onMessage: m => got.push(m) });
  await wait(200); assert.ok(clock.ready); assert.ok(Math.abs(clock.at(performance.now()) - (Date.now()-a.room.born)) < 30, 'the clocks agree');
  for (const s of server.sockets) s.sock.destroy();              // the line goes dead
  await wait(50); assert.equal(a.up, false); a.send({ k: 'vdmg', f: 'anna', n: 7 }); a.send({ k: 's', f: 'anna' }, true);
  await wait(1600); assert.equal(a.up, true); assert.equal(b.up, true); assert.deepEqual(rooms, [false, true]); assert.deepEqual(states.slice(-2), ['reconnecting', 'connected']);
  a.send({ k: 'chat', f: 'anna', t: 'back' }); await wait(100);
  assert.deepEqual(got.map(m => m.k).filter(k => ['vdmg', 's', 'chat'].includes(k)), ['vdmg', 'chat']);
  a.close(); b.close();
});
