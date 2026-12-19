// Up to three steps a frame, so real time down to 10 FPS.
// With Playwright and Chromium available, serve the repo on port 3000, then run
// node tools/check-frame-timing.cjs. Uses a fresh, solo browser context.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function check() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'],
    proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } : undefined,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('wfy.sound', '0');
      localStorage.setItem('wfy.gfx', 'normal');
    });
    // Intercept only the test page. Drive the real frame loop with known deltas,
    // counting render and network calls without drawing or connecting to a peer.
    const url = 'http://127.0.0.1:3000/?solo=1';
    await page.route(url, async route => {
      const response = await route.fetch();
      const html = await response.text();
      const body = html.replace('renderer.setAnimationLoop(frame);', `
        window.runFrames = (delta, count) => {
          const times = [], calls = { draw: 0, peer: 0, host: 0 };
          const stepWorld = updateWorld;
          updateWorld = (dt, total) => { times.push(dt); stepWorld(dt, total); };
          drawFrame = () => calls.draw++;
          mpStep = () => calls.peer++;
          mpwHostSend = () => calls.host++;
          clock.getDelta = () => delta;
          const start = NPC.t;
          try { for (let i = 0; i < count; i++) frame(); }
          finally { updateWorld = stepWorld; }
          return { times, calls, elapsed: NPC.t - start, lap: TR.t };
        };
        window.checkResolution = () => {
          const results=[];
          const sample=(dt,n)=>{for(let i=0;i<n;i++)adjustResolution(dt); results.push(pixelRatio);};
          ftAvg=16; lowFor=highFor=0; pixelRatio=DPR;
          sample(5,1);       // background tab
          sample(1/25,70);   // sustained expensive frames
          sample(1/60,1800); // stable 60 Hz can recover
          sample(1/25,70);   // reject a step up that brought back the stalls
          sample(1/60,2400);
          return results;
        };
        window.startTestLap = () => startTrial(COURSES.ground, VEH.tractor);
      `);
      await route.fulfill({ response, body });
    });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.__game?.ready, null, { timeout: 180000 });
    await page.evaluate(() => {
      window.runFrames(1 / 60, 3);
      __game.enterNow('tractor');
      window.startTestLap();
    });
    let lap = 0;
    for (const [delta, count, elapsed] of [
      [1 / 60, 60, 1], [1 / 30, 30, 1], [1 / 24, 24, 1], [1 / 20, 20, 1],
      [1 / 15, 15, 1], [1 / 12, 12, 1], [1 / 10, 10, 1], [0.15, 1, 0.1], [5, 1, 1 / 30], [1 / 60, 1, 1 / 60],
    ]) {
      const result = await page.evaluate(([dt, n]) => window.runFrames(dt, n), [delta, count]);
      lap += elapsed;
      assert.ok(result.times.every(t => t > 0 && t <= 1 / 30));
      assert.equal(result.times.length, count * Math.min(3, Math.max(1, Math.ceil(elapsed / count * 30 - 1e-6))));
      assert.deepEqual(result.calls, { draw: count, peer: count, host: count });
      assert.ok(Math.abs(result.elapsed - elapsed) < 1e-6, 'NPC simulation time');
      assert.ok(Math.abs(result.lap - lap) < 1e-6, 'Yard loop timer');
    }
    assert.deepEqual(await page.evaluate(()=>checkResolution()),[2,1.75,2,1.75,1.75]);
    assert.deepEqual(errors, []);
    console.log('Frame timing, NPC time, Yard loop per-frame calls and adaptive resolution passed.');
  } finally {
    await browser.close();
  }
}

check().catch(error => { console.error(error); process.exitCode = 1; });
