// The photo studio: the game with its loop taken out, posing its own people and machines. Every picture's taken as separate sheets
// (flat colour, surface, depth, where the light falls) for ink.py to draw from. The pictures themselves are in scenes.js.
const { chromium } = require('playwright'), fs = require('node:fs'), path = require('node:path'), WORK = exports.WORK = process.env.WORK || path.join(require('node:os').tmpdir(), 'donga-loading');
// Every shader the game makes gets a way of putting out one of the sheets instead of its usual colour
function hook() {
  const P = WebGL2RenderingContext.prototype, was = P.shaderSource;
  const FOLDS = `
    float stH(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float stN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(stH(i), stH(i + vec3(1, 0, 0)), f.x), mix(stH(i + vec3(0, 1, 0)), stH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(stH(i + vec3(0, 0, 1)), stH(i + vec3(1, 0, 1)), f.x), mix(stH(i + vec3(0, 1, 1)), stH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    float stR(float n) { n = abs(n * 2. - 1.); return 1. - sqrt(n * n + .004); }
    float stFold(vec3 p, float arm, float leg) {      // creases that hang from the shoulders and run across the waist, the elbows and the knees
      float w = stN(p * 7. + 5.), v = stN(p * 4. + 21.), ax = sqrt(p.x * p.x + .0016), s = smoothstep(-.03, .03, p.x) * 2. - 1.;
      if (arm > .004) { float a = arm * 1.3; return smoothstep(0., .05, a) * (stR(stN(vec3(a * 15. + w * 2.2 + p.y * 9., p.z * 8. - a * 6., 9.))) + .5 * stR(stN(vec3(a * 27. + v * 3., p.z * 11., 4.)))) * (.35 + .75 * smoothstep(.16, 0., abs(a - .46)) + .5 * smoothstep(.16, .02, a)); }
      if (leg > .004) { float l = leg * 1.3; return (stR(stN(vec3(p.x * 8., l * 13. + w * 2.4 + ax * 16., p.z * 7.))) + .5 * stR(stN(vec3(p.x * 15., l * 9. + v * 2., p.z * 13.)))) * (.45 + .7 * max(smoothstep(.16, 0., abs(l - .5)), smoothstep(.22, 0., l))) * smoothstep(.03, .3, l); }
      float d = stR(stN(vec3(p.x * 6. + v * 1.6, p.y * 15. - ax * 24. + w * 2.6, p.z * 5.))), h = stR(stN(vec3(p.x * 4. + 7., p.y * 26. + w * 3. + ax * 9., p.z * 5.))), pit = smoothstep(.2, .05, length(vec2(ax - .17, p.y - 1.3)));
      d *= 1. - smoothstep(.135, .165, ax) * smoothstep(1.26, 1.3, p.y); return d * (.35 + .8 * pit) * smoothstep(1.08, 1.24, p.y) + h * smoothstep(1.34, 1.08, p.y) * 1.05 * smoothstep(.97, 1.07, p.y);
    }`;
  P.shaderSource = function (sh, s) {
    if (/pplReg\(position/.test(s)) s = s.replace('rg.x * 0.005', 'rg.x * (0.005 + .015 * smoothstep(1.4, 1.07, position.y) * (1. - step(.004, a1.z)) * smoothstep(.06, .17, length(vec2(abs(position.x) - .19, position.y - 1.31))) + .013 * smoothstep(.05, .3, a1.z * 1.3))').replace('rg.y * 0.007', 'rg.y * (0.007 + .012 * smoothstep(.08, .4, a1.w * 1.3))');
    s = s.replace('vA0.w * 0.45', 'vA0.w * 0.22');
    if (/PhysicalMaterial material;/.test(s) && /pplReg\(p, vA1/.test(s)) s = s.replace(/void\s+main\s*\(\s*\)\s*\{/, FOLDS + '\nvoid main() {').replace('PhysicalMaterial material;', `{
        vec4 rg = pplReg(vR, vA1, vA2, uSt, uFx); float cl = clamp(rg.x + rg.y, 0., 1.);
        if (cl > .5) { float h = stFold(vR, vA1.z, vA1.w) * .034; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float de = dot(dx, r1); normal = normalize(abs(de) * normal - sign(de) * (dFdx(h) * r1 + dFdy(h) * r2)); }
      }
      PhysicalMaterial material;`);
    if (/void\s+main\s*\(/.test(s) && /gl_FragColor/.test(s) && this.getShaderParameter(sh, this.SHADER_TYPE) === this.FRAGMENT_SHADER) {
      const alb = /vec4\s+diffuseColor\s*=/.test(s), lit = /vec3\s+normal\s*=/.test(s), rough = /float\s+roughnessFactor\s*=/.test(s), metal = /float\s+metalnessFactor\s*=/.test(s), glow = /vec3\s+totalEmissiveRadiance\s*=/.test(s), dir = /ReflectedLight\s+reflectedLight\s*=/.test(s), sun = /float\s+ddSun\s*\(/.test(s) && /ddSun\(ddW\)/.test(s);
      s = s.replace(/material\.diffuseColor\s*=\s*diffuseColor\.rgb/, 'material.diffuseColor = uPASS == 4 ? vec3(1.) : diffuseColor.rgb');
      s = s.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, 'uniform int uPASS;\nvoid main() {');
      const e = s.lastIndexOf('}');
      s = s.slice(0, e) + `
        if (uPASS == 1) gl_FragColor = vec4(${alb ? 'pow(clamp(diffuseColor.rgb, 0., 1.), vec3(1. / 2.2))' : 'gl_FragColor.rgb'}, 1.);
        else if (uPASS == 2) gl_FragColor = vec4(${lit ? 'normalize(normal) * .5 + .5' : 'vec3(0.)'}, 1.);
        else if (uPASS == 3) { vec3 q = fract(gl_FragCoord.z * vec3(1., 255., 65025.)); q -= q.yzz * vec3(1. / 255., 1. / 255., 0.); gl_FragColor = vec4(q, 1.); }
        else if (uPASS == 4) gl_FragColor = vec4(${dir && lit ? 'reflectedLight.directDiffuse' : sun ? 'vec3(clamp((ddSun(ddW) - .68) / .38, 0., 1.))' : 'vec3(1.)'}, 1.);
        else if (uPASS == 5) gl_FragColor = vec4(${rough ? 'roughnessFactor' : '1.'}, ${metal ? 'metalnessFactor' : '0.'}, ${glow ? 'clamp(dot(totalEmissiveRadiance, vec3(.34)), 0., 1.)' : '0.'}, 1.);
      ` + s.slice(e);
    }
    return was.call(this, sh, s);
  };
}
// Runs inside the game's own module
const STAGE = `
window.STU = (() => {
  const gl = renderer.getContext(), T = THREE, near = .1, far = 2500;
  const pass = n => { for (const p of renderer.info.programs) { const l = gl.getUniformLocation(p.program, 'uPASS'); if (l) { gl.useProgram(p.program); gl.uniform1i(l, n); } } renderer.resetState(); };
  const junk = o => o.isSprite || o.isPoints || o.isLine || o === SKY_MESH || o === BLOB.mesh || o === DUSTR.mesh || o === PAD.mesh || o === GD.mesh || (o.isMesh && [].concat(o.material).every(m => m.transparent && !m.depthWrite && !/glass/i.test(m.name || '') && !o.userData.stuKeep));
  const lights = () => { const L = []; scene.traverse(o => { if (o.isLight && o !== sun) L.push(o); }); return L; };
  // cam: {eye, at, fov, roll}; key, rim: where the light comes from; box: how far round 'mid' the shadows reach; figs: what's in front (cut out on its own when only = 'figs', left out when only = 'rest')
  function shoot(o) {
    const { W, H, eye, at, fov = 40, roll = 0, figs = [], only = '', key, rim, mid = at, box = 6 } = o, out = {}, cv = renderer.domElement;
    const cam = new T.PerspectiveCamera(fov, W / H, near, far); cam.position.set(...eye); cam.lookAt(...at); if (roll) cam.rotateZ(roll); cam.updateMatrixWorld(true); cam.layers.enableAll();
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.setRenderTarget(null);
    const undo = [], set = (a, k, v) => { undo.push([a, k, a[k]]); a[k] = v; };
    scene.traverse(q => { if (q.visible && junk(q)) set(q, 'visible', false); }); const isFig = q => { for (; q; q = q.parent) if (figs.includes(q)) return true; return false; };
    if (only === 'figs') for (const c of scene.children) { if (c.isLight || figs.includes(c) || c === sun.target || c === camera) continue; let has = false; c.traverse(q => { has ||= figs.includes(q); }); if (!has && c.visible) set(c, 'visible', false); }
    if (only === 'figs') scene.traverse(q => { if (q.isMesh && q.visible && !isFig(q)) set(q, 'visible', false); });
    if (only === 'rest') { const ghost = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, transparent: true }); scene.traverse(q => { if (q.isMesh && isFig(q)) set(q, 'material', Array.isArray(q.material) ? q.material.map(m => m.visible ? ghost : m) : ghost); }); }      // (gone from the picture, but their shadows aren't)
    scene.traverse(q => { if (q.isMesh) { set(q, 'castShadow', !(q.userData.noCast)); set(q, 'receiveShadow', true); } });
    set(scene, 'background', null); set(scene, 'fog', scene.fog); const bg = new T.Color(); renderer.getClearColor(bg); const ba = renderer.getClearAlpha();
    const L = lights(); for (const l of L) set(l, 'intensity', 0); const sunI = sun.intensity, sunC = sun.color.clone(), sd = SUN_DIR.clone(), G = GROUND_LIGHT, gs = G.sunStrength.value, gt = G.terrainLight.value.clone(); G.terrainLight.value.set(1, 1, 1);
    const shade = from => { SUN_DIR.set(...from).normalize(); sun.color.setRGB(1, 1, 1); sun.intensity = Math.PI; sun.target.position.set(...mid); sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 120); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); sun.castShadow = true;
      const s = sun.shadow, c = s.camera; if (s.mapSize.x !== 4096) { s.mapSize.set(4096, 4096); s.map?.dispose(); s.map = null; } c.left = c.bottom = -box; c.right = c.top = box; c.near = 1; c.far = 260; c.updateProjectionMatrix(); s.bias = -.0006; s.normalBias = box * .0028; s.autoUpdate = false; s.needsUpdate = true; DDSH.u.ddShTx.value = 1 / 4096;
      pass(0); renderer.render(scene, cam); DDSH.u.ddShMap.value = s.map.texture; DDSH.u.ddShOn.value = 1; };      // (the shadows get worked out here and stay put: during a pass they'd come out as colours)
    const snap = (name, n, clear = 0) => { renderer.setClearColor(clear, 1); pass(n); renderer.render(scene, cam); out[name] = cv.toDataURL('image/png').split(',')[1]; };
    try {
      G.sunStrength.value = 0; renderer.compile(scene, cam); shade(key);
      snap('albedo', 1); snap('normal', 2); snap('depth', 3, 0xffffff); snap('shine', 5, 0xff0000); G.sunStrength.value = 1; snap('key', 4); if (rim) { shade(rim); snap('rim', 4); } if (only !== 'figs') { shade([.02, 1, .03]); snap('top', 4); }
    } finally { pass(0); for (const [a, k, v] of undo.reverse()) a[k] = v; renderer.setClearColor(bg, ba); sun.intensity = sunI; sun.color.copy(sunC); SUN_DIR.copy(sd); G.sunStrength.value = gs; G.terrainLight.value.copy(gt); }
    const mk = {}; for (const k in o.marks || {}) { const q = new T.Vector3(...o.marks[k]).project(cam); mk[k] = [(q.x + 1) / 2, (1 - q.y) / 2, q.z]; } out.cam = { marks: mk, near, far, fov, view: cam.matrixWorldInverse.toArray(), eye, at, W, H }; return out;
  }
  // a line's got no thickness to draw: make rods of them
  function rods(o, r = .008) { const p = o.geometry.attributes.position, n = Math.floor((o.geometry.drawRange.count === Infinity ? p.count : Math.min(p.count, o.geometry.drawRange.count)) / 2), g = new T.CylinderGeometry(r, r, 1, 5, 1, true), m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: o.material.color, roughness: .8 }), n), a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), M = new T.Matrix4();
    for (let i = 0; i < n; i++) { a.fromBufferAttribute(p, i * 2); b.fromBufferAttribute(p, i * 2 + 1); d.subVectors(b, a); const L = d.length() || 1e-4; q.setFromUnitVectors(up, d.divideScalar(L)); M.compose(a.add(b).multiplyScalar(.5), q, new T.Vector3(1, L, 1)); m.setMatrixAt(i, M); } m.frustumCulled = false; m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); o.parent.add(m); return m; }
  // how far off somebody's body is from a flat square w by h, held out in one of their joints' own space (M: where), looking 'deep' metres in. Gives B(u, v): 0-1, 1 = nothing there
  function gauge(P, joint, M, w, h, deep, n = 384) { const c = new T.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0, deep), rt = new T.WebGLRenderTarget(n, n, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); P[joint].updateWorldMatrix(true, false); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; c.matrixWorld.copy(P[joint].matrixWorld).multiply(M); c.matrixWorldInverse.copy(c.matrixWorld).invert(); const root = P.root, hid = []; scene.traverse(q => { if (q.isMesh && q.visible) { let mine = false; for (let a = q; a; a = a.parent) mine ||= a === root; if (!mine || !q.isSkinnedMesh) { hid.push(q); q.visible = false; } } });
    const cc = new T.Color(); renderer.getClearColor(cc); const ca = renderer.getClearAlpha(); renderer.setClearColor(0xffffff, 1); for (const k of [0, 3]) { renderer.setRenderTarget(rt); pass(k); renderer.setRenderTarget(null); renderer.setRenderTarget(rt); renderer.render(scene, c); } const B = new Uint8Array(n * n * 4); renderer.readRenderTargetPixels(rt, 0, 0, n, n, B); pass(0); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); for (const q of hid) q.visible = true; rt.dispose();
    const Z = new Float32Array(n * n); for (let i = 0; i < n * n; i++) Z[i] = (B[i * 4] + B[i * 4 + 1] / 255 + B[i * 4 + 2] / 65025) / 255; return { Z, n }; }
  // how far out the front of them is, in their chest's own measurements: relief(P)(x, y) -> z. (Do it with their arms down)
  function relief(P, w = .3, y0 = -.2, y1 = .56) { const { Z, n } = gauge(P, 'torso', new T.Matrix4().makeTranslation(0, (y0 + y1) / 2, .5), w * 2, y1 - y0, 1); return (x, y) => { const u = Math.min(n - 1.001, Math.max(0, (x + w) / (2 * w) * n - .5)), v = Math.min(n - 1.001, Math.max(0, (y - y0) / (y1 - y0) * n - .5)), i = u | 0, j = v | 0, f = u - i, e = v - j; return .5 - ((Z[j * n + i] * (1 - f) + Z[j * n + i + 1] * f) * (1 - e) + (Z[j * n + n + i] * (1 - f) + Z[j * n + n + i + 1] * f) * e); }; }
  // where a foot is under its knee: the middle of the heel's end, which way it points, how long and wide it is, and how far down the ground is
  function foot(P, side) { const up = new T.Matrix4().makeBasis(new T.Vector3(1, 0, 0), new T.Vector3(0, 0, 1), new T.Vector3(0, -1, 0)).setPosition(0, -.75, .04), { Z, n } = gauge(P, side > 0 ? 'kneeL' : 'kneeR', up, .5, .5, .4), pts = [], ds = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + .5) / n - .5) * .5, d = Z[j * n + i]; if (Math.abs(x) < .115 && d < .7 && d > .1) ds.push(d); } ds.sort((a, b) => a - b); const lo = ds[Math.min(ds.length - 1, 150)];
    let mx = 0, mz = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + .5) / n - .5) * .5, z = ((j + .5) / n - .5) * .5 + .04; if (Math.abs(x) < .115 && Z[j * n + i] < lo + .05 / .4 && Z[j * n + i] > lo - .03) { pts.push([x, z]); mx += x; mz += z; } } mx /= pts.length; mz /= pts.length; let xx = 0, zz = 0, xz = 0; for (const [x, z] of pts) { xx += (x - mx) ** 2; zz += (z - mz) ** 2; xz += (x - mx) * (z - mz); }
    const a = .5 * Math.atan2(2 * xz, zz - xx), A = pts.map(([x, z]) => [(x - mx) * Math.cos(a) - (z - mz) * Math.sin(a), (x - mx) * Math.sin(a) + (z - mz) * Math.cos(a)]), q = (k, f) => A.map(p => p[k]).sort((a, b) => a - b)[Math.floor((A.length - 1) * f)]; const l0 = q(1, 0), l1 = q(1, 1), w0 = q(0, .002), w1 = q(0, .998); return { a, len: l1 - l0, wide: w1 - w0, y: -.75 + lo * .4, x: mx + Math.sin(a) * l0 + Math.cos(a) * (w0 + w1) / 2, z: mz + Math.cos(a) * l0 - Math.sin(a) * (w0 + w1) / 2 }; }
  const run = (n, f) => { for (let i = 0; i < n; i++) { f?.(i); updateWorld(1/60, 1/60); } };
  const time = h => { WX.hour = h; WX.cycle = false; WX.mode = 'clear'; WX.manualUntil = WX.t + 1e6; WX.dirty = true; };
  return { shoot, run, time, pass, rods, relief, foot };
})(); void 0`;
exports.boot = async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--disable-features=LocalNetworkAccessChecks'] }), ctx = await browser.newContext({ viewport: { width: 800, height: 450 }, deviceScaleFactor: 2 }), page = await ctx.newPage(), logs = [];
  await ctx.addInitScript(() => { localStorage.setItem('wfy.sound', '0'); localStorage.setItem('wfy.gfx', 'high'); localStorage.setItem('wfy.fun', JSON.stringify({ met: true, hush: { tip: 1, board: 1 } })); }); await ctx.addInitScript(hook);
  page.on('pageerror', e => logs.push('PAGEERROR ' + (e.stack || e.message).slice(0, 600))); page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_NAME|net::/.test(m.text())) logs.push(m.text().slice(0, 1200)); });
  const url = (process.env.BASE || 'http://127.0.0.1:3000/') + '?solo=1&welcome=0'; await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
  await page.route(url, async route => { const res = await route.fetch(); await route.fulfill({ response: res, body: (await res.text()).replace('renderer.setAnimationLoop(frame);', 'window.ev = s => eval(s);') }); });
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 }); await page.waitForFunction(() => window.__game?.ready && __game.VEH.bmw.doors, null, { timeout: 90000 });
  await page.evaluate(async () => { const on = () => ev('GS.ready && HV.ready && CF.ready && MT.ready && MM.ready && AG.ready && DM.ready && !!M8.model && !!VEHICLES.ute.root.userData.ready'); for (let i = 0; i < 500 && !on(); i++) { ev('updateWorld(1/60, 1/60); void 0'); await new Promise(r => setTimeout(r, 25)); } });
  const E = c => page.evaluate(c => window.ev(c), c); await E(STAGE); await E(`syLoad?.(); void 0`).catch(() => {});
  return { browser, page, logs, ev: E, take: async (name, code) => { const s = await E(`STU.shoot(${code})`), d = path.join(WORK, name); fs.mkdirSync(d, { recursive: true }); for (const k in s) fs.writeFileSync(path.join(d, k + (k === 'cam' ? '.json' : '.png')), k === 'cam' ? JSON.stringify(s[k]) : Buffer.from(s[k], 'base64')); } };
};
