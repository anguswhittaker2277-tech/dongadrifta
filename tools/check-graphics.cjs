// The Graphics setting on a phone: one row in the menu, and only the player changes what's picked. The browser really does
// take the graphics context away here, which is what a phone does when it's short of memory or the game's in the background.
// Only the first check plays the game. The others need no more than the menu, so their models and sounds never arrive.
// Local server on port 3000.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const url = 'http://127.0.0.1:3000/?solo=1&mp=local', HOUR = 36e5, browsers = [];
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
  async function open(ctx) { const page = await ctx.newPage(); await page.goto(url, { waitUntil: 'domcontentloaded' }); await ready(page); return page; }
  const look = page => page.evaluate(() => {
    const row = document.querySelectorAll('#gfxRow button'), note = document.getElementById('gfxNote'), r = __game.renderer;
    return { on: [...row].filter(b => b.classList.contains('on')).map(b => b.value).join(), choices: [...row].map(b => b.textContent).join(), note: note.hidden ? '' : note.textContent, saved: localStorage.getItem('wfy.gfx'),
      settings: [...document.querySelectorAll('#menuPanel :is(span,button)')].filter(e => /graphics/i.test(e.textContent)).length, draws: r.shadowMap.enabled ? 'high' : r.getPixelRatio() <= 1.25 && devicePixelRatio > 2 ? 'low' : 'normal' };
  });
  const lose = page => page.evaluate(() => { window.before = true; document.querySelector('#view canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); });
  const away = (page, yes) => page.evaluate(yes => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => yes }); document.dispatchEvent(new Event('visibilitychange')); }, yes);
  const pick = (page, v) => page.evaluate(v => { window.before = true; document.querySelector(`#gfxRow button[value=${v}]`).click(); }, v);
  const says = (page, text) => page.waitForFunction(text => !document.getElementById('loader').classList.contains('done') && document.getElementById('loader').textContent.includes(text), text, { timeout: 15000, polling: 50 });
  const is = async (page, level, more = {}) => { const s = await look(page); for (const [k, v] of Object.entries({ on: level, draws: level, note: '', settings: 1, choices: 'Low,Normal,High', ...more })) assert.equal(s[k], v, `${k} in ${JSON.stringify(s)}`); };

  const checks = {
    async 'running out while playing drops one step, for this visit only'() {
      const ctx = await device({ whole: true, saved: { 'wfy.gfx': 'high' } }), page = await open(ctx);
      await page.waitForFunction(() => __game.ready, null, { timeout: 90000, polling: 200 }); await is(page, 'high'); await bare(ctx);
      await lose(page); await says(page, 'Graphics memory ran out on High. Restarting on Normal for now…'); await ready(page);
      const note = 'Graphics memory ran out on High, so it’s on Normal for now. It’ll be back on High next time you play.';
      await is(page, 'normal', { saved: 'high', note });
      const later = await open(ctx); await is(later, 'high', { saved: 'high' }); await later.close();
      await page.evaluate(ago => sessionStorage.setItem('wfy.gfxnow', 'normal ' + (Date.now() - ago)), 4 * HOUR); await page.evaluate(() => { window.before = true; location.reload(); }); await ready(page);
      await is(page, 'high', { saved: 'high' });       // a tab left open for hours is a new visit too
      await ctx.close();
    },
    async 'losing it in the background changes nothing'() {
      const ctx = await device({ saved: { 'wfy.gfx': 'normal' } }), page = await open(ctx);
      await away(page, true); await lose(page); await page.waitForTimeout(1500); assert.equal(await page.evaluate(() => window.before), true, 'it waits for the player to come back');
      await away(page, false); await ready(page); await is(page, 'normal', { saved: 'normal' });
      await away(page, true); await away(page, false); await lose(page); await ready(page); await is(page, 'normal', { saved: 'normal' });       // found out just after coming back
      await ctx.close();
    },
    async 'a weak phone steps down to Low, tries once more, then says so'() {
      const ctx = await device(), page = await open(ctx); await is(page, 'normal', { saved: null });
      await lose(page); await ready(page); await is(page, 'low', { saved: null, note: 'Graphics memory ran out on Normal, so it’s on Low for now. It’ll be back on Normal next time you play.' });
      await lose(page); await ready(page); await lose(page); await says(page, 'Close other tabs or apps'); await page.waitForTimeout(2200); assert.equal(await page.evaluate(() => window.before), true);
      await ctx.close();
    },
    async 'what the player picks stays'() {
      const ctx = await device({ memory: 4 }), page = await open(ctx); await is(page, 'low', { saved: null });       // little memory: Low until they choose
      await pick(page, 'normal'); await ready(page); await is(page, 'normal', { saved: 'normal' });
      await lose(page); await ready(page); await is(page, 'low', { saved: 'normal', note: 'Graphics memory ran out on Normal, so it’s on Low for now. It’ll be back on Normal next time you play.' });
      await pick(page, 'low'); await is(page, 'low', { saved: 'low' }); const later = await open(ctx); await is(later, 'low', { saved: 'low' });       // they'd rather keep it there
      await pick(later, 'high'); await ready(later); await is(later, 'high', { saved: 'high' }); await ctx.close();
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
