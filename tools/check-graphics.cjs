// The Graphics setting on a phone: one row in the menu, and only the player ever changes it. And the graphics being taken away, which
// a phone does when it's short of memory or the game's been in the background: the browser really does take them here. They come back
// where you are, without loading anything again. If they don't, the page starts again and carries on (see check-keep-going.cjs).
// Only the first check plays the game. The others need no more than the menu, so their models and sounds never arrive.
// Local server on port 3000.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const url = 'http://127.0.0.1:3000/?solo=1&mp=local', browsers = [];
const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';

(async () => {
  // A device with its own storage. saved goes in before the game first opens. Each has its own browser, because pages that share one
  // also share its software graphics, and hold each other up.
  const bare = ctx => ctx.route(/\.(glb|bin|jpe?g|png|webp|wasm|mp3|ogg|wav|m4a)(\?|$)/, () => {});
  async function device({ phone = true, memory = 8, saved = {}, whole = false } = {}) {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] }); browsers.push(browser);
    const ctx = await browser.newContext(phone ? { userAgent: android, isMobile: true, hasTouch: true, viewport: { width: 400, height: 190 }, deviceScaleFactor: 2.6 } : { viewport: { width: 400, height: 300 } });
    await ctx.addInitScript(([memory, saved]) => {
      Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => memory });
      if (!localStorage.getItem('test')) for (const [k, v] of Object.entries({ ...saved, 'wfy.sound': '0', 'wfy.adult': '1', test: '1' })) localStorage.setItem(k, v);
    }, [memory, saved]);
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); if (!whole) await bare(ctx);
    return ctx;
  }
  const ready = page => page.waitForFunction(() => !window.before && document.querySelector('#gfxRow button.on') && window.__game?.renderer, null, { timeout: 60000, polling: 100 });
  async function open(ctx, errors = []) { const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (/Shader Error|WebGLProgram/.test(m.text())) errors.push(m.text().slice(0, 600)); }); await page.goto(url, { waitUntil: 'domcontentloaded' }); await ready(page); return page; }
  const look = page => page.evaluate(() => {
    const row = document.querySelectorAll('#gfxRow button'), note = document.getElementById('gfxNote'), r = __game.renderer;
    return { on: [...row].filter(b => b.classList.contains('on')).map(b => b.value).join(), choices: [...row].map(b => b.textContent).join(), note: note.hidden ? '' : note.textContent, saved: localStorage.getItem('wfy.gfx'),
      settings: [...document.querySelectorAll('#menuPanel :is(span,button)')].filter(e => /graphics/i.test(e.textContent)).length, draws: r.shadowMap.enabled ? 'high' : r.getPixelRatio() <= 1.25 && devicePixelRatio > 2 ? 'low' : 'normal' };
  });
  // here: still the same page, not one that's loaded again
  const lose = page => page.evaluate(() => { window.here = true; window.chip = document.querySelector('#view canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); chip.loseContext(); }), give = page => page.evaluate(() => chip.restoreContext());
  const same = async page => assert.equal(await page.evaluate(() => window.here), true, 'it’s the same page'), fresh = page => page.waitForFunction(() => !window.here, null, { timeout: 20000, polling: 100 }).then(() => ready(page));
  const lost = page => page.evaluate(() => __game.LOST.on), back = page => page.waitForFunction(() => !__game.LOST.on, null, { timeout: 60000, polling: 50 });
  const away = (page, yes) => page.evaluate(yes => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => yes }); document.dispatchEvent(new Event('visibilitychange')); }, yes);
  const pick = (page, v) => page.evaluate(v => { window.before = true; document.querySelector(`#gfxRow button[value=${v}]`).click(); }, v);
  const says = (page, text) => page.waitForFunction(text => !document.getElementById('loader').classList.contains('done') && document.getElementById('loader').textContent.includes(text), text, { timeout: 15000, polling: 50 });
  const is = async (page, level, more = {}) => { const s = await look(page); for (const [k, v] of Object.entries({ on: level, draws: level, settings: 1, choices: 'Low,Normal,High', ...more })) assert.equal(s[k], v, `${k} in ${JSON.stringify(s)}`); };

  const checks = {
    async 'taken away while playing: back where you are, looking the same, nothing changed'() {
      const ctx = await device({ whole: true, saved: { 'wfy.gfx': 'high' } }), errors = [], page = await open(ctx, errors);
      await page.waitForFunction(() => __game.ready && document.getElementById('loader').classList.contains('done'), null, { timeout: 90000, polling: 200 }); await is(page, 'high');
      // the same three views before and after, as numbers (and always the same size: the game draws less sharply while the computer's busy)
      await page.evaluate(() => { const T = __game.THREE, R = __game.renderer, was = []; window.views = again => { let worst = 0; const sharp = R.getPixelRatio(); R.setPixelRatio(1.25); [[[60, 9, 60], [0, 0, 0]], [[0, 60, -170], [120, 0, -420]], [[150, 5, 20], [190, 2, 50]]].forEach(([e, l], i) => { const c = new T.PerspectiveCamera(60, 2, .2, 3000); c.position.set(...e); c.lookAt(...l); c.updateMatrixWorld(true); c.layers.enableAll(); R.render(__game.scene, c); R.render(__game.scene, c);
        const g = R.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, b = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b); if (was[i]) { let d = 0; for (let k = 0; k < b.length; k++) d += Math.abs(b[k] - was[i][k]); worst = Math.max(worst, d / b.length); } if (again || !was[i]) was[i] = b; }); R.setPixelRatio(sharp); return +worst.toFixed(2); }; });
      // (people walk about, clouds go over and far things get tidied up as it plays, so: no more different than a few seconds makes anyway)
      await page.waitForFunction(() => __game.SLOD.done || __game.SLOD.failed, null, { timeout: 60000, polling: 250 }); await page.evaluate(() => { views(true); }); await page.waitForTimeout(3000); const usual = await page.evaluate(() => views(true));
      const t = await page.evaluate(() => __game.WX.t); await page.evaluate(() => { views(true); }); await lose(page); await says(page, 'Getting the graphics back…'); await page.waitForTimeout(700); assert.ok(await page.evaluate(() => __game.WX.t) - t < .6, 'the world waits'); await give(page); await back(page); await same(page);
      await page.waitForFunction(() => document.getElementById('loader').classList.contains('done')); const off = await page.evaluate(() => views()); assert.ok(off < usual + 1.5, `it looks the same: ${off}, and ${usual} without`); await is(page, 'high', { saved: 'high' }); await page.waitForTimeout(500); assert.ok(await page.evaluate(() => __game.WX.t) > t, 'and off it goes again');
      assert.deepEqual(errors, []); await ctx.close();
    },
    async 'taken away in the background: it waits for the player'() {
      const ctx = await device({ saved: { 'wfy.gfx': 'normal' } }), page = await open(ctx);
      await away(page, true); await lose(page); await page.waitForTimeout(9000); await same(page); assert.equal(await lost(page), true);
      await away(page, false); await says(page, 'Getting the graphics back…'); await give(page); await back(page); await same(page); await is(page, 'normal', { saved: 'normal' }); await ctx.close();
    },
    async 'they don’t come back: it starts again, twice, then says so and offers Low'() {
      const ctx = await device(), page = await open(ctx); await is(page, 'normal', { saved: null });
      for (let n = 0; n < 2; n++) { await lose(page); await says(page, 'Getting the graphics back…'); await fresh(page); await is(page, 'normal', { saved: null }); }
      // (taken away again every time they're nearly back is no better)
      await page.evaluate(() => { window.here = true; const c = document.querySelector('#view canvas'); window.chip = c.getContext('webgl2').getExtension('WEBGL_lose_context'); c.addEventListener('webglcontextrestored', () => chip.loseContext()); c.addEventListener('webglcontextlost', () => setTimeout(() => chip.restoreContext(), 30)); chip.loseContext(); });
      await says(page, 'Close other tabs or apps'); await page.waitForTimeout(1500); await same(page); await is(page, 'normal', { saved: null });       // it never turns it down by itself
      await page.evaluate(() => { const b = document.getElementById('lowLoad'); if (b.hidden) throw new Error('no offer'); b.click(); }); await fresh(page); await is(page, 'low', { saved: 'low' }); await ctx.close();
    },
    async 'what the player picks stays'() {
      const ctx = await device({ memory: 4 }), page = await open(ctx); await is(page, 'low', { saved: null });       // little memory: Low until they choose
      await pick(page, 'normal'); await ready(page); await is(page, 'normal', { saved: 'normal' }); await lose(page); await page.waitForTimeout(300); await give(page); await back(page); await same(page); await is(page, 'normal', { saved: 'normal' });
      const later = await open(ctx); await is(later, 'normal', { saved: 'normal' }); await pick(later, 'high'); await ready(later); await is(later, 'high', { saved: 'high' }); await ctx.close();
    },
    async 'nobody is stuck on the Low the game used to save'() {
      const stuck = await device({ saved: { 'wfy.lowmem': '1', 'wfy.gfx': 'normal' } }), chosen = await device({ memory: 4, saved: { 'wfy.lowmem': '0' } }), desk = await device({ phone: false });
      const [a, b, c] = await Promise.all([open(stuck), open(chosen), open(desk)]);
      await is(a, 'normal', { saved: 'normal' }); await is(b, 'normal', { saved: 'normal' }); await is(c, 'high', { saved: null });
      assert.equal(await a.evaluate(() => localStorage.getItem('wfy.lowmem')), null); await Promise.all([stuck, chosen, desk].map(x => x.close()));
    },
  };
  try {
    // The one that plays the game goes alongside the rest, which take turns. Any more at once and they starve each other.
    const began = Date.now(), [whole, ...rest] = Object.keys(checks), run = async names => { for (const name of names) await checks[name]().then(
      () => console.log(`ok   ${name} (${((Date.now()-began)/1000).toFixed(0)} s)`), e => { process.exitCode = 1; console.log(`FAIL ${name}\n${e.stack}`); }); };
    await Promise.all([run([whole]), run(rest)]);
  } finally { await Promise.all(browsers.map(b => b.close())); }
})().catch(e => { console.error(e); process.exitCode = 1; });
