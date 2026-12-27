// Serve the repo on port 3000. Run with Node and Playwright, optionally with --mobile.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const mobile = process.argv.includes('--mobile');

async function check() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'],
    proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } : undefined,
  });
  try {
    const viewport = mobile ? { width: 844, height: 390 } : { width: 960, height: 540 };
    const page = await browser.newPage({ viewport, screen: viewport, hasTouch: mobile, isMobile: mobile });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      (localStorage.setItem('wfy.sound','0'),localStorage.setItem('wfy.adult','1'));
      localStorage.setItem('wfy.gfx', 'normal');
    });
    // Advance the real weather system under a controlled clock. Keep the test
    // hooks inside this isolated browser page and render one wet night frame.
    const url = 'http://127.0.0.1:3000/?solo=1';
    await page.route(url, async route => {
      const response = await route.fetch();
      const body = (await response.text()).replace('renderer.setAnimationLoop(frame);', `
        window.weatherTest = (seconds, render) => {
          for (let i = 0; i < seconds * 30; ++i) wxStep(1/30);
          updateFogForHeight();
          if (render) drawFrame(1/30);
          return {
            hour: WX.hour, rain: WX.rain, flash: WX.flash, fog: scene.fog.far, grip: WX.grip,
            fill: WX.puddleMat.uniforms.poolFill.value, puddles: WX.puddleMesh.visible,
            drops: WX.lines.visible, lamps: workLight.intensity, light: SKY.daylight.value,
            sky: skyClouds.image?.width, drift: SKY.driftPhase.value, mobile: PHONE
          };
        };
        window.checkReset = () => {
          advanceWorld(1/30);
          resetAll();
          __game.enterNow('tractor');
          return [input.ky, input.kx, input.kb, S.v];
        };
        window.checkDrops = () => {
          // A camera translation at zero dt cannot drag a drop inside the volume.
          WX.drops.set([2,8,3]);
          wxStep(0);
          const x = WX.drops[0];
          camera.position.x += 1.5;
          wxStep(0);
          camera.position.x -= 1.5;
          return x - WX.drops[0];
        };
      `);
      await route.fulfill({ response, body });
    });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.__game?.ready, null, { timeout: 240000 });
    const advance = (n, render = false) => page.evaluate(([n, render]) => weatherTest(n, render), [n, render]);
    const click = selector => mobile ? page.tap(selector) : page.click(selector);
    const mode = name => click('#wxModes [data-mode="' + name + '"]');
    const time = n => click('#wxHours [data-min="' + n + '"]');
    await page.keyboard.down('w');
    await page.keyboard.down('d');
    const [y, x, brake, v] = await page.evaluate(() => checkReset());
    assert.deepEqual([y, x, brake], [0, 0, false]);
    assert.ok(Math.abs(v) < .01);
    await page.keyboard.up('w');
    await page.keyboard.up('d');
    const day = await advance(1);
    assert.equal(day.mobile, mobile);
    assert.equal(day.sky, 3072);
    assert.equal(day.lamps, 0);
    await click('#menubtn');
    await click('#wxbtn');
    assert.ok(await page.locator('#wxSheet').isVisible());
    assert.ok(!await page.locator('#menuPanel').isVisible());
    await mode('fog');
    assert.ok((await advance(6)).fog < day.fog * .3);
    await mode('rain');
    assert.ok((await advance(5)).rain > .7);
    await mode('storm');
    await time(1260);
    await advance(25);
    await page.evaluate(() => { __game.WX.strikeT = 0; });
    const wet = await advance(1/30, true);
    assert.ok(wet.drops && wet.rain > .99 && wet.lamps > 0 && wet.light === 0);
    assert.ok(wet.puddles && wet.fill > 0 && wet.grip < 1 && wet.drift > day.drift);
    assert.ok(wet.flash > 0);
    assert.equal(await page.evaluate(() => checkDrops()), 1.5);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => { __game.WX.strikeT = 0; });
    assert.equal((await advance(1/30)).flash, 0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await click('#wxFlash');
    await page.evaluate(() => { __game.WX.strikeT = 0; });
    assert.equal((await advance(1/30)).flash, 0);
    await mode('clear');
    await time(780);
    const dry = await advance(7);
    assert.ok(!dry.drops && dry.grip < 1 && dry.lamps === 0);
    await mode('cloudy');
    await click('#wxCycle');
    assert.ok(Math.abs((await advance(3)).hour - 13.05) < 1e-6);
    await click('#wxCycle');
    await time(1060);
    assert.equal(await page.textContent('#wxHour'), '17:40');
    await mode('auto');
    await click('#wxClose');
    assert.ok(!await page.locator('#wxSheet').isVisible());
    const saved = await page.evaluate(() => ['wx','hour','cycle','lightning'].map(k => JSON.parse(localStorage.getItem('wfy.'+k))));
    assert.deepEqual(saved, ['auto', 1060/60, false, false]);
    assert.deepEqual(errors, []);
    console.log('Weather controls, storm, reduced motion, wet ground, time and reset passed on', mobile ? 'mobile' : 'desktop');
  } finally {
    await browser.close();
  }
}
check().catch(e => { console.error(e); process.exitCode = 1; });
