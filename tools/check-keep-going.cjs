// Nothing should cost you your place on a phone: not a mistake in one frame, not a sound that won't start, not the page being closed.
// The browser really does kill the page's process here, which is what an iPhone does when it wants the memory back.
// (The graphics being taken away is in check-graphics.cjs.) Local server on port 3000; three browsers at once, a bit over a minute.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), path = require('node:path'), url = require('node:url');
const PORT = process.env.PORT || 3000, nap = ms => new Promise(r => setTimeout(r, ms));

/* ---------- the rules, on their own ---------- */
async function rules() {
  const { makePlace, makeSteady, stopLine } = await import(url.pathToFileURL(path.join(__dirname, '../keep-going.mjs')));
  const store = () => { const m = new Map(); return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { if (store.full?.includes(k)) throw new Error('full'); m.set(k, v); } }; };
  let T = 1.8e12; const now = () => T, open = (s, alone = true) => makePlace(s, now).start(alone), note = { me: { p: [1, 2, 3, 0] }, at: 'the yard' };
  // play for so many seconds, saving as it goes, then it ends some way or other
  const play = (P, up, how) => { T += up * 1000; P.save(note, up, { yard: { a: up }, trail: [[up]] }); how?.(P); T += 2000; };
  let s = store(), P = open(s); assert.equal(P.last, null); play(P, 300); P = open(s); assert.deepEqual([P.why, P.n, P.last.me.p[0], P.yard.a, P.trail[0][0]], ['closed', 1, 1, 300, 300], 'killed: it carries on');
  play(P, 300, p => p.leave()); P = open(s); assert.deepEqual([P.last, P.n, P.why], [null, 0, ''], 'left on purpose: a fresh start');
  play(P, 300, p => { p.leave(); p.save({ ...note, hid: 1 }, 301); }); assert.equal(open(s).last, null, 'told it’s hidden after saying goodbye: still a goodbye');
  s = store(); P = open(s); play(P, 300, p => { p.leave(); p.stay(); }); assert.equal(open(s).why, 'closed', 'only put to one side, then killed');
  s = store(); P = open(s); play(P, 300, p => p.save({ ...note, hid: 1 }, 301)); P = open(s); assert.deepEqual([P.why, P.yard.a], ['away', 300], 'killed in the background: and the big note still goes with the small one');
  // quick ones in a row: put back twice, then not, then after a good run it's forgotten
  s = store(); P = open(s); const seen = []; for (let i = 0; i < 4; i++) { play(P, 20); P = open(s); seen.push([P.n, !!P.last, P.tired]); } assert.deepEqual(seen, [[1, true, false], [2, true, true], [3, false, true], [4, false, true]]); play(P, 200); P = open(s); assert.deepEqual([P.n, !!P.last, P.tired], [1, true, false]);
  s = store(); P = open(s); play(P, 20, p => p.leave('stuck')); P = open(s); assert.ok(P.last); play(P, 20, p => p.leave('stuck')); P = open(s); assert.deepEqual([P.n, P.last], [2, null], 'stuck twice: what was put back may be what’s doing it');
  s = store(); P = open(s); play(P, 20); play(P, 40, p => p.leave('pick')); P = open(s); assert.deepEqual([P.why, P.n, !!P.last, P.stops().length], ['pick', 0, true, 0], 'a new graphics setting isn’t a stop');
  // closed before it's up: what there was to put back is kept, and so is the count
  s = store(); P = open(s); play(P, 300); P = open(s); T += 5000; P = open(s); assert.deepEqual([P.why, P.n, P.last.me.p[0], P.yard.a], ['loading', 2, 1, 300]); P.leave(); P = open(s); assert.deepEqual([!!P.last, P.yard.a], [true, 300], 'reloaded by an impatient player');
  // a second one open, an old note, rubbish in the storage, no storage, a full one
  s = store(); P = open(s); play(P, 300); const Q = open(s, false); assert.equal(Q.last, null); Q.save(note, 5, { yard: 1 }); assert.equal(open(s).yard.a, 300, 'a second tab leaves the note alone');
  s = store(); P = open(s); play(P, 300); T += 13 * 36e5; assert.equal(open(s).last, null, 'half a day later'); for (const bad of ['{', '7', 'null', '{"v":1}', '{"v":2,"t":' + T + '}']) { s = store(); s.setItem('wfy.here', bad); s.setItem('wfy.stops', bad); P = open(s); assert.equal(P.last, null); play(P, 300); assert.ok(open(s).last); }
  P = open(null); play(P, 100); P.leave(); assert.deepEqual(P.stops(), []); s = store(); P = open(s); play(P, 300); P = open(s); store.full = ['wfy.yard']; play(P, 300); store.full = null; P = open(s); assert.equal(P.yard, null, 'a big note that wouldn’t fit isn’t swapped for an old one'); assert.ok(P.last);
  assert.match(stopLine({ t: T, why: 'closed', up: 300, at: 'the yard, on foot, Normal', lost: 2, slip: 'oh no' }, () => 'Mon 3:10 pm'), /^Mon 3:10 pm · closed by the phone while you were playing · 5 min in · the yard, on foot, Normal · graphics lost 2 times · oh no$/);
  // a frame that goes wrong is skipped. Nothing but wrong for three seconds is stuck
  let t = 0, stuck = 0; const told = [], S = makeSteady({ stuck: () => stuck++, now: () => t, tell: e => told.push(e.message) }), bad = () => { throw new Error('no good'); };
  for (let i = 0; i < 600; i++) { t += 16; S.run('frame', i % 5 ? bad : () => {}); } assert.deepEqual([stuck, told.length], [0, 1], 'four in five wrong, and it carries on'); for (let i = 0; i < 180; i++) { t += 16; S.run('frame', bad); } assert.equal(stuck, 0); for (let i = 0; i < 20; i++) { t += 16; S.run('frame', bad); } assert.equal(stuck, 1);
  // with the graphics gone, anything that draws trips: that's nobody's mistake
  let gone = true; const G = makeSteady({ stuck: () => stuck++, now: () => t, tell: e => told.push(e.message), off: () => gone }), draws = G.tough(bad); for (let i = 0; i < 600; i++) { t += 16; G.run('frame', bad); draws(); } assert.deepEqual([stuck, told.length, G.n, G.slips.length], [1, told.length, 0, 0]); gone = false; G.run('frame', bad); assert.equal(G.n, 1);
  let tries = 0; const part = S.tough(() => { tries++; throw new Error('part'); }); for (let i = 0; i < 400; i++) { t += 16; part(); } assert.equal(tries, 201, 'a part that never works is left be for a bit'); t += 10000; part(); assert.equal(tries, 202); assert.equal(S.tough((a, b) => a + b)(2, 3), 5);
}

/* ---------- in the game ---------- */
const install = () => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), r1 = v => Math.round(v * 10) / 10; window.realFrame = frame;
  window.kg = {
    // the real loop, just not drawing
    go() { drawFrame = () => {}; SY.book.open = () => true; if (!this.on) this.on = setInterval(() => realFrame(), 16); },
    get up() { return !!__game.ready && GS.ready && HV.ready && CF.ready && MT.ready && MM.ready && AG.ready && DM.ready && !!M8.model && !!cpC()?.ready && STRUCTS.ready && $('loader').classList.contains('done') && !HR.yard; },
    seed() {
      for (const [n, x, z, yaw] of [['bmw', 150, 20, 1.2], ['tractor', 122, 62, -2], ['scooter', 172, 62, .4]]) { const s = VEH[n].state; s.car = null; s.pos.set(x, groundAt(x, z, 30, 0), z); s.yaw = yaw; for (let i = 0; i < 30; i++) npcDrive(VEH[n], 1 / 60, 0, 0); s.v = s.vx = s.vz = 0; }
      const I = IMPL.list[2]; I.hitch.x -= 9; I.hitch.z += 7; I.yaw = .8; I.last = null; implPlace(I); __game.enterNow('tractor'); const J = IMPL.list[0]; J.hitch.set(S.pos.x - Math.sin(S.yaw) * 2, S.pos.y + .5, S.pos.z - Math.cos(S.yaw) * 2); J.yaw = S.yaw; setImpl('tractor', J); exitInstant();
      addToPile(50, 30, 6); dmgPop('suv', 0); GS.want = 1; doorTo(VEH.bmw, true, VEH.bmw.door); TIP.load = 9; TIP.free = true; TB.ext = 1.6; teleApply(); CP.acc = 780; yardPlaceModule(['sample', 30, 1, 50, 0, 0, 0, 1, 0, 0, 0, 1, 0]); const T = yardTrailer(); T[5][0] = 1; yardSetTrailer(T);
      wpnVehDamage(VEH.trophy, 9999, V(0, -1, 0), 'boom'); const b = VEH.bmw.model.root; b.updateWorldMatrix(true, true); damageContact(VEH.bmw, VEH.bmw.state, b.localToWorld(V(.4, .65, VEH.bmw.spec.front - .22)), V(0, 0, -1).transformDirection(b.matrixWorld), 150, 15, true);
      const wall = p => p.kind === 'wall' && !p.fixed && p.obj, part = STRUCTS.groups.find(g => g.D && !g.keep && g.parts.some(wall)).parts.find(wall); part.alive = false; part.obj.visible = false; STRUCTS.dirty = true;
      const c = (x, z) => V(x, 0, z); for (let i = 0; i < 40; i++) cultAdd(IMPL.list[0], c(-100 + i * 2, -100), c(-98 + i * 2, -100), c(-100 + i * 2, -98), c(-98 + i * 2, -98), 0);
      for (let k = 4000; k < 4130; k++) cfPick(k); { const a = HARV.snapshot(), b = new Uint8Array(Math.ceil(HV.total / 8)); b.fill(255, 40, 60); a[0] = cropBits(b); a[a.length - 4] = 3000; HARV.restore(a); }
      wpnTake('shotgun'); WPN.ammo.shotgun = 17; WX.hour = 20.5; WX.mode = 'storm'; WX.cycle = false; WX.dirty = true; const d = VEH.duster.st; d.pos.y += 60; d.landed = false; placeAircraft(VEH.duster); __game.enterNow('buggy'); S.car = null; S.pos.set(140, groundAt(140, 90, 30, 0), 90); S.yaw = 2; HR.up = 200;
    },
    // everything that was put about, as it is now
    get all() {
      const at = s => [r1(s.pos.x), r1(s.pos.z), r1(((s.yaw % 6.2832) + 6.2832) % 6.2832)];
      return { you: activeName, at: at(S), cars: Object.fromEntries(['bmw', 'tractor', 'scooter', 'mack'].map(n => [n, at(VEH[n].state)])), wreck: !!VEH.trophy.wrecked, flat: DMG.v.suv?.tyres?.map(t => +t.popped).join(''), dents: DMG.v.bmw?.contacts?.length || 0, door: !!VEH.bmw.door.tgt,
        tools: IMPL.list.slice(0, 3).map(I => [implOwner(I) || '', r1(I.hitch.x), r1(I.hitch.z)]), pile: r1(PILES[0]?.vol || 0), shed: GS.want, load: TIP.load, arm: r1(TB.ext), picked: CP.acc, modules: CP.mods.map(m => m.netId), trailer: M8.slots.filter(Boolean).length, broken: yardStructures().broken, worked: CULT.used, cotton: CF.total - CF.left, wheat: [HV.total - HARV.state.left, HARV.state.litres], gun: [WPN.owned.shotgun, WPN.ammo.shotgun], sky: [WX.hour, WX.mode] };
    },
    get told() { return [HERE.on, HERE.why, HERE.n, !!HERE.last]; }, toast() { return $('toast').textContent; }, get stopped() { return !$('lerr').hidden || !$('loader').classList.contains('done') || goingAgain; },
    mission() { return SY.run && !SY.busy ? [SY.M.id, SY.run.i, SY.x0, [...SY.bill0]] : null; }, start(id, i) { syStart(id, i); }, earn() { SY.x0 = [true, false]; SY.bill0.set('One shed door', 120); }, save() { hereSave(true); }, clock() { return WX.t; }, ev: s => eval(s),
  };
  function exitInstant() { setActive('foot'); standFarmerAt({ x: 130, y: groundAt(130, 70, 30, 0), z: 70 }, 0); }
};
async function device() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }), ctx = await browser.newContext({ isMobile: true, hasTouch: true, viewport: { width: 640, height: 300 } }), errors = [];
  await ctx.addInitScript(() => { for (const [k, v] of Object.entries({ 'wfy.sound': '0', 'wfy.adult': '1', 'wfy.gfx': 'low' })) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  const address = `http://127.0.0.1:${PORT}/?solo=1`; await ctx.route(address, async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace('renderer.setAnimationLoop(frame);', `(${install})();`) }); });
  const up = async page => { await page.waitForFunction(() => window.kg && __game.ready, null, { timeout: 90000 }); await page.evaluate(() => kg.go()); await page.waitForFunction(() => kg.up || kg.mission(), null, { timeout: 60000 }); return page; };
  const open = async () => { const page = await ctx.newPage(); page.on('pageerror', e => { if (!/on purpose|^undefined$/.test(e.message)) errors.push(e.stack || e.message); }); await page.goto(address, { waitUntil: 'domcontentloaded' }); return up(page); };
  const kill = async page => { const c = await ctx.newCDPSession(page); c.send('Page.crash').catch(() => {}); await nap(700); await page.close().catch(() => {}); };
  return { open, up, kill, errors, close: async () => { await browser.close(); assert.deepEqual(errors, []); } };
}
const checks = {
  async 'the rules'() { await rules(); },
  async 'the page is killed: everything goes back where it was'() {
    const D = await device(); let p = await D.open(); assert.deepEqual(await p.evaluate(() => kg.told), [true, '', 0, false]); await p.evaluate(() => kg.seed()); await nap(1500); const was = await p.evaluate(() => { kg.save(); return kg.all; });
    assert.ok(was.wreck && was.dents && was.door && was.tools[0][0] === 'tractor' && was.broken.length && was.worked >= 40 && was.cotton >= 130 && was.wheat[0] === 160 && was.wheat[1] === 3000 && was.trailer && was.flat.includes('1'), JSON.stringify(was));
    const size = await p.evaluate(() => ['wfy.here', 'wfy.yard', 'wfy.trail'].map(k => localStorage[k].length)); assert.ok(size[0] < 2500 && size[1] < 60000, size.join()); await D.kill(p); p = await D.open(); await nap(800);
    const now = await p.evaluate(() => kg.all), near = (a, b, what) => { if (typeof a === 'number') assert.ok(Math.abs(a - b) <= .31, `${what}: ${a} then, ${b} now`); else if (a && typeof a === 'object') for (const k of Object.keys(a)) near(a[k], b?.[k], what + '.' + k); else assert.equal(b, a, what); }; near(was, now, 'yard');
    assert.deepEqual(await p.evaluate(() => kg.told), [true, 'closed', 1, true]); assert.match(await p.evaluate(() => localStorage['wfy.stops']), /"why":"closed"/);
    // the plane was up: it's come down underneath
    assert.ok(await p.evaluate(() => { const d = kg.ev('VEH.duster.st'); return d.landed && d.pos.y < kg.ev('homeY(VEH.duster.st.pos.x, VEH.duster.st.pos.z)') + 1.5; }));
    // reloaded on purpose: a fresh start, like always
    await p.reload({ waitUntil: 'domcontentloaded' }); await D.up(p); assert.deepEqual(await p.evaluate(() => [kg.told, kg.all.you]), [[true, '', 0, false], 'foot']); await D.close();
  },
  async 'killed in the middle of a mission: the same part of it, with what you’d got'() {
    const D = await device(); let p = await D.open(); await p.evaluate(() => kg.start('royal', 1)); await p.waitForFunction(() => kg.mission(), null, { timeout: 40000 }); await p.evaluate(() => { kg.earn(); kg.ev('HR.up = 200; void 0'); }); await nap(400); await p.evaluate(() => kg.save()); await D.kill(p);
    p = await D.open(); await p.waitForFunction(() => kg.mission(), null, { timeout: 60000 }); assert.deepEqual(await p.evaluate(() => kg.mission()), ['royal', 1, [true, false], [['One shed door', 120]]]); await D.close();
  },
  async 'mistakes, sounds and stray errors don’t stop it; stuck for good starts it again'() {
    const D = await device(); let p = await D.open(); const goes = async (what, ms = 2500) => { const t = await p.evaluate(() => kg.clock()); await nap(ms); const d = await p.evaluate(() => kg.clock()) - t; assert.ok(d > ms / 1000 * .5, `${what}: only ${d.toFixed(1)} s went by`); assert.ok(!await p.evaluate(() => kg.stopped), what); };
    await p.evaluate(() => { const s = kg.ev('snVisual'); window.back = () => { kg.ev('snVisual = window.sn0; void 0'); }; window.sn0 = s; kg.ev('snVisual = STEADY.tough(() => { throw new Error("a part, on purpose"); }); void 0'); }); await goes('a part of the world that always breaks'); await p.evaluate(() => back());
    await p.evaluate(() => { window.k = 0; window.f0 = kg.ev('fmxCine'); kg.ev('fmxCine = () => { if (++window.k % 2) throw new Error("every other frame, on purpose"); }; void 0'); }); await goes('every other frame'); await p.evaluate(() => kg.ev('fmxCine = window.f0; void 0'));
    await p.evaluate(() => { kg.ev('setSound(true); void 0'); }); await nap(300); await p.evaluate(() => { kg.ev(`AU.ctx.resume = () => Promise.reject(new DOMException('no sound, on purpose', 'InvalidStateError')); AU.ctx.suspend = () => { throw new Error('no, on purpose'); }; soundGo(true); soundGo(false); void 0`); dispatchEvent(new Event('pointerdown')); Promise.reject(new Error('a promise, on purpose')); setTimeout(() => { throw new Error('a stray one, on purpose'); }); Promise.reject(); }); await goes('sound that won’t start, and stray errors');
    await p.evaluate(() => { kg.ev('advanceWorld = () => { throw new Error("stuck, on purpose"); }; void 0'); window.old = true; }); await p.waitForFunction(() => !window.old, null, { timeout: 20000, polling: 200 }).catch(() => assert.fail('it never started again')); await D.up(p); assert.deepEqual(await p.evaluate(() => kg.told), [true, 'stuck', 1, true]); await D.close();
  },
};
(async () => { const began = Date.now(), [first, ...rest] = Object.keys(checks), run = name => checks[name]().then(() => console.log(`ok   ${name} (${((Date.now() - began) / 1000).toFixed(0)} s)`), e => { process.exitCode = 1; console.log(`FAIL ${name}\n${e.stack}`); }); await run(first); await Promise.all(rest.map(run)); process.exit(); })();
