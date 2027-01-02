// Serve the checkout on port 3000. Set CHROMIUM_PATH for system Chromium.
// Where the drone scan stops and the paddocks start: nothing to stop you going from one to the other, no step to fall off, water you can't drive into, and a strip Angus's plane can use.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

function install() {
  const press = (gas = 0, steer = 0, brake = false) => { input.gas = gas > 0; input.gasAmt = gas; input.x = steer; input.y = drift.on ? 0 : gas; input.brake = brake; input.hb = false; };
  const put = (x, z, yaw, v = 0) => {
    S.pos.set(x, groundAt(x, z, EDGE.out(x, z) < 20 ? 6 : 3, 0), z); S.yaw = yaw; S.v = v; S.vx = v * Math.sin(yaw); S.vz = v * Math.cos(yaw);
    for (const k of ['r', 'steer', 'pitch', 'roll', 'bodyRoll', 'bodyPitch', 'rollV', 'bpV', 'sus', 'susV', 'gVel', 'vy', 'pitchV', 'shake']) S[k] = 0;
    S.air = false; S.car = null;
  };
  const sit = name => { if (CARS[activeName]) { const h = HOME[activeName]; put(h.x, h.z, h.yaw); } setActive('foot'); vehFix(VEH[name], HOME[name].x, HOME[name].z, HOME[name].yaw); setActive(name); quietMode = true; };
  // a spot on the line, s metres along it, and which way's out
  const spot = s => { const [x, z] = EDGE.point(s), [a, b] = EDGE.point(s - 2), [c, d] = EDGE.point(s + 2), L = Math.hypot(c - a, d - b) || 1; let n = [(d - b) / L, -(c - a) / L]; if (insideYard(x + n[0] * 3, z + n[1] * 3)) n = [-n[0], -n[1]]; return { x, z, n, y: EDGE.at(s), at: m => [x + n[0] * m, z + n[1] * m] }; };
  // is there something real in a car's way (a tree, a shed, a tank) between there and there?
  const clear = (P, from, to) => { syncWalls(P.x, P.z); for (let m = from; m <= to; m += .5) { const [x, z] = P.at(m), y = groundAt(x, z, P.y + 2.4, -50); for (const k of [-1, 0, 1]) { const X = x + P.n[1] * k * 1.1, Z = z - P.n[0] * k * 1.1; if (y < -49 || WALLS.at(X, Z, y, .25, .5).gap < .2 || Math.abs(groundAt(X, Z, y + 2.4, y) - y) > .9) return false; } } return true; };

  window.edge = {
    ready() { for (let i = 0; i < 5; i++) advanceWorld(1 / 30); return NPC.ready && STRUCTS.ready && MX.ready && !!VEH.bomb?.state; },
    // all the way round, every few metres
    round(every) {
      const shut = [], steps = []; let n = 0;
      for (let s = 0; s < EDGE.long; s += every, n++) {
        const P = spot(s), h = m => groundAt(...P.at(m), P.y + 1.3, -99); for (const m of [1, 3, 8, 20]) if (!insidePoly(...P.at(m))) { shut.push([P.x | 0, P.z | 0, m]); break; }
        for (let m = -3; m < 15; m += .6) { const d = h(m + .6) - h(m); if (Math.abs(d) > (m < -.7 ? .75 : .42)) { steps.push([P.x | 0, P.z | 0, +m.toFixed(1), +d.toFixed(2)]); break; } }
      }
      return { n, shut, steps };
    },
    // over it in something, flat across and back: how many got there, and the hardest any of them hit the ground
    over(name, every, v) {
      let tried = 0, hard = 0, worst = null; const stuck = [], slow = v < 7;
      for (let s = 11; s < EDGE.long; s += every) {
        const P = spot(s); if (!clear(P, -14, 22)) continue; tried++;
        for (const way of [1, -1]) {
          sit(name); const [x, z] = P.at(-9 * way); put(x, z, Math.atan2(P.n[0] * way, P.n[1] * way), v); for (let i = 0; i < 20; i++) { press(.4); step(1 / 60); }
          let far = -99, last = []; for (let i = 0; i < (slow ? 900 : 480) && far < 10; i++) { press(slow ? 1 : .55); step(1 / 60); far = ((S.pos.x - P.x) * P.n[0] + (S.pos.z - P.z) * P.n[1]) * way; last.push(S.pos.y); if (last.length < 13) continue; last.shift();
            const [a, , , , , , b, , , , , c] = last, up = (c - b) * 10 - (b - a) * 10, out = far * way; if (out > 1.5 && out < 14 && up > hard) { hard = up; worst = [P.x | 0, P.z | 0, way, +far.toFixed(1)]; } }      // (how much faster it's going up than a tenth of a second ago)
          if (far < 10) stuck.push([P.x | 0, P.z | 0, way, +far.toFixed(1)]);
        }
      }
      press(); return { tried, stuck, hard: +hard.toFixed(2), worst };
    },
    // in the river and the lakes you can't; over a bridge you can
    water() {
      const wet = [], dry = []; let n = 0; for (const f of easternLakes) { const c = f.poly.reduce((a, p) => [a[0] + p[0] / f.poly.length, a[1] + p[1] / f.poly.length], [0, 0]); n++; if (insidePoly(...c)) dry.push(c.map(Math.round)); }
      for (const S0 of streamsWorld) { const pts = S0[2]; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], x = a[0] ?? a.x, z = a[1] ?? a.z; if (!insideWorld(x, z)) continue; n++; if (insidePoly(x, z) !== !!roadAccess(x, z)) wet.push([Math.round(x), Math.round(z)]); } }
      return { n, wet, dry };
    },
    // the plane: off the road, its wings clear of everything, up off its strip with room to spare, and down on it again
    plane() {
      setActive('foot'); const A = VEH.duster.st, out = {}; A.home.pos.y = groundAt(HOME.duster.x, HOME.duster.z, 8, 0); vehFix(VEH.duster, HOME.duster.x, HOME.duster.z, HOME.duster.yaw); syncWalls(A.pos.x, A.pos.z);
      const c = Math.cos(A.yaw), s = Math.sin(A.yaw), at = (u, v) => [A.pos.x + u * c + v * s, A.pos.z - u * s + v * c]; out.road = [-6.5, -4, 0, 4, 6.5].some(u => roadAccess(...at(u, 0))); out.level = 0; for (let u = -7; u <= 7; u += 1) for (let v = -6; v <= 4; v += 1) out.level = Math.max(out.level, Math.abs(groundAt(...at(u, v), A.pos.y + 4, 0) - A.pos.y));
      setActive('duster'); quietMode = true; A.thr = 1; syncThrottle(); press(); let t = 0; const go = [A.pos.x, A.pos.z]; for (; t < 40 && A.landed && !A.crashed; t += 1 / 60) { input.y = A.spd > 30 ? -1 : 0; advanceWorld(1 / 60); } out.run = Math.hypot(A.pos.x - go[0], A.pos.z - go[1]); out.up = !A.landed && !A.crashed; out.still = nearStrip(A.pos.x, A.pos.z, 0);
      for (let i = 0; i < 480 && !A.crashed; i++) { input.y = -.35; advanceWorld(1 / 60); } out.high = A.pos.y - groundAt(A.pos.x, A.pos.z, A.pos.y, 0); out.crashed = A.crashed;
      // (then from the far end, back towards the tanks: down, and stopped before it gets there)
      const [X, Z] = stripSpot(0, STRIP.long - 14); Object.assign(A, { landed: false, yaw: STRIP.yaw + Math.PI, pitch: .03, roll: 0, spd: 30, thr: 0, path: -.05, ng: .5, hold: false }); A.pos.set(X, groundAt(X, Z, 9, 0) + 1.6, Z); camInit = false; syncThrottle();
      for (t = 0; t < 40 && !A.crashed && (!A.landed || A.spd > .1); t += 1 / 60) { input.y = A.landed ? 1 : 0; advanceWorld(1 / 60); } press(); out.down = A.landed && !A.crashed && nearStrip(A.pos.x, A.pos.z, 0); out.left = Math.round(stripLocal(A.pos.x, A.pos.z)[1]); setActive('foot'); vehFix(VEH.duster, HOME.duster.x, HOME.duster.z, HOME.duster.yaw); return out;
    },
  };
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'],
    proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } : undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 400, height: 300 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem('wfy.sound', '0'); localStorage.setItem('wfy.adult', '1'); localStorage.setItem('wfy.gfx', 'low'); });
    const url = 'http://127.0.0.1:3000/?solo=1';
    await page.route(url, async route => { const response = await route.fetch(); await route.fulfill({ response, body: (await response.text()).replace('renderer.setAnimationLoop(frame);', `(${install})();`) }); });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.__game?.ready && __game.VEH.bmw.doors && window.edge.ready(), null, { timeout: 180000 });
    const run = (what, ...args) => page.evaluate(([what, args]) => window.edge[what](...args), [what, args]), bad = [], is = (ok, what) => { if (!ok) bad.push(what); console.log(ok ? '  ok ' : '  NO ', what); };
    const r = await run('round', 4); is(!r.shut.length, `nowhere round the yard's edge is shut (${r.n} spots)${r.shut.length ? ': ' + JSON.stringify(r.shut.slice(0, 12)) : ''}`); is(r.steps.length < r.n * .02, `${r.steps.length} of them have a step to fall off: ${JSON.stringify(r.steps.slice(0, 12))}`);
    for (const [name, v] of [['suv', 9], ['bmw', 9], ['tractor', 5]]) { const o = await run('over', name, 26, v); is(o.tried > 25 && !o.stuck.length && o.hard < 3.2, `${name}: out and back in at ${o.tried} places, stuck at ${o.stuck.length}${o.stuck.length ? ' ' + JSON.stringify(o.stuck) : ''}, hardest landing ${o.hard} m/s at ${JSON.stringify(o.worst)}`); }
    const w = await run('water'); is(!w.wet.length && !w.dry.length && w.n > 20, `the river and the lakes stop you, the bridges don't (${w.n} spots) ${JSON.stringify([...w.wet, ...w.dry].slice(0, 9))}`);
    const p = await run('plane'); is(!p.road && p.level < .3, `the plane's off the road, on level ground (${p.level.toFixed(2)} m)`); is(p.up && p.still && p.run < 260 && !p.crashed && p.high > 15, `it takes off down its own strip: ${p.run.toFixed(0)} m, then ${p.high.toFixed(0)} m up`); is(p.down, `and lands back on it, stopped ${p.left} m from the top`);
    assert.deepEqual(errors, []); assert.ok(!bad.length, 'failed:\n' + bad.join('\n')); console.log('You can go anywhere from the yard.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e.message || e); process.exitCode = 1; });
