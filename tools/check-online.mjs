// The real game in two windows, playing together through the yard server over a slow, uneven line.
// With Playwright and Chromium available, run node tools/check-online.mjs. It takes about a minute and a half.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve } from '../server/node.mjs';
import { joinServer } from '../server-link.mjs';
import { SharedClock } from '../multiplayer.mjs';
import { AT, FLEET, LIMITS } from '../yard-rules.mjs';
import { bot } from './yard-bots.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const wait = ms => new Promise(done => setTimeout(done, ms)), lost = { on: false }, heard = new Set(), began = performance.now();
const say = text => console.log(`${((performance.now()-began)/1000).toFixed(0).padStart(3)} s  ${text}`);

// 40 to 100 ms there, the same back, and every few seconds nothing gets through for 220 ms. Nothing overtakes.
// Whoever drives the BMW can lose their connection altogether, and gets nowhere trying again until it's back.
let slow = true;
function line(way) {
  let who = '';
  const lane = pass => { let free = 0, stall = performance.now()+1000+3000*Math.random();
    return (text, then = pass) => { const now = performance.now(); if (now > stall) { if (slow) free = Math.max(free, now+220); stall = now+1500+2500*Math.random(); }
      free = Math.max(free, now + (slow ? 40+60*Math.random() : 5)); setTimeout(then, free-now, text); }; };
  const there = lane(way.in), back = lane(way.out);
  return { in: text => { if (!who) { who = JSON.parse(text).name; (cuts[who] ||= new Set()).add(way.cut); } if (lost.on && who === 'Angus') return way.cut(); there(text); for (const f of heard) f(who, text); }, out: text => back(text), closed: done => there('', done) };
}
const cuts = {};

async function game(browser, url) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } }), errors = page.errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/net::/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(() => { (localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1')); localStorage.setItem('wfy.gfx', 'normal'); });
  await page.route(/^https?:\/\/(?!localhost)/, route => route.abort());
  // Everything but the drawing. What's needed of the game's insides is reached through run().
  await page.route(url, async route => { const response = await route.fetch(), html = await response.text();
    assert.ok(html.includes('renderer.setAnimationLoop(frame);'));
    await route.fulfill({ response, body: html.replace('renderer.setAnimationLoop(frame);', 'drawFrame = () => {}; window.run = code => eval(code); window.each = null; window.after = null; window.go = () => setInterval(() => { each?.(); frame(); after?.(); }, 16);') }); });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game?.ready && __game.VEH.bmw.doors, null, { timeout: 90000 });
  await page.evaluate(() => go()); page.run = code => page.evaluate(code => run(code), code); return page;
}
const until = async (page, code, most, what) => { const end = performance.now()+most; for (;;) { const got = await page.run(code); if (got) return got; assert.ok(performance.now() < end, what || code); await wait(50); } };

const turned = a => Math.atan2(Math.sin(a), Math.cos(a));
// Where Angus's car really was, against where Matt saw it. The most it moved in one frame that it shouldn't have, and the most it was out.
function judge(path, seen, end = path.at(-1)[0]) {
  const where = t => { let lo = 0, hi = path.length-1; while (hi-lo > 1) { const mid = (lo+hi) >> 1; if (path[mid][0] <= t) lo = mid; else hi = mid; } const a = path[lo], b = path[hi], k = Math.min(1, Math.max(0, (t-a[0])/(b[0]-a[0] || 1))); return [a[1]+(b[1]-a[1])*k, a[2]+(b[2]-a[2])*k, a[3]+turned(b[3]-a[3])*k]; };
  let skip = 0, twist = 0, off = 0, frames = 0, far = 0;
  for (let i = 1; i < seen.length; i++) {
    const a = seen[i-1], b = seen[i]; if (!a || !b || a[0] < path[0][0]+300 || b[0] > end) continue;
    const [x0, z0, w0] = where(a[0]), [x1, z1, w1] = where(b[0]); frames++; far += Math.hypot(b[1]-a[1], b[2]-a[2]);
    skip = Math.max(skip, Math.hypot((b[1]-a[1])-(x1-x0), (b[2]-a[2])-(z1-z0))); off = Math.max(off, Math.hypot(b[1]-x1, b[2]-z1));
    twist = Math.max(twist, Math.abs(turned(b[3]-a[3]-w1+w0))*180/Math.PI);
  }
  return { skip, twist, off, frames, far };
}

const server = await serve({ port: 0, line }), url = `http://localhost:${server.port}/?server&solo=1`, home = `ws://localhost:${server.port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWebSockets'] });
const crowd = [];
try {
  const [angus, matt] = await Promise.all([game(browser, url), game(browser, url)]); say('two games open');
  assert.ok(await angus.run(`MP.name = 'Angus'; mpStart(true, 'TEST', true)`)); assert.ok(await matt.run(`MP.name = 'Matt'; mpStart(false, 'TEST')`));
  await until(matt, `YARD.ready && MP.sync.ready && MP.peers.size === 1`, 8000); await until(angus, `MP.sync.ready && MP.peers.size === 1`, 8000); say('both in the yard');
  assert.ok(await angus.run('Math.max(-WB.x0, WB.x1, -WB.z0, WB.z1)') < LIMITS.far, 'the server lets them everywhere the map goes');
  const his = await angus.run('MP.me'), hers = await matt.run('MP.me');

  // Angus drives, Matt watches from the 4WD, and both keep track of where Angus's car is.
  await matt.run(`__game.enterNow('suv'); void 0`); await angus.run(`__game.enterNow('bmw'); window.path = []; after = () => path.push([MP.now, S.pos.x, S.pos.z, S.yaw]); void 0`);
  await matt.run(`window.seen = []; after = () => { const p = MP.peers.get('${his}'), v = VEH.bmw, r = v.model.root; seen.push(p && p.veh === 'bmw' && v.mp && !v.gone ? [p.time.time(MP.now), r.position.x, r.position.z, r.rotation.y] : null); }; void 0`);
  const drive = `(() => { const t0 = performance.now(); each = () => { const t = (performance.now()-t0)/1000; input.gas = t < 4 || (t > 6 && t < 9); input.gasAmt = 1; input.brake = t > 4 && t < 6; input.x = t < 1 ? 0 : .5*Math.sin(t*1.9); input.hb = t > 8.2 && t < 9; }; })()`;
  await angus.run(drive); await wait(11000);
  await angus.run(`each = null; input.gas = input.brake = input.hb = false; input.x = 0`);
  let s = judge(await angus.run('path'), await matt.run('seen'));
  say(`${s.far.toFixed(0)} m of driving over a slow line with stalls: the most the car skipped in one frame was ${(s.skip*100).toFixed(0)} cm and ${s.twist.toFixed(1)} degrees, and it was never more than ${s.off.toFixed(2)} m out`);
  assert.ok(s.far > 60 && s.frames > 250); assert.ok(s.skip < .2, 'jumped '+s.skip); assert.ok(s.twist < 5, 'twisted '+s.twist); assert.ok(s.off < 1.5, 'out by '+s.off);

  // A lap of the yard, carried round the line. The connection goes just before the end and stays gone for ten seconds.
  await angus.run(`(async () => { const { rails } = await import('/tools/yard-bots.mjs'), ride = rails(0, 25, { pace: .9 }); let was = performance.now(); step.bench = true;
    each = () => { const now = performance.now(), dt = Math.min(.1, (now-was)/1000), at = ride(dt); was = now; S.pos.set(at.x, groundAt(at.x, at.z, 6, 0), at.z); S.yaw = at.yaw; S.vx = at.vx; S.vz = at.vz; S.v = Math.hypot(at.vx, at.vz); S.air = false; S.vy = 0; }; path.length = 0; })()`);
  await matt.run('seen.length = 0'); await until(angus, `TR.c && TR.i === 10`, 40000, 'got round to the last checkpoint');
  s = judge(await angus.run('path'), await matt.run('seen')); say(`${s.far.toFixed(0)} m of a lap: skipped ${(s.skip*100).toFixed(0)} cm and ${s.twist.toFixed(1)} degrees at most`);
  assert.ok(s.far > 150); assert.ok(s.skip < .2, 'jumped '+s.skip); assert.ok(s.twist < 8, 'twisted '+s.twist);      // (rails turn more sharply than a car does)
  lost.on = true; for (const cut of cuts.Angus) cut(); const gone = performance.now(); say('Angus’s connection is gone');
  await until(angus, `LAPS.laps.length === 1`, 8000, 'finished the lap'); const lap = await angus.run('LAPS.laps[0]'); assert.equal(await angus.run('MP.lost'), true);
  assert.ok(performance.now()-gone < 9000, 'finished while the connection was down'); assert.ok(await angus.run(`JSON.parse(localStorage.getItem('wfy.laps')).length === 1`), 'kept on the device');
  await angus.run(`each = null; S.vx = S.vz = S.v = 0; step.bench = false`); await until(matt, `!!VEH.bmw.gone || !MP.peers.get('${his}')?.shown`, 9000, 'a car with nobody at the wheel for five seconds is hidden');
  await wait(Math.max(0, 10000-(performance.now()-gone))); assert.equal(await angus.run('LAPS.laps.length'), 1); lost.on = false;
  await until(angus, `!MP.lost && LAPS.laps.length === 0`, 12000, 'back in, and the server has the lap'); say(`back in the yard, and the server has the lap: ${(lap.ms/1000).toFixed(1)} s`);
  assert.deepEqual(server.rooms.get('TEST').best.ground.bmw, ['Angus', lap.ms]); await until(matt, `MP.tx.room.best.ground?.bmw?.[1] === ${lap.ms}`, 3000, 'Matt hears of the record');
  await until(matt, `(p => p && p.shown && p.veh === 'bmw' && !VEH.bmw.gone)(MP.peers.get('${his}'))`, 4000, 'and sees the car again');
  assert.equal(await angus.run('MP.host'), true, 'still running the yard');

  // Nobody gets round that fast.
  await angus.run(`LAPS.add({ c: 'ground', a: 'bmw', ms: 6000, cp: Array.from({ length: 11 }, (_, i) => Math.round((i+1)*6000/11)) }); LAPS.add({ c: 'ground', a: 'bmw', ms: ${lap.ms-500}, cp: ${JSON.stringify(lap.cp.slice(0, -2).concat(lap.ms-500))} })`);
  await until(angus, `LAPS.laps.length === 0`, 5000); assert.deepEqual(server.rooms.get('TEST').best.ground.bmw, ['Angus', lap.ms]); assert.match(await angus.run(`$('toast').textContent`), /didn’t count that lap/); say('an impossible lap and one that missed a checkpoint were refused');

  // Matt's sitting in the 4WD, and Angus runs into the back of it. Then they meet head on. (On flat ground, with nothing else in the way.)
  slow = false; for (const p of [angus, matt]) await p.run(`step.bench = true; each = null; window.put = (x, yaw, v, z = 20) => { S.pos.set(x, groundAt(x, z, 6, 0), z); S.yaw = yaw; S.vx = v*Math.sin(yaw); S.vz = v*Math.cos(yaw); S.v = v; S.r = 0; }; after = () => hits.push([S.pos.x, S.vx]); window.hits = []; void 0`);
  const still = ([x, yaw, , ...z]) => [x, yaw, 0, ...z], crash = async (a, b) => { await angus.run(`put(${still(a)}); void 0`); await matt.run(`put(${still(b)}); void 0`); await wait(700); await angus.run(`put(${a}); hits.length = 0; void 0`); await matt.run(`put(${b}); hits.length = 0; void 0`); await wait(2500);
    const near = await angus.run(`(hit => hit ? hit.depth : 0)(vehicleContact(footprint(S.pos.x, S.pos.z, S.yaw), vehicleOBB(VEH.suv)))`); assert.ok(near < .05, 'still inside each other by '+near);
    return [angus, matt].map(async p => { const h = await p.run('hits'); const at = h.findIndex((q, i) => i > 1 && Math.abs(q[1]-h[i-1][1]) > .5); assert.ok(at > 0, 'never felt it'); return { before: h[at-1][1], after: h[Math.min(at+4, h.length-1)][1] }; }); };      // (the hit can take two frames)
  let [me, him] = await Promise.all(await crash([114, Math.PI/2, 9], [128, Math.PI/2, 0]));
  say(`into the back of Matt at ${me.before.toFixed(1)} m/s: Angus is down to ${me.after.toFixed(1)}, and Matt’s shoved off at ${him.after.toFixed(1)}`);
  assert.ok(me.before > 6 && Math.abs(him.before) < .1); let bounce = (him.after-me.after)/me.before; assert.ok(bounce > .4 && bounce < .6, 'came apart at '+bounce.toFixed(2)+' of the speed they met at');
  [me, him] = await Promise.all(await crash([114, Math.PI/2, 8], [138, -Math.PI/2, 8]));
  say(`head on: ${me.before.toFixed(1)} and ${him.before.toFixed(1)} m/s, then ${me.after.toFixed(1)} and ${him.after.toFixed(1)}`);
  assert.ok(me.before > 5 && him.before < -5 && me.after < 0 && him.after > 0, 'both thrown back'); assert.ok(him.after-me.after < 6.5, 'but only so hard');
  // Now with both moving, over the slow line. On Matt's screen Angus is metres back and never gets to him, but he has to feel it all the same.
  slow = true; await matt.run(`each = () => { input.gas = S.v < 12; input.gasAmt = Math.min(1, Math.max(0, (12-S.v)*.6+.12)); }; void 0`);
  [me, him] = await Promise.all(await crash([1046, Math.PI/2, 18, 3000], [1060, Math.PI/2, 12, 3000]));
  say(`Angus rams Matt from behind: Angus drops from ${me.before.toFixed(1)} to ${me.after.toFixed(1)}, and Matt’s knocked from ${him.before.toFixed(1)} to ${him.after.toFixed(1)}`);
  const [heavy, heavier] = await angus.run('[VEH_MASS.bmw, VEH_MASS.suv]'), gave = (me.before-me.after)*heavy, got = (him.after-him.before)*heavier; assert.ok(gave > 4000 && Math.abs(got/gave-1) < .15, `gave ${gave.toFixed(0)}, got ${got.toFixed(0)}`);
  bounce = (him.after-me.after)/(me.before-him.before); assert.ok(bounce > .35 && bounce < .65, 'came apart at '+bounce.toFixed(2)); slow = false; await matt.run('each = null; input.gas = false; step.bench = false'); await angus.run('step.bench = false');

  // Eighteen more, all driving. They say what Matt's game says, on top of where their cars are.
  const fleet = FLEET.filter(n => ['tractor','tele','scooter','bike','dozer','dirtbike','buggy','trophy','picker','rx','exc','cx','mack','truck','monster'].includes(n));      // (not the ute: Madman would come after it)
  for (let i = 0; i < 18; i++) { const id = 'player'+String(i).padStart(2, '0'), clock = new SharedClock(), p = { id, clock, bot: bot(['bmw','suv','ute','buggy','trophy'][i%5], { from: i%11, pace: .5+.02*i }), seq: 0 };
    p.link = await joinServer(home, { code: 'TEST', id, key: 'secret-'+id, run: 1, name: 'Player '+i, clock, onMessage() {} }); p.link.send({ k: 'hi', f: id, run: 1, name: 'Player '+i }); crowd.push(p); }
  await wait(300); assert.equal(crowd[0].link.room.players.length, 20);
  heard.add((who, text) => { if (who !== 'Matt' || text[0] === '[') return; const m = JSON.parse(text); if (m.k === 's' || m.k === 'mx') for (const [i, p] of crowd.entries()) p.link.send({ ...m, f: p.id, run: 1, ...(m.a && { a: fleet[i%fleet.length], in: fleet[i%fleet.length] }) }, true); });
  await angus.run(drive.replace('t0 = performance.now()', 't0 = performance.now()-1e6').replace(/input\.gas = [^;]+;/, 'input.gas = true;').replace('input.hb = t > 8.2 && t < 9', 'input.brake = false')); await angus.run(`after = null`); await matt.run(`after = null; S.pos.x += 30; each = () => { input.gas = true; input.gasAmt = .5; input.x = .6; }; void 0`);
  const timer = setInterval(() => { for (const [i, p] of crowd.entries()) { p.bot.step(50); const u = p.bot.update(++p.seq, p.clock.stamp(performance.now())); u[AT.car] = FLEET.indexOf(fleet[i%fleet.length]); p.link.car(u); } }, 50);
  await wait(2500); const use = () => [...server.sockets].map(s => [s.sock.bytesRead, s.sock.bytesWritten]), start = use(), t0 = performance.now(); await wait(6000);
  const secs = (performance.now()-t0)/1000, used = use().map(([r, w], i) => (r+w-start[i][0]-start[i][1])/secs/1000), sent = use().map(([r], i) => (r-start[i][0])/secs/1000); clearInterval(timer);
  say(`20 cars: ${Math.min(...used).toFixed(1)} to ${Math.max(...used).toFixed(1)} KB/s each, all told (the host sends ${Math.max(...sent).toFixed(1)} of that, a guest ${Math.min(...sent).toFixed(1)})`);
  const all = await matt.run(`[...MP.peers.values()].filter(p => p.shown).length`); say(`Matt can see ${all} of them`);
  assert.ok(Math.max(...used) < 60, 'too much: '+Math.max(...used).toFixed(1)+' KB/s'); assert.equal(all, 19);

  // Angus goes, so the yard's Matt's to run, just as it was. Then Angus comes back as a guest.
  await angus.run(`each = null; input.gas = false; put(120, 0, 0); void 0`); await wait(300);
  await angus.run(`for (const n of NPC.list) n.vehT = 1e9; __game.exit(); wxSet('storm'); void 0`);      // (vehT: and the locals keep their hands off it)
  await until(matt, `WX.mode === 'storm' && !VEH.bmw.mp`, 6000, 'the yard is the same for both'); const parked = await matt.run('[VEH.bmw.state.pos.x, VEH.bmw.state.pos.z]');
  await angus.run('mpLeave(true); void 0'); await until(matt, 'MP.host && !MPW.cli', 3000, 'Matt has the yard'); await wait(500);
  const near = at => Math.hypot(at[0]-parked[0], at[1]-parked[1]) < 1.5; assert.equal(await matt.run('WX.mode'), 'storm'); assert.ok(near(await matt.run('[VEH.bmw.state.pos.x, VEH.bmw.state.pos.z]')), 'the BMW is where Angus left it');
  assert.ok(await angus.run(`mpStart(false, 'TEST')`)); await until(angus, `YARD.ready && !MP.host && MP.peers.size > 10`, 8000, 'Angus is back in'); await wait(500);
  assert.equal(await angus.run('WX.mode'), 'storm'); assert.ok(near(await angus.run('[VEH.bmw.state.pos.x, VEH.bmw.state.pos.z]')), 'still there'); say('Angus left and Matt had the yard, as it was. Angus came back as a guest');
  assert.deepEqual([angus.errors, matt.errors], [[], []]); say('all good');
} finally { for (const p of crowd) p.link.close(); await browser.close(); await server.close(); }
