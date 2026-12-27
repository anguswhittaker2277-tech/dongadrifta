// The loading screen: the pictures flip, each with its own tip, they never get in the way of anything, and it all fits on every screen it's played on (always
// sideways). The game itself isn't started here; check-startup.cjs watches a real one come up. Local server on port 3000.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const ROOT = 'http://127.0.0.1:3000/', DIR = path.join(__dirname, '..'), html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
const LIST = [...html.slice(html.indexOf("{ const S = [['"), html.indexOf('const HOLD =')).matchAll(/\['(\w+)', '([^']+)'\]/g)].map(m => [m[1], m[2]]), NAMES = LIST.map(x => x[0]), TIP = Object.fromEntries(LIST), HOLD = +html.match(/const HOLD = (\d+)/)[1];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let browser;

// a loading screen that never finishes, because the game's left out of the page
async function open({ w = 844, h = 390, first = 0, pics = r => r.continue(), save = false, still = false, adult = true } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 1300, hasTouch: w < 1300, reducedMotion: still ? 'reduce' : 'no-preference' }), p = await c.newPage(), asked = [], bad = []; p.on('pageerror', e => bad.push(e.message));
  if (adult) await p.addInitScript(() => localStorage.setItem('wfy.adult', '1'));
  await p.addInitScript(([first, save]) => { if (localStorage.getItem('wfy.ld') === null) localStorage.setItem('wfy.ld', first); if (save) Object.defineProperty(navigator, 'connection', { value: { saveData: true } });
    addEventListener('unhandledrejection', e => { throw new Error('unhandled: ' + e.reason); }); window.most = 0; window.seen = [];
    document.addEventListener('DOMContentLoaded', () => { const look = () => { const a = [...document.querySelectorAll('.ldp')]; most = Math.max(most, a.length); const k = a.at(-1)?.querySelector('img').src.match(/(\w+)-b\.webp/)[1]; if (k && seen.at(-1)?.[0] !== k) seen.push([k, performance.now()]); }; look(); new MutationObserver(look).observe(document.getElementById('ldpics'), { childList: true }); }); }, [String(first), save]);
  await p.route('**/*', async r => { const u = r.request().url(); if (!u.startsWith(ROOT) || /\.(mjs|bin|js|glb)(\?|$)/.test(u)) return r.abort(); if (u === ROOT) return r.fulfill({ contentType: 'text/html', body: html.replace(/<script type="module">/g, '<script type="text/plain">') }); if (u.includes('/loading/')) { asked.push(u.split('/').pop()); return pics(r, asked.length); } return r.continue(); });
  await p.goto(ROOT, { waitUntil: 'domcontentloaded' }); return { p, c, asked, bad, tip: () => p.evaluate(() => document.getElementById('ltip').textContent), seen: () => p.evaluate(() => seen), slide: (n = 1, t = 15000) => p.waitForFunction(n => seen.length >= n, n, { timeout: t, polling: 30 }), end: async () => { assert.deepEqual(bad, []); await c.close(); } };
}

const CHECKS = {
  async 'every picture is there, the right size, and none are spare'() {
    assert.equal(NAMES.length, 12); assert.equal(new Set(NAMES).size, 12); assert.equal(new Set(Object.values(TIP)).size, 12);
    const have = fs.readdirSync(path.join(DIR, 'loading')).sort(); assert.deepEqual(have, NAMES.flatMap(n => [n + '-b.webp', n + '-f.webp']).sort());
    const all = have.reduce((s, f) => s + fs.statSync(path.join(DIR, 'loading', f)).size, 0); assert.ok(all < 1.5e6, `${all} bytes of pictures`);
    const { p, end } = await open({ save: true }), S = await p.evaluate(async L => { const out = []; for (const f of L) { const m = new Image(); m.src = './loading/' + f; await m.decode(); const c = document.createElement('canvas'); c.width = 160; c.height = 90; const g = c.getContext('2d'); g.drawImage(m, 0, 0, 160, 90); const d = g.getImageData(0, 0, 160, 90).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 128; out.push([f, m.naturalWidth, m.naturalHeight, n / 14400]); } return out; }, have);
    for (const [f, w, h, k] of S) { assert.deepEqual([w, h], [1600, 900], f); assert.ok(f.endsWith('-b.webp') ? k === 1 : k > .02 && k < .75, `${f}: ${(k * 100).toFixed(0)}% of it is there`); } await end();
  },
  async 'they flip, in order, round to the first again, each with its own tip'() {
    const { p, slide, seen, tip, end } = await open({ first: 10 }); await slide(1, 8000); assert.equal(await tip(), TIP[NAMES[10]]);
    const on = await p.evaluate(() => { const a = [...document.querySelectorAll('.ldp img')]; return [a.length, a.every(m => m.complete && m.naturalWidth === 1600), a.map(m => getComputedStyle(m).animationName)]; }); assert.deepEqual(on, [2, true, ['ldBack', 'ldFront']]);
    assert.equal(await p.evaluate(() => localStorage.getItem('wfy.ld')), '11'); await slide(3, 3 * HOLD); const S = await seen(); assert.deepEqual(S.slice(0, 3).map(x => x[0]), [NAMES[10], NAMES[11], NAMES[0]]); assert.equal(await tip(), TIP[NAMES[0]]);
    for (const i of [1, 2]) { const d = S[i][1] - S[i - 1][1]; assert.ok(d > HOLD - 60 && d < HOLD + 1500, `${d.toFixed(0)} ms between pictures`); } assert.equal(await p.evaluate(() => most), 2, 'one coming in over the other, and never more'); await sleep(900); assert.equal(await p.evaluate(() => document.querySelectorAll('.ldp').length), 1);
    // and the next time you turn up it carries on
    await p.reload({ waitUntil: 'domcontentloaded' }); await slide(1, 8000); assert.equal((await seen())[0][0], NAMES[1]); await end();
  },
  async 'it says it’s for adults once, over everything, on any screen, and never again'() {
    for (const [w, h] of [[844, 390], [568, 320], [390, 844], [1920, 1080]]) {
      const { p, end } = await open({ w, h, adult: false }), look = () => p.evaluate(() => { const a = document.getElementById('adult'), r = [...a.querySelectorAll('b,h2,p,button')].map(e => e.getBoundingClientRect()), b = r.at(-1); return { up: a.offsetHeight > 0, fits: r.every(q => q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight), top: a.contains(document.elementFromPoint(innerWidth / 2, 8)) && document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.tagName, tall: b.height, kept: localStorage.getItem('wfy.adult') }; });
      const a = await look(); assert.deepEqual([a.up, a.fits, a.top, a.kept], [true, true, 'BUTTON', null], `${w} × ${h}`); assert.ok(a.tall >= 44); await p.click('#adult button'); const b = await look(); assert.deepEqual([b.up, b.kept], [false, '1']);
      await p.reload({ waitUntil: 'domcontentloaded' }); assert.equal((await look()).up, false, 'only the once'); await end();
    }
  },
  async 'one that won’t come is skipped, straight away'() { const { slide, seen, tip, end } = await open({ first: 3, pics: r => r.request().url().includes(NAMES[3] + '-f') ? r.fulfill({ status: 404, body: '' }) : r.continue() }); await slide(1, 8000); assert.equal((await seen())[0][0], NAMES[4]); assert.equal(await tip(), TIP[NAMES[4]]); await end(); },
  async 'with none at all it gives up on them, and the tips carry on'() {
    const { p, asked, seen, tip, end } = await open({ pics: r => r.abort() }); const T = new Set(), t0 = Date.now(); while (Date.now() - t0 < 2.4 * HOLD) { T.add(await tip()); await sleep(200); }
    assert.ok(T.size >= 3, [...T].join(' / ')); assert.deepEqual(await seen(), []); assert.equal(asked.length, 6, 'three tries, two sheets each'); assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('loader')).backgroundImage.includes('yard.svg')), true); await end();
  },
  async 'when one’s slow the tips carry on without it, and it goes up when it turns up'() {
    let go; const held = new Promise(r => { go = r; }); const { slide, seen, tip, end } = await open({ first: 5, pics: async r => { await held; await r.continue().catch(() => {}); } }); assert.equal(await tip(), TIP[NAMES[5]]); await sleep(HOLD + 700); assert.equal(await tip(), TIP[NAMES[6]]); assert.deepEqual(await seen(), []);
    go(); await slide(1, 8000); assert.equal((await seen())[0][0], NAMES[5]); assert.equal(await tip(), TIP[NAMES[5]]); await end();
  },
  async 'saving data means no pictures'() { const { asked, tip, end } = await open({ save: true }); const a = await tip(); await sleep(HOLD + 800); assert.notEqual(await tip(), a); assert.deepEqual(asked, []); await end(); },
  async 'nothing’s left behind once the yard’s up, even one that’s half way down'() {
    let n = 0; const { p, slide, asked, end } = await open({ pics: async r => { if (++n > 2) await sleep(2500); await r.continue().catch(() => {}); } }); await slide(1, 8000); await sleep(400); assert.equal(asked.length, 4, 'the next one’s on its way');
    await p.evaluate(() => document.getElementById('loader').classList.add('done')); await sleep(1100); const left = () => p.evaluate(() => [document.getElementById('ldpics').childNodes.length, getComputedStyle(document.getElementById('loader')).pointerEvents]); assert.deepEqual(await left(), [0, 'none']); await sleep(3200); assert.deepEqual(await left(), [0, 'none']); assert.equal(asked.length, 4); await end();
  },
  async 'or one that’s ready and waiting its turn'() { const { p, slide, seen, asked, end } = await open(); await slide(1, 8000); while (asked.length < 4) await sleep(50); await sleep(700); await p.evaluate(() => document.getElementById('loader').classList.add('done')); await sleep(1200); assert.equal((await seen()).length, 1); assert.equal(await p.evaluate(() => document.getElementById('ldpics').childNodes.length), 0); await end(); },
  async 'it doesn’t change pictures right at the end'() { const { p, slide, seen, tip, asked, end } = await open(); await slide(1, 8000); while (asked.length < 4) await sleep(50); await p.evaluate(() => { document.getElementById('lpct').textContent = '100%'; }); await sleep(HOLD + 600); assert.equal((await seen()).length, 1); assert.equal(await tip(), TIP[NAMES[0]]); assert.equal(await p.evaluate(() => document.querySelectorAll('.ldp').length), 1, 'it stays up till the yard’s there'); await p.evaluate(() => document.getElementById('loader').classList.add('done')); await sleep(1200); assert.equal(await p.evaluate(() => document.getElementById('ldpics').childNodes.length), 0); await end(); },
  async 'less movement for people who’ve asked for it'() { const { p, slide, end } = await open({ still: true }); await slide(2, 3 * HOLD); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.ldp:last-child img,.ldp:last-child>div')].map(e => getComputedStyle(e).animationName)), ['none', 'none', 'none']); await end(); },
};
// everything's on the screen, nothing's over the top of anything else, the name's not cut off, and the button can be pressed
for (const [w, h] of [[568, 320], [667, 325], [740, 360], [844, 390], [932, 430], [1024, 768], [1366, 768], [1920, 1080], [2560, 1080]]) CHECKS[`it all fits at ${w} × ${h}`] = async () => {
  const { p, slide, end } = await open({ w, h, first: 5 }); await slide(1, 8000);
  const look = () => p.evaluate(() => { const q = [...document.querySelectorAll('#loader .eyebrow,#loader h1,#lturn,#lerr,#retryLoad,#ltip,.lrow,#loader .bar')].filter(e => e.offsetHeight).map(e => { const r = e.getBoundingClientRect(); return [e.id || e.className || e.tagName, r.left, r.top, r.right, r.bottom, e.className === 'bar' ? 0 : e.scrollWidth - e.clientWidth]; }), b = document.getElementById('retryLoad').getBoundingClientRect(); return [q, b.height && document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.id]; });
  const fits = (what, [q, hit], names) => { assert.deepEqual(q.map(x => x[0]), names, what); q.forEach(([n, l, t, r, b, over], i) => { assert.ok(l >= 0 && t >= 0 && r <= w + .5 && b <= h + .5, `${what}: ${n} is off the screen (${[l, t, r, b].map(Math.round)})`); assert.ok(over <= 0, `${what}: ${n} is cut off`); if (i) assert.ok(t >= q[i - 1][4] - 1, `${what}: ${n} is over ${q[i - 1][0]}`); }); if (hit) assert.equal(hit, 'retryLoad', what); };
  for (const [k, t] of LIST) { await p.evaluate(t => { document.getElementById('ltip').textContent = t; document.getElementById('lmsg').textContent = 'Reconnecting for map file 3 (retry 2 of 2)…'; document.getElementById('lbytes').textContent = '18.7 of 18.7 MB'; document.getElementById('lpct').textContent = '100%'; }, t); fits(k, await look(), ['eyebrow', 'H1', 'ltip', 'lrow', 'bar']); }
  await p.evaluate(() => { document.getElementById('retryLoad').hidden = document.getElementById('lerr').hidden = false; document.getElementById('lerr').textContent = 'The scan could not be unpacked. (this browser could not decode a WebP texture)'; document.getElementById('lmsg').textContent = 'The scan could not be loaded.'; }); const r = await look(); fits('when it goes wrong', r, ['eyebrow', 'H1', 'lerr', 'retryLoad', 'lrow', 'bar']); assert.equal(r[1], 'retryLoad');
  await Promise.all([p.waitForEvent('domcontentloaded', { timeout: 8000 }), p.click('#retryLoad')]); await end();
};

(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH }); const todo = Object.entries(CHECKS), wrong = [];
  await Promise.all([0, 1, 2, 3].map(async () => { while (todo.length) { const [name, f] = todo.shift(); try { await f(); console.log('ok  ' + name); } catch (e) { wrong.push(name); console.error('NO  ' + name + '\n' + e.stack); } } }));
  await browser.close(); if (wrong.length) { console.error(`${wrong.length} wrong`); process.exitCode = 1; } else console.log(`Loading screen: all ${Object.keys(CHECKS).length} checks passed.`);
})();
