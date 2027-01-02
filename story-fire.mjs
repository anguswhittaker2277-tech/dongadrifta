// A crop on fire. It burns the way a paddock does: it catches off whatever's next to it, quicker downwind, and leaves black stubs and a red
// glow behind. None of it's real: only how the crop looks changes, and the game puts it back the way it was when the mission's over
// (see syFieldBack in index.html). The sums (CropFire) don't draw anything, so tools/check-story.mjs can run them; the rest is what you see.
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TICK = .1, LEAN = .043;      // (LEAN: how far off straight up and down the map the rows run, see rowAngle in wingfield.mjs)

/* ---------- what burns ---------- */
/* crop: the grid it's planted on (crop-grid.mjs: a bit of it's 2 m long, and 1 m across in the cotton or 2 m in the wheat). look(k, v): how bit k of it looks now (see look in crop-view.mjs).
   box: only what's inside this. wind: which way it's blowing and how hard, about 0 to 1 each way. cap: no more than this much alight at once */
export class CropFire {
  constructor(crop, look, { x0, x1, z0, z1, wind = [0, 0], cap = 220, rand = Math.random, life = [15, 12] }) {
    const I = [], J = []; for (const x of [x0, x1]) for (const z of [z0, z1]) { I.push(crop.row(x, z)); J.push(crop.section(x, z)); }
    const i0 = this.i0 = Math.min(...I), j0 = this.j0 = Math.min(...J), w = this.w = Math.max(...I) - i0 + 1, h = this.h = Math.max(...J) - j0 + 1, n = w * h;
    Object.assign(this, { crop, look, wind, cap, rand, life, rate: 1, t: 0, acc: 0, total: 0, burnt: 0, id: new Int32Array(n).fill(-1), s: new Uint8Array(n), left: new Float32Array(n), lit: new Float32Array(n), X: new Float32Array(n), Z: new Float32Array(n), alight: [], warm: [] });
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = crop.index(i0 + i, j0 + j); if (k < 0) continue; const x = crop.x(k), z = crop.z(k); if (x < x0 || x > x1 || z < z0 || z > z1) continue; const a = j * w + i; this.id[a] = k; this.s[a] = 1; this.X[a] = x; this.Z[a] = z; this.total++; look(k, 255); }
    this.near = []; for (let dj = -1; dj < 2; dj++) for (let di = -1; di < 2; di++) if (di || dj) { const d = Math.hypot(di * crop.step, dj * 2); this.near.push([di, dj, d]); }
    this.blow(...wind);
  }
  // which way it's blowing, and so how likely it is to go each way
  blow(x, z) { this.wind = [x, z]; const a = Math.cos(LEAN), b = Math.sin(LEAN); for (const n of this.near) { const u = n[0] * this.crop.step, v = n[1] * 2, dx = (u * a + v * b) / n[2], dz = (v * a - u * b) / n[2]; n[3] = clamp(1 + (dx * x + dz * z) * 1.5, .12, 2.6) / Math.sqrt(n[2]); } }
  cell(x, z) { const i = this.crop.row(x, z) - this.i0, j = this.crop.section(x, z) - this.j0; if (i < 0 || j < 0 || i >= this.w || j >= this.h) return -1; const a = j * this.w + i; return this.id[a] < 0 ? -1 : a; }
  // what's there: 0 nothing (or it's been picked), 1 standing, 2 alight, 3 burnt
  at(x, z) { const a = this.cell(x, z); return a < 0 ? 0 : this.s[a]; }
  // everything with its middle inside that circle
  *round(x, z, r) { const c = this.crop, i = c.row(x, z) - this.i0, j = c.section(x, z) - this.j0, R = Math.ceil(r / c.step), Rj = Math.ceil(r / 2); for (let b = Math.max(0, j - Rj); b <= Math.min(this.h - 1, j + Rj); b++) for (let a = Math.max(0, i - R); a <= Math.min(this.w - 1, i + R); a++) { const q = b * this.w + a; if (this.id[q] >= 0 && Math.hypot(this.X[q] - x, this.Z[q] - z) <= r) yield q; } }
  // picked before anybody got here: the stalks are all that's left. ok(x, z): which bits
  pick(ok) { for (let a = 0; a < this.s.length; a++) if (this.id[a] >= 0 && this.s[a] === 1 && ok(this.X[a], this.Z[a])) { this.s[a] = 0; this.total--; this.look(this.id[a], 1); } }
  // flattened, right down to the dirt
  // trod: it's only been knocked flat (and if it's burnt already, it stays burnt)
  trod(x, z, r) { for (const a of this.round(x, z, r)) if (this.s[a] === 1) { this.total--; this.s[a] = 0; this.look(this.id[a], 200 + Math.floor(Math.random() * 8)); } }
  flat(x, z, r) { for (const a of this.round(x, z, r)) { if (this.s[a] === 1) this.total--; this.s[a] = 0; this.look(this.id[a], 0); } }
  // and mown: whatever was standing there's been cut, and the rest of it's as it was
  mow(x, z, r) { for (const a of this.round(x, z, r)) if (this.s[a] === 1) { this.total--; this.s[a] = 0; this.look(this.id[a], 1); } }
  // been through here already: burnt, but nobody's counting it
  scar(x, z, r) { for (const a of this.round(x, z, r)) { if (this.s[a] !== 1) continue; this.total--; this.s[a] = 0; this.look(this.id[a], 2); } }
  catch(a, k = 1) { if (this.s[a] !== 1) return false; this.s[a] = 2; this.left[a] = (this.life[0] + this.rand() * this.life[1]) * k; this.lit[a] = this.t; this.alight.push(a); return true; }
  // set light to it. Gives back how much of it caught
  light(x, z, r = 1.1) { let n = 0; for (const a of this.round(x, z, r)) if (this.catch(a)) n++; if (!n) { const a = this.cell(x, z); if (a >= 0 && this.catch(a)) n++; } return n; }
  // most of what's in there has gone already, and it's still going round the edge
  gone(x, z, r) { for (const a of this.round(x, z, r)) { if (this.s[a] !== 1 || this.rand() > .94) continue; const d = Math.hypot(this.X[a] - x, this.Z[a] - z); if (d > r - 1.3) { if (this.rand() < .3) this.catch(a, .3 + this.rand() * .6); } else { this.s[a] = 3; this.burnt++; this.look(this.id[a], this.rand() < .12 ? 6 : 2); if (this.rand() < .1) this.warm.push([a, this.t - 5, 6]); } } }
  // is there anything alight that close?
  hot(x, z, r = .8) { for (const a of this.round(x, z, Math.max(r, this.crop.step > 1 ? 1.42 : 1.05))) if (this.s[a] === 2) return true; return false; }
  // how much of what there was is still standing, 0 to 1
  get standing() { return this.total ? 1 - (this.burnt + this.alight.length) / this.total : 1; }
  // it's out: whatever ok says (all of it, if there's no ok)
  douse(ok = () => true) { let n = 0; for (let q = this.alight.length - 1; q >= 0; q--) { const a = this.alight[q]; if (ok(this.X[a], this.Z[a])) { this.#gone(a, q, 3); n++; } } return n; }
  #gone(a, q, v = 12) { this.s[a] = 3; this.burnt++; const e = this.alight.pop(); if (q < this.alight.length) this.alight[q] = e; this.look(this.id[a], v); if (v > 2) this.warm.push([a, this.t, v]); }
  step(dt) {
    this.t += dt; this.acc += dt; let n = 0; while (this.acc >= TICK && n++ < 4) { this.acc -= TICK; this.tick(); } if (n) this.acc = Math.min(this.acc, TICK); return n > 0;
  }
  tick() {
    const { alight, near, s, w, h, id } = this, full = this.alight.length >= this.cap, p = this.rate * .135 * clamp(1.5 - alight.length / this.cap, .25, 1);
    for (let q = alight.length - 1; q >= 0; q--) {
      const a = alight[q]; if ((this.left[a] -= TICK) <= 0) { this.#gone(a, q); continue; } if (full) continue;
      const [di, dj, , k] = near[(this.rand() * 8) | 0]; if (this.rand() > p * k) continue; const i = a % w + di, j = ((a / w) | 0) + dj; if (i < 0 || j < 0 || i >= w || j >= h) continue; const b = j * w + i; if (id[b] >= 0) this.catch(b);
    }
    // what's burnt goes on glowing for a bit
    for (let q = this.warm.length - 1; q >= 0; q--) { const W = this.warm[q], v = Math.max(2, 12 - Math.floor((this.t - W[1]) / .85)); if (v >= W[2]) continue; W[2] = v; this.look(this.id[W[0]], v); if (v === 2) { const e = this.warm.pop(); if (q < this.warm.length) this.warm[q] = e; } }
  }
}

/* ---------- the flames ---------- */
// Upright squares that turn to face you, every one of them drawn in the same go, with the licking about done on the graphics chip
export class Flames {
  constructor(max) {
    const b = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), g = this.geo = new THREE.InstancedBufferGeometry(), at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); this.max = max; this.A = at('aAt', 4); this.Z = at('aSz', 3); this.n = 0; g.instanceCount = 0;
    const uniforms = this.u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 } }]);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, fog: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, vertexShader: `
      attribute vec4 aAt; attribute vec3 aSz; uniform float t; varying vec2 vU; varying vec3 vK;
      #include <fog_pars_vertex>
      void main() {
        vU = uv; vK = vec3(aSz.z, aAt.w, 1.); vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
        vec4 mvPosition = viewMatrix * vec4(aAt.xyz + r * ((position.x + sin(t * 2.3 + aAt.w * 9.) * .13 * uv.y) * aSz.x) + vec3(0., position.y * aSz.y, 0.), 1.);
        vK.z = smoothstep(1., 5.5, -mvPosition.z);      // (right in your face there's nothing to see but the heat of it)
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`, fragmentShader: `
      uniform float t; varying vec2 vU; varying vec3 vK;
      #include <fog_pars_fragment>
      float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main() {
        vec2 u = vec2(vU.x - .5, vU.y); float s = vK.y * 17.;
        float a = n(vec2(u.x * 5. + s, u.y * 2.6 - t * 2.8 + s)) * .62 + n(vec2(u.x * 11. - s, u.y * 6. - t * 5.)) * .38;
        float w = .5 - .4 * pow(u.y, .85), f = (1. - smoothstep(w * .25, w, abs(u.x + (a - .5) * .4 * u.y))) * smoothstep(1.05, .05, u.y + (a - .42) * 1.05) * smoothstep(0., .07, u.y) * vK.x;
        if (f < .015) discard;
        vec3 c = mix(mix(vec3(.55, .035, 0.), vec3(1., .24, .015), smoothstep(.06, .4, f)), vec3(1., .56, .12), smoothstep(.5, 1., f)); float k = min(1., f * 1.6) * vK.z;
        #ifdef USE_FOG
          k *= 1. - smoothstep(fogNear, fogFar, vFogDepth);
        #endif
        gl_FragColor = vec4(c * k, k * .74);      // (some of it's light, and most of it's in the way of what's behind it)
        #include <colorspace_fragment>
      }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 17; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  // one at x, z with its foot at y: w wide, h high, k (0 to 1) how much of a go it's having, seed so they're not all the same
  put(x, y, z, w, h, k = 1, seed = 0) { const i = this.n; if (i >= this.max) return; this.n++; const A = this.A.array, Z = this.Z.array; A[i * 4] = x; A[i * 4 + 1] = y; A[i * 4 + 2] = z; A[i * 4 + 3] = seed; Z[i * 3] = w; Z[i * 3 + 1] = h; Z[i * 3 + 2] = k; }
  end() { const n = this.n; this.geo.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const [a, k] of [[this.A, 4], [this.Z, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * k); a.needsUpdate = true; } }
  dispose() { this.geo.dispose(); this.mesh.material.dispose(); }
}

const dot = (stops, n = 64) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [a, b] of stops) g.addColorStop(a, b); x.fillStyle = g; x.fillRect(0, 0, n, n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
// (these two are made once and kept: the game's puffs have nowhere to give them back to)
let SMOKE = null, HALO = null;
export const smokePool = G => SMOKE ||= G.bangs.pool(dot([[0, '#fffc'], [.35, '#fff9'], [.7, '#fff3'], [1, '#fff0']]), { order: 15, max: 110 });
const seed = a => { const s = Math.sin(a * 12.9898) * 43758.5453; return s - Math.floor(s); };

/* A tankful of something wet, let go from up high: it comes down in lumps, and it splashes where it lands */
export class Slop {
  constructor(G, n) {
    this.G = G; this.n = n; this.i = 0; this.p = new Float32Array(n * 3).fill(-1e4); this.v = new Float32Array(n * 5); const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x4a3014, size: .46, transparent: true, opacity: .96 })); this.mesh.frustumCulled = false; G.prop(this.mesh);
  }
  drop(x, y, z, vx, vy, vz) { const i = this.i, a = i * 5; this.i = (i + 1) % this.n; this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.v[a] = vx; this.v[a + 1] = vy; this.v[a + 2] = vz; this.v[a + 3] = 9; this.v[a + 4] = this.G.h(x + vx * .85, z + vz * .85); }
  step(dt) {
    const { p, v } = this; for (let i = 0; i < this.n; i++) {
      const a = i * 5, b = i * 3; if (v[a + 3] <= 0) continue; if ((v[a + 3] -= dt) <= 0) { p[b + 1] = -1e4; continue; } v[a + 1] -= 9.8 * dt; p[b] += v[a] * dt; p[b + 1] += v[a + 1] * dt; p[b + 2] += v[a + 2] * dt;
      if (v[a + 3] > 2 && p[b + 1] < v[a + 4] + .06) { p[b + 1] = v[a + 4] + .08; v[a] = (Math.random() - .5) * 3; v[a + 1] = 1.4 + Math.random() * 2.4; v[a + 2] = v[a + 2] * .2 + (Math.random() - .5) * 2; v[a + 3] = .25 + Math.random() * .3; }
    } this.geo.attributes.position.needsUpdate = true;
  }
}

/* The whole show: the paddock's flames, smoke, sparks and the light off it all. G: what a mission gets given (syHost in index.html), crop: what's planted in it (G.cotton or G.wheat). bits is for
   flames that move about (torches, a bloke who's on fire): put them in it every step, before step() */
export class Blaze {
  constructor(G, crop, box) {
    const lite = G.lite; Object.assign(this, { G, lite, wide: Math.sqrt(crop.grid.step), fire: new CropFire(crop.grid, crop.look, { cap: lite ? 150 : 230, ...box }), field: new Flames(lite ? 90 : 170), bits: new Flames(lite ? 60 : 84), puffs: [], halos: [], lamps: [], pools: [], glows: [], sm: 0, haze: 1 });      // (haze: how much smoke comes off it all)
    smokePool(G); HALO ||= G.bangs.pool(dot([[0, '#ffffffb0'], [.18, '#ffffff66'], [.5, '#ffffff1c'], [1, '#ffffff00']]), { add: true, order: 16, max: 40 });
    G.prop(this.field.mesh); G.prop(this.bits.mesh);
    const n = this.N = lite ? 40 : 90, g = new THREE.BufferGeometry(); this.ep = new Float32Array(n * 3).fill(-1e4); this.ev = new Float32Array(n * 4); g.setAttribute('position', new THREE.BufferAttribute(this.ep, 3)); this.embers = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xff8a3a, size: .085, transparent: true, opacity: .95, depthWrite: false, blending: THREE.AdditiveBlending })); this.embers.frustumCulled = false; this.ei = 0; G.prop(this.embers);
  }
  // a flame that's somewhere else this step: a torch's (k: .5) or a bloke's. lamp: how much light comes off it
  flame(x, y, z, w, h, k = 1, id = 0, lamp = 0) { this.bits.put(x, y, z, w, h, k, id); if (lamp) this.lamps.push([x, y + h * .4, z, lamp, w]); }
  // petrol that's been spilt: burns wherever it's landed, for that long
  spill(x, z, r, life) { if (this.pools.length > 7) this.pools.shift(); this.pools.push({ x, z, r, life, t: 0, y: this.G.h(x, z), s: Math.random() * 90, n: Math.min(9, Math.round(2.4 * r)) }); }
  // is anything burning that close to there?
  near(x, z, r = .8) { for (const p of this.pools) if (Math.hypot(p.x - x, p.z - z) < p.r * .8 + r * .5 && p.t < p.life - .6) return true; return this.fire.hot(x, z, r); }
  // a soft glow round something for this step
  spot(x, y, z, size, k = .4, c = [1, .42, .12]) { this.glows.push([x, y, z, size, k, c]); }
  smoke(x, y, z, size = 1.4, life = 3.4, o = {}) {
    if (this.puffs.length > (this.lite ? 34 : 90) + (o.muck ? 18 : 0)) return; const s = this.G.bangs.puff(SMOKE); s.material.rotation = Math.random() * 6; s.position.set(x, y, z);
    this.puffs.push({ s, t: 0, life, size, vx: this.fire.wind[0] * 2.2 + (Math.random() - .5) * .7, vy: 1.9 + Math.random() * 1.3, vz: this.fire.wind[1] * 2.2 + (Math.random() - .5) * .7, glow: 1, grey: .15, ...o });
  }
  ember(x, y, z, v = 1) { const i = this.ei; this.ei = (i + 1) % this.N; this.ep[i * 3] = x; this.ep[i * 3 + 1] = y; this.ep[i * 3 + 2] = z; const a = i * 4; this.ev[a] = this.fire.wind[0] * 2.6 + (Math.random() - .5) * 2.4 * v; this.ev[a + 1] = (1.8 + Math.random() * 3) * v; this.ev[a + 2] = this.fire.wind[1] * 2.6 + (Math.random() - .5) * 2.4 * v; this.ev[a + 3] = .9 + Math.random() * 1.6; }
  step(dt) {
    const { G, fire, field, bits, lite } = this, cam = G.camera.position, F = fire, ticked = fire.step(dt), L = F.alight, t = field.u.t.value = bits.u.t.value = (field.u.t.value + dt) % 600;
    for (const p of [...this.pools]) { p.t += dt; if (p.t >= p.life) { this.pools.splice(this.pools.indexOf(p), 1); continue; } const k = Math.min(1, p.t * 4) * Math.min(1, (p.life - p.t) / 1.6); for (let i = 0; i < p.n; i++) { const a = i * 2.4 + p.s, d = p.r * .85 * Math.sqrt((i + .3) / p.n); this.flame(p.x + Math.cos(a) * d, p.y - .05, p.z + Math.sin(a) * d, 1.3 + seed(i + p.s) * .7, (1.1 + seed(i * 3 + p.s) * 1.3) * (.35 + .65 * k), k, i + p.s, i ? 0 : .95 * k); } if (Math.random() < dt * 5 * this.haze) this.smoke(p.x, p.y + 1.3, p.z, 1.5, 2.6); }
    bits.end(); bits.begin();
    if (ticked || !this.order) {
      // the nearest ones get the most flames: past what there's room for, they're fewer and bigger
      const D = this.order = L.map(a => [a, (F.X[a] - cam.x) ** 2 + (F.Z[a] - cam.z) ** 2]).sort((a, b) => a[1] - b[1]), n = D.length, near = Math.floor(field.max * .62); field.begin();
      const far = Math.max(1, (n - near) / Math.max(1, field.max - near)), big = Math.min(2.1, Math.sqrt(far));
      for (let i = 0, q = 0; q < n && i < field.max; i++, q = i < near ? i : Math.floor(near + (i - near) * far)) { const a = D[q][0], r = seed(a), l = F.left[a], k = Math.min(1, l / 3) * Math.min(1, .3 + (F.t - F.lit[a]) * .3), z = (i < near ? 1 : big) * this.wide, x = F.X[a], y = F.Z[a]; field.put(x + (r - .5) * .7, this.floor(a, x, y), y + (seed(a + 9) - .5) * 1.3, (1.7 + r * 1.1) * z, (1.7 + seed(a + 5) * 2.3) * z * (.4 + .6 * k), .55 + .45 * k, r * 6); }
      field.end();
    }
    // smoke and sparks off whatever's burning, more of it near you
    if (L.length && this.haze > 0 && (this.sm -= dt) <= 0) { this.sm = (lite ? .11 : .055) / this.haze; const D = this.order, q = D[Math.floor(Math.random() ** 1.6 * D.length)], a = q?.[0]; if (a !== undefined) { const x = F.X[a], z = F.Z[a], y = this.floor(a, x, z); this.smoke(x, y + 2, z, 2.4 + Math.random() * 1.4, 3.6 + Math.random() * 2); for (let i = 0; i < (lite ? 1 : 2); i++) this.ember(x, y + .8, z); } }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i], s = p.s; p.t += dt; const k = p.t / p.life; if (k >= 1) { G.bangs.gone(s); this.puffs[i] = this.puffs.at(-1); this.puffs.pop(); continue; }
      p.vy *= Math.exp(-.25 * dt); s.position.x += p.vx * dt; s.position.y += p.vy * dt; s.position.z += p.vz * dt; s.scale.setScalar(p.size * (1 + k * 2.6)); const g = p.glow * Math.max(0, 1 - k * 1.7); if (p.muck) s.material.color.setRGB(.06, .034, .012); else s.material.color.setRGB(p.grey + g * .3, p.grey * .95 + g * .075, p.grey * .93); s.material.opacity = Math.min(1, k * 7) * (1 - k) * (p.thick || .5);
    }
    { const P = this.ep, V = this.ev; for (let i = 0; i < this.N; i++) { const a = i * 4; if (V[a + 3] <= 0) continue; if ((V[a + 3] -= dt) <= 0) { P[i * 3 + 1] = -1e4; continue; } V[a] += Math.sin(t * 7 + i) * dt * 3; P[i * 3] += V[a] * dt; P[i * 3 + 1] += V[a + 1] * dt; P[i * 3 + 2] += V[a + 2] * dt; } this.embers.geometry.attributes.position.needsUpdate = true; }
    this.light(dt, t);
  }
  floor(a, x, z) { return (this.Y ||= new Map()).get(a) ?? (this.Y.set(a, this.G.h(x, z)), this.Y.get(a)); }
  // What it lights up: the thick of it near you, and then the next lot of it along (or whoever's torch is nearest). And a glow round each of them
  light(dt, t) {
    const { G, fire: F, halos } = this, me = G.me, C = [[0, 0, 0], [0, 0, 0]], cam = G.camera.position, cut = G.S0.scene;      // (in a scene the camera's somewhere else all of a sudden, so the light is too)
    for (const a of F.alight) { const d = Math.hypot(F.X[a] - me.x, F.Z[a] - me.z), w = 1 / (1 + (d / 16) ** 2); C[0][0] += F.X[a] * w; C[0][1] += F.Z[a] * w; C[0][2] += w; } if (C[0][2]) { C[0][0] /= C[0][2]; C[0][1] /= C[0][2]; for (const a of F.alight) { if (Math.hypot(F.X[a] - C[0][0], F.Z[a] - C[0][1]) < 20) continue; const d = Math.hypot(F.X[a] - me.x, F.Z[a] - me.z), w = 1 / (1 + (d / 22) ** 2); C[1][0] += F.X[a] * w; C[1][1] += F.Z[a] * w; C[1][2] += w; } if (C[1][2]) { C[1][0] /= C[1][2]; C[1][1] /= C[1][2]; } }
    const near = this.lamps.sort((a, b) => (a[0] - cam.x) ** 2 + (a[2] - cam.z) ** 2 - (b[0] - cam.x) ** 2 - (b[2] - cam.z) ** 2)[0], at = this.at ||= [[0, 0, 0, 0], [0, 0, 0, 0]], flick = i => .86 + .14 * Math.sin(t * (11 + i * 3)) * Math.sin(t * 7.3 + i) + (Math.random() - .5) * .07;
    for (let i = 0; i < 2; i++) {
      let [x, z, w] = C[i], want = null; if (w > .02) want = [x, G.h(x, z) + 3.1, z, Math.min(1.55, .22 + w * .075)]; if (near && (!want || i && near[3] > want[3] * .5)) want = [near[0], near[1] + .3, near[2], near[3], near[5]]; const A = at[i], k = Math.min(1, dt * 5);
      if (!want) A[3] += (0 - A[3]) * k; else if (A[3] < .03 || Math.hypot(A[0] - want[0], A[2] - want[2]) > (cut ? 6 : 30)) { if (cut || A[3] < .05) { A[0] = want[0]; A[1] = want[1]; A[2] = want[2]; A[3] = cut ? want[3] : .05; } else A[3] += (0 - A[3]) * Math.min(1, k * 2); } else for (let j = 0; j < 4; j++) A[j] += (want[j] - A[j]) * k; if (want) A[4] = !!want[4]; G.glow(i, A[0], A[1], A[2], A[3] > .01 ? A[3] * flick(i) : 0, A[4]);
    }
    // halos: one on each lamp, and big soft ones over the thick of it
    let n = 0; const halo = (x, y, z, size, o, r = 1, g = .42, b = .12) => { const s = halos[n] ||= G.bangs.puff(HALO); n++; s.visible = true; s.position.set(x, y, z); s.scale.setScalar(size); s.material.opacity = o; s.material.color.setRGB(r, g, b); };
    for (const l of this.lamps.slice(0, 14)) halo(l[0], l[1], l[2], 2.1 + l[4] * 3.6, .5 * flick(n)); const D = this.order || [], m = Math.min(this.lite ? 5 : 9, Math.ceil(D.length / 9)); for (let i = 0; i < m; i++) { const q = D[Math.floor((i + .5) / m * D.length)]; if (q) halo(F.X[q[0]], this.floor(q[0], F.X[q[0]], F.Z[q[0]]) + 1.6, F.Z[q[0]], 9, .2 * flick(i)); }
    for (const [x, y, z, s, k, c] of this.glows) if (n < 38) halo(x, y, z, s, k, ...c); this.glows.length = 0;
    for (let i = n; i < halos.length; i++) halos[i].visible = false; this.lamps.length = 0;
  }
  // all of it put away
  dispose() { for (const p of this.puffs) this.G.bangs.gone(p.s); for (const s of this.halos) this.G.bangs.gone(s); this.puffs = []; this.halos = []; this.field.dispose(); this.bits.dispose(); this.embers.material.dispose(); }
}
