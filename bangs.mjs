/* Things going bang: the flames, the smoke and what comes off, drawn cheaply enough that there can be plenty of it.

   A sprite each meant a draw call for every puff: thirty-odd for one rocket, and seven more for every wreck that was still burning.
   Here each puff's a copy of one little square that faces the camera, so all the flames there are get drawn in one go, and all the
   smoke in another. Whatever throws them about gets something that looks like a sprite: position, scale, visible, userData, and a
   material with opacity, color and rotation.

   Also in here: the bits that come off (chunks), the ring a blast pushes along the ground, and a picker's worth of cotton. */

const VERT = `
attribute vec4 aAt; attribute vec2 aSize; attribute vec4 aCol; varying vec2 vU; varying vec4 vC;
#include <fog_pars_vertex>
void main() {
  vU = uv; vC = aCol;
  vec4 mvPosition = viewMatrix * vec4(aAt.xyz, 1.);
  float c = cos(aAt.w), s = sin(aAt.w); vec2 q = position.xy * aSize;
  mvPosition.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`, FRAG = `
uniform sampler2D map; varying vec2 vU; varying vec4 vC;
#include <fog_pars_fragment>
void main() {
  gl_FragColor = texture2D(map, vU) * vC;
  if (gl_FragColor.a < .004) discard;
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/* floor(x, z, y): how high the ground is there, for something at y (cheap: it's asked for every bit in the air).
   low: a device that hasn't much to spare. trail(x, y, z): leave a bit of smoke there */
export function createBangs({ THREE, scene, camera, floor, trail, low }) {
  const pools = [], up = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), ax = new THREE.Vector3(), one = new THREE.Vector3(), c1 = new THREE.Color();

  /* ---------- puffs ---------- */
  // add: they light up what's behind them (flames), rather than cover it (smoke). order: what they're drawn after. max: no more than this many at once
  function pool(map, { add = false, order = 15, max = 160 } = {}) {
    const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1), at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv);
    const A = at('aAt', 4), Z = at('aSize', 2), C = at('aCol', 4), uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null } }]); uniforms.map.value = map; g.instanceCount = 0;
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    mesh.frustumCulled = false; mesh.renderOrder = order; mesh.visible = false; scene.add(mesh);
    const P = { map, add, max, g, A, Z, C, mesh, list: [], see: [] }; pools.push(P); return P;
  }
  function puff(P) {
    const s = { position: new THREE.Vector3(), scale: new THREE.Vector3(1, 1, 1), visible: true, userData: {}, material: { opacity: 1, rotation: 0, color: new THREE.Color(1, 1, 1) }, far: 0, pool: P, at: P.list.length }; P.list.push(s); return s;
  }
  // done with it
  function gone(s) { const L = s?.pool?.list; if (!L || L[s.at] !== s) return; const e = L.pop(); if (e !== s) { L[s.at] = e; e.at = s.at; } s.at = -1; }
  // once a frame, with the camera where it's going to be. Smoke goes from the back to the front; flames don't care
  function draw() {
    const e = camera.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10];
    for (const P of pools) {
      const L = P.see; L.length = 0; for (const s of P.list) if (s.visible && s.material.opacity > .003) L.push(s);
      if (!L.length) { if (P.mesh.visible) { P.mesh.visible = false; P.g.instanceCount = 0; } continue; }
      if (!P.add || L.length > P.max) { for (const s of L) s.far = (s.position.x - e[12]) * fx + (s.position.y - e[13]) * fy + (s.position.z - e[14]) * fz; L.sort((a, b) => b.far - a.far); }
      const n = Math.min(L.length, P.max), k0 = L.length - n, A = P.A.array, Z = P.Z.array, C = P.C.array;      // (too many? it's the furthest ones nobody'll miss)
      for (let i = 0; i < n; i++) { const s = L[k0 + i], m = s.material, a = i * 4, z = i * 2; A[a] = s.position.x; A[a + 1] = s.position.y; A[a + 2] = s.position.z; A[a + 3] = m.rotation; Z[z] = s.scale.x; Z[z + 1] = s.scale.y; C[a] = m.color.r; C[a + 1] = m.color.g; C[a + 2] = m.color.b; C[a + 3] = m.opacity; }
      for (const [t, k] of [[P.A, 4], [P.Z, 2], [P.C, 4]]) { t.clearUpdateRanges(); t.addUpdateRange(0, n * k); t.needsUpdate = true; }
      P.g.instanceCount = n; P.mesh.visible = true;
    }
  }

  /* ---------- the bits that come off ---------- */
  const CN = low ? 40 : 96, chunkGeo = (() => { const g = new THREE.BoxGeometry(1, 1, 1, 2, 1, 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const h = Math.sin(Math.round(a.getX(i) * 4) * 12.9 + Math.round(a.getY(i) * 4) * 78.2 + Math.round(a.getZ(i) * 4) * 37.7) * 43758.5, f = h - Math.floor(h); a.setXYZ(i, a.getX(i) * (.7 + f * .5), a.getY(i) * (.6 + f * .8), a.getZ(i) * (.75 + (1 - f) * .45)); } g.computeVertexNormals(); return g; })();
  let chunkMesh = null; const chunks = Array.from({ length: CN }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: new THREE.Vector3(), rest: false, hot: 0, tr: 0 })); let nextChunk = 0;
  function chunkBuild() { if (chunkMesh) return; chunkMesh = new THREE.InstancedMesh(chunkGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), CN); chunkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); chunkMesh.setColorAt(0, c1.set(0xffffff)); chunkMesh.frustumCulled = false; chunkMesh.visible = false; scene.add(chunkMesh); }
  /* n bits flying out of there. k: how hard (1: a good bang). paint: the colours they could be. size: how big. out: which way most of them go, if it's not every way */
  function throwChunks(at, n, { k = 1, paint = [0x2a2623], size = 1, out = null } = {}) {
    chunkBuild(); for (let i = 0; i < n; i++) {
      const c = chunks[nextChunk], a = Math.random() * Math.PI * 2, h = (3 + Math.random() * 7) * k; const id = nextChunk; nextChunk = (nextChunk + 1) % CN;
      c.life = 6 + Math.random() * 3; c.rest = false; c.hot = i < 4 ? 1.1 + Math.random() * .7 : 0; c.tr = 0; c.p.copy(at).add(v1.set((Math.random() - .5) * 1.4, Math.random() * .8, (Math.random() - .5) * 1.4)); c.v.set(Math.cos(a) * h, (5 + Math.random() * 9) * k, Math.sin(a) * h); if (out) c.v.addScaledVector(out, 4 * k);
      c.w.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(26); c.q.random(); const l = size * (.16 + Math.random() * .42); c.s.set(l * (.6 + Math.random() * .8), l * (.08 + Math.random() * .3), l * (.6 + Math.random() * .8)); chunkMesh.setColorAt(id, c1.set(paint[i % paint.length]).multiplyScalar(.7 + Math.random() * .45)); chunkMesh.instanceColor.needsUpdate = true;
    }
  }
  function chunkStep(dt) {
    if (!chunkMesh) return; let any = false; chunks.forEach((c, i) => {
      if (c.life <= 0) { if (c.s.x) { c.s.set(0, 0, 0); chunkMesh.setMatrixAt(i, m1.makeScale(0, 0, 0)); any = true; } return; } any = true; c.life -= dt;
      if (!c.rest) {
        c.v.y -= 9.8 * dt; c.v.multiplyScalar(Math.exp(-.12 * dt)); c.p.addScaledVector(c.v, dt); const w = c.w.length(); if (w > .01) c.q.premultiply(q1.setFromAxisAngle(ax.copy(c.w).divideScalar(w), w * dt)); if (c.hot > 0) { c.hot -= dt; if ((c.tr -= dt) <= 0) { c.tr = .045; trail?.(c.p.x, c.p.y, c.p.z); } }
        if (c.v.y < 0) { const g = floor(c.p.x, c.p.z, c.p.y); if (c.p.y < g + c.s.y * .5) { c.p.y = g + c.s.y * .5; c.v.y *= -.34; c.v.x *= .5; c.v.z *= .5; c.w.multiplyScalar(.45); if (c.v.lengthSq() < 1.4) { c.rest = true; q1.setFromUnitVectors(ax.set(0, 1, 0).applyQuaternion(c.q), ax.y < 0 ? v1.set(0, -1, 0) : up); c.q.premultiply(q1); c.p.y = g + c.s.y * .4; } } }
      }
      const k = Math.min(1, Math.max(0, c.life) / .8); chunkMesh.setMatrixAt(i, m1.compose(c.p, c.q, one.copy(c.s).multiplyScalar(k)));
    });
    chunkMesh.visible = any; if (any) chunkMesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------- the ring along the ground ---------- */
  const RN = 6; let ringMesh = null; const rings = Array.from({ length: RN }, () => ({ t: 9, life: 1, R: 1, k: 1, p: new THREE.Vector3() })); let nextRing = 0;
  function ring(at, R, k = 1) {
    if (!ringMesh) { const g = new THREE.RingGeometry(.8, 1, 48, 2).rotateX(-Math.PI / 2), a = g.attributes.position, c = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { const r = Math.hypot(a.getX(i), a.getZ(i)), f = 1 - Math.abs(r - .9) / .1; c.fill(Math.max(0, f), i * 3, i * 3 + 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); ringMesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xffe9c4, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), RN); ringMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < RN; i++) { ringMesh.setMatrixAt(i, m1.makeScale(0, 0, 0)); ringMesh.setColorAt(i, c1.set(0)); } ringMesh.frustumCulled = false; ringMesh.renderOrder = 14; scene.add(ringMesh); }
    const r = rings[nextRing]; nextRing = (nextRing + 1) % RN; r.t = 0; r.life = .3 + R * .022; r.R = R; r.k = k; r.p.copy(at);
  }
  function ringStep(dt) {
    if (!ringMesh) return; let any = false; rings.forEach((r, i) => { if (r.t > r.life + 1) return; any = true; r.t += dt; const u = Math.min(1, r.t / r.life), s = r.R * (.12 + 1.15 * (1 - (1 - u) ** 2)), k = r.k * (1 - u) ** 1.4; ringMesh.setMatrixAt(i, m1.compose(r.p, q1.identity(), one.set(s, 1, s))); ringMesh.setColorAt(i, c1.setScalar(k * .85)); });
    ringMesh.visible = any; if (any) { ringMesh.instanceMatrix.needsUpdate = true; ringMesh.instanceColor.needsUpdate = true; }
  }

  /* ---------- cotton: straight up, and then down on everybody like it's snowing ---------- */
  let tuft = null; const fluffs = [];
  function fluff(at, n = low ? 90 : 170, R = 9) {
    if (!tuft) { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); for (const [a, b, r] of [[16, 16, 10], [11, 13, 7], [21, 13, 7], [12, 20, 7], [21, 20, 6]]) { const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, '#fff'); g.addColorStop(.6, '#fffd'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; tuft = pool(t, { order: 13, max: low ? 110 : 220 }); }
    for (let i = 0; i < n; i++) { const s = puff(tuft), a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()), z = .16 + Math.random() * .3; s.position.copy(at).add(v1.set((Math.random() - .5) * 2, Math.random() * 2, (Math.random() - .5) * 2)); s.scale.set(z, z * (.7 + Math.random() * .3), 1); s.material.color.setScalar(.88 + Math.random() * .12); s.material.rotation = Math.random() * 6; fluffs.push({ s, v: new THREE.Vector3(Math.cos(a) * r * R * 1.15, 7 + Math.random() * 10, Math.sin(a) * r * R * 1.15), ph: Math.random() * 9, life: 9 + Math.random() * 5, g: null }); }
  }
  function fluffStep(dt) {
    for (let i = fluffs.length - 1; i >= 0; i--) {
      const f = fluffs[i], p = f.s.position; f.life -= dt; if (f.life <= 0) { gone(f.s); fluffs[i] = fluffs.at(-1); fluffs.pop(); continue; }
      if (f.g === null) { f.ph += dt * 1.6; f.v.multiplyScalar(Math.exp(-1.5 * dt)); f.v.y -= 2.1 * dt; p.addScaledVector(f.v, dt); p.x += Math.sin(f.ph) * .35 * dt; p.z += Math.cos(f.ph * .8) * .35 * dt; f.s.material.rotation += dt * .8 * Math.sin(f.ph); if (f.v.y < 0) { const g = floor(p.x, p.z, p.y); if (p.y < g + .07) { p.y = g + .07; f.g = g; } } }
      f.s.material.opacity = Math.min(1, f.life / 1.2);
    }
  }

  function step(dt) { chunkStep(dt); ringStep(dt); fluffStep(dt); }
  function clear() { for (const c of chunks) c.life = 0; chunkStep(0); for (const r of rings) r.t = 99; if (ringMesh) ringMesh.visible = false; for (const f of fluffs) gone(f.s); fluffs.length = 0; }
  return { pool, puff, gone, draw, step, clear, chunks: throwChunks, ring, fluff, get count() { return pools.reduce((n, P) => n + P.g.instanceCount, 0); } };
}
