// First half of making yard-trim.mjs (the second is trim-yard.py): gets the drone scan out of the game as it was flown, before anything's been laid flat. Serve the checkout on port 3000.
//   node tools/trim-yard.cjs folder && python3 tools/trim-yard.py folder > yard-trim.mjs
// Leaves in folder: pos.bin, idx.bin (every point and triangle of it), info.json (the yard's line) and p1–p4.jpg (from straight above, nothing else drawn).
const { chromium } = require('playwright'), fs = require('fs'), dir = process.argv[2];
if (!dir) { console.error('node tools/trim-yard.cjs folder'); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });
const PICTURES = [[-140, 80, -140, 140], [70, 290, -70, 180], [90, 290, 170, 310], [120, 280, 300, 460]];
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1300, height: 1300 } }), url = 'http://127.0.0.1:3000/?solo=1';
    await page.addInitScript(() => { localStorage.setItem('wfy.sound', '0'); localStorage.setItem('wfy.adult', '1'); localStorage.setItem('wfy.gfx', 'normal'); });
    await page.route(url, async route => { const r = await route.fetch(); let s = await r.text(); for (const [a, b] of [['renderer.setAnimationLoop(frame);', 'window.ev = s => eval(s);'], ['laid.lay(g.attributes.position);', ''], ['if (laid.under(v0, v1, v2)) continue;', ''], ['EDGE.grade(pos, lot);', ''], ['if (EDGE.cut(cxT, czT)) continue;', '']]) { if (s.split(a).length !== 2) throw Error('index.html has changed: ' + a); s = s.replace(a, b); } await route.fulfill({ response: r, body: s }); });
    await page.goto(url, { timeout: 120000 }); await page.waitForFunction(() => window.__game?.ready, null, { timeout: 180000 });
    const ev = s => page.evaluate(s => window.ev(s), s);
    fs.writeFileSync(dir + '/info.json', await ev(`(() => { const base = []; let n = 0, m = 0; SLOD.src.forEach((s, i) => { base[i] = n; n += s.pos.count; }); for (const t of SLOD.tiles) m += t.arr.length; const pos = new Float32Array(n * 3), idx = new Uint32Array(m); let q = 0;
      SLOD.src.forEach((s, i) => { for (let k = 0; k < s.pos.count; k++) { const o = (base[i] + k) * 3; pos[o] = s.pos.getX(k); pos[o + 1] = s.pos.getY(k); pos[o + 2] = s.pos.getZ(k); } }); for (const t of SLOD.tiles) for (const k of t.arr) idx[q++] = k + base[t.s]; window.raw = { pos, idx }; return JSON.stringify({ points: n, triangles: m / 3, boundary }); })()`));
    for (const k of ['pos', 'idx']) { const parts = [], all = await page.evaluate(k => raw[k].byteLength, k); for (let o = 0; o < all; o += 3e6) parts.push(Buffer.from(await page.evaluate(([k, o]) => { const b = new Uint8Array(raw[k].buffer, o, Math.min(3e6, raw[k].byteLength - o)); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); }, [k, o]), 'base64')); fs.writeFileSync(`${dir}/${k}.bin`, Buffer.concat(parts)); }
    await ev(`{ const on = new Set(SLOD.tiles.map(t => t.mesh)), w = SLOD.tiles[0].mesh.parent; for (const c of scene.children) if (c !== w) c.visible = false; for (const c of w.children) { c.visible = on.has(c); c.frustumCulled = false; } scene.background = new THREE.Color(0xff00ff); scene.fog = null; } void 0`); await page.waitForTimeout(1500);
    for (const [i, [x0, x1, z0, z1]] of PICTURES.entries()) { const k = 1300 / Math.max(x1 - x0, z1 - z0); await page.setViewportSize({ width: Math.round((x1 - x0) * k), height: Math.round((z1 - z0) * k) }); await page.waitForTimeout(300);
      fs.writeFileSync(`${dir}/p${i + 1}.jpg`, Buffer.from((await ev(`(() => { const c = new THREE.OrthographicCamera(${(x0 - x1) / 2}, ${(x1 - x0) / 2}, ${(z1 - z0) / 2}, ${(z0 - z1) / 2}, 1, 600); c.position.set(${(x0 + x1) / 2}, 250, ${(z0 + z1) / 2}); c.up.set(0, 0, -1); c.lookAt(${(x0 + x1) / 2}, 0, ${(z0 + z1) / 2}); c.updateMatrixWorld(true); renderer.setSize(innerWidth, innerHeight); renderer.render(scene, c); return renderer.domElement.toDataURL('image/jpeg', .92); })()`)).split(',')[1], 'base64')); }
    console.log(fs.readFileSync(dir + '/info.json', 'utf8').slice(0, 44));
  } finally { await browser.close(); }
})().catch(e => { console.error(e.message || e); process.exitCode = 1; });
