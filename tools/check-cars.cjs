// Serve the checkout on port 3000. Set CHROMIUM_PATH for system Chromium.
// The cars in the real yard, with the ground, walls and drivers check-car-physics.mjs leaves out.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

function install() {
  const names = Object.keys(CARS);
  const put = (x, z, yaw, v = 0) => {
    S.pos.set(x,groundAt(x,z,6,0),z); S.yaw = yaw; S.v = v; S.vx = v*Math.sin(yaw); S.vz = v*Math.cos(yaw);
    for (const k of ['r','steer','pitch','roll','bodyRoll','bodyPitch','rollV','bpV','sus','susV','gVel','vy','pitchV','shake']) S[k] = 0;
    S.air = false; S.car = null;
  };
  // Take the wheel of a sound car, with the last one back in its spot and out of the way.
  const sit = name => {
    if (CARS[activeName]) { const h = HOME[activeName]; put(h.x,h.z,h.yaw); }
    setActive('foot');
    vehFix(VEH[name],HOME[name].x,HOME[name].z,HOME[name].yaw);
    setActive(name); quietMode = true;
  };
  const press = (gas = 0, steer = 0, brake = false, hand = false) => { input.gas = gas > 0; input.gasAmt = gas; input.x = steer; input.brake = brake; input.hb = hand; };
  // The same dice every time, for the game's own as well.
  let seed = 11;
  const random = Math.random = () => (seed = seed*16807%2147483647)/2147483647;

  window.cars = {
    names,
    // Run the yard until everyone and everything in it has turned up.
    ready() {
      for (let i = 0; i < 5; i++) advanceWorld(1/30);
      return NPC.ready && STRUCTS.ready && MX.ready && !!MM.n && !!VEH.bomb?.state && !!THF.gate.root;
    },
    // Leave one on the flat, on the road, on a bank and on the grass. Returns the most anything you can see
    // of it moves in ten seconds of uneven frames, and the steepest spot it stood on.
    parked(name) {
      sit(name);
      let most = 0, steepest = 0;
      const looks = () => [S.pos.x,S.pos.y,S.pos.z,S.yaw,S.pitch,S.roll,T.body.rotation.x,T.body.rotation.z,T.body.position.y];
      for (const [x,z,yaw] of [[-39,-36,0],[90,135,.4],[161,300,.3],[150,270,1.9],[160,350,1.2],[-130,-110,1]]) {
        put(x,z,yaw); press();
        for (let i = 0; i < 180; i++) step(1/60);
        const was = looks();
        steepest = Math.max(steepest,Math.hypot(S.pitch,S.roll)*180/Math.PI);
        for (let t = 0; t < 10;) {
          const dt = [1/30,1/60,1/144,1/48][Math.floor(random()*4)];
          t += dt; step(dt);
          looks().forEach((v,i) => { most = Math.max(most,Math.abs(v-was[i])); });
        }
      }
      return { most, steepest };
    },
    // The same drive over the yard's bumps. The pedals change every sixth of a second, when every rate has a frame.
    drive(name, fps) {
      sit(name); put(66,82,.42);
      let far = 0;
      for (let f = 0; f < 11*fps; f++) {
        const t = Math.floor(f*6/fps)/6;
        press(t < 4 ? .7 : t > 5 && t < 7 ? .5 : 0,.5*Math.sin(t*2.1),t > 7,t > 4.2 && t < 5);
        step(1/fps);
        far = Math.max(far,Math.hypot(S.pos.x-66,S.pos.z-82));
      }
      press();
      return { end: [S.pos.x,S.pos.y,S.pos.z,S.yaw], far };
    },
    // Pick a Slide help setting in the menu, then throw the car sideways with the handbrake. Returns the biggest slide, in degrees.
    slide(name, setting) {
      [...document.querySelectorAll('#stbA button')].find(b => b.textContent === setting).click();
      sit(name); put(66,82,.42,60/3.6);
      let most = 0;
      for (let i = 0; i < 240; i++) { press(0,i < 75 ? 1 : 0,false,i < 75); step(1/60); most = Math.max(most,Math.abs(S.car.slip)*180/Math.PI); }
      press();
      return most;
    },
    // Flat out in all directions, then away again. Returns how many cars hit something and how many of those
    // couldn't get out again, how deep into anything built one got, and the most times one shook against something.
    wander(count) {
      let hits = 0, trapped = 0, deepest = 0, shakiest = 0;
      const touching = () => WALLS.touch({ x: S.pos.x, z: S.pos.z, yaw: S.yaw },V.body,S.pos.y,-Math.tan(S.pitch),Math.tan(S.roll));
      // On a roof or up a tree.
      const perched = () => [[4,0],[-4,0],[0,4],[0,-4]].some(([x,z]) => Math.abs(groundAt(S.pos.x+x,S.pos.z+z,S.pos.y+6,S.pos.y)-S.pos.y) > 1.2);
      for (let n = 0; n < count; n++) {
        const name = names[n%names.length];
        seed = 7919*(n+2);
        sit(name);
        do put(random()*260-60,random()*330-60,random()*6.3,random()*25); while (!insideYard(S.pos.x,S.pos.z) || touching() || perched());
        const steer = random()*.6-.3;
        let hit = false, shakes = 0, last = [0,0];
        for (let i = 0; i < 480; i++) {
          const { x, z } = S.pos;
          press(1,steer); step(1/120);
          const now = [S.pos.x-x,S.pos.z-z];
          if (now[0]*last[0]+now[1]*last[1] < -2.5e-5) shakes++;
          last = now;
          const wall = !S.air && touching();
          if (!wall) continue;
          hit = true;
          if (wall.wall.part) deepest = Math.max(deepest,wall.push);
        }
        shakiest = Math.max(shakiest,shakes);
        if (!Number.isFinite(S.pos.x+S.pos.y+S.pos.z+S.yaw) || !insidePoly(S.pos.x,S.pos.z)) throw Error(`${name} left the map`);
        if (!hit) continue;
        hits++;
        const { x, z } = S.pos;
        let away = 0;
        for (const [gas,turn] of [[0,0],[0,.8],[0,-.8],[1,.8],[1,-.8]]) {
          for (let i = 0; i < 180 && away < 1; i++) { press(gas,turn,!gas); step(1/120); away = Math.hypot(S.pos.x-x,S.pos.z-z); }
        }
        if (away < 1) trapped++;
      }
      press();
      return { hits, trapped, deepest, shakiest };
    },
    // The thieves make a run for it and nobody's after them.
    getaway() {
      setActive('foot'); quietMode = false;
      thfStart();
      for (const n of THF.n) { thfPlace(n,VEH.bomb.state.pos.x+2,VEH.bomb.state.pos.z+1,0,'thRide'); thfGetIn(n,n === THF.n[0]); }
      THF.ph = 'chase'; THF.alarmT = 0; THF.clock = 10;
      standFarmerAt({ x: -40, y: 0, z: 150 },0,true);
      let t = 0;
      for (; t < 60 && THF.ph === 'chase'; t += 1/30) advanceWorld(1/30);
      const result = { escaped: THF.escaped, stuck: THF.drv.tries, t };
      thfEnd(true);
      return result;
    },
  };
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'],
    proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } : undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 400, height: 300 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { (localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1')); localStorage.setItem('wfy.gfx','low'); });
    const url = 'http://127.0.0.1:3000/?solo=1';
    await page.route(url, async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()).replace('renderer.setAnimationLoop(frame);',`(${install})();`) });
    });
    await page.goto(url,{ waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.__game?.ready && __game.VEH.bmw.doors && window.cars.ready(),null,{ timeout: 180000 });
    const run = (what, ...args) => page.evaluate(([what,args]) => window.cars[what](...args),[what,args]);
    for (const name of await page.evaluate(() => window.cars.names)) {
      const { most, steepest } = await run('parked',name);
      assert.ok(steepest > 15 && most < .001,`${name} parked: moved ${most}, steepest spot ${steepest.toFixed(0)} degrees`);
      const [slow,normal,fast] = [await run('drive',name,30),await run('drive',name,60),await run('drive',name,144)];
      assert.ok(slow.far > 30,`${name} went somewhere`);
      for (const other of [normal,fast]) {
        slow.end.forEach((v,i) => assert.ok(Math.abs(v-other.end[i]) < .001,`${name} ends at ${slow.end} or ${other.end}`));
      }
    }
    const slides = [];
    for (const setting of ['Off','Loose','Normal','Tidy']) slides.push(await run('slide','bmw',setting));
    assert.ok(slides.every((v,i) => !i || v < slides[i-1]-1) && slides[2] > 20,`slides with help off, loose, normal and tidy: ${slides.map(Math.round)}`);
    // Before the crashes, which can blow up the tank the thieves come for.
    const { escaped, stuck, t } = await run('getaway');
    assert.ok(escaped === 2 && stuck === 0 && t < 45,`getaway: ${escaped} got away in ${t.toFixed(0)} s, stuck ${stuck} times`);
    const { hits, trapped, deepest, shakiest } = await run('wander',130);
    assert.ok(hits > 20 && trapped === 0 && deepest < .05 && shakiest < 30,`${hits} hits: ${trapped} trapped, ${deepest.toFixed(2)} m into something, ${shakiest} shakes`);
    assert.deepEqual(errors,[]);
    console.log(`Cars stayed parked on every slope, ended at the same spot at 30, 60 and 144 fps, kept out of ${hits} walls, and the thieves got away in ${t.toFixed(0)} s.`);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
