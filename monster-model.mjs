import * as THREE from 'three';
import { GEO } from './monster.mjs';

// The monster truck you see: vinish.dev's "Monster Pickup" (CC BY 4.0), rebuilt by tools/monster/build.mjs. Origin on the ground
// under the rear axle, +z forward, +x left. The chassis, axles, links and shocks are one skinned mesh whose bones are worked out
// here from where the four hubs are; the tyres flatten where they stand and grow a little when they're spun up.
const SINK = GEO.R - GEO.hub;         // the model stands on round tyres; the real thing squats on them
const glsl = {
  pars: `attribute vec4 _col; attribute vec4 _pbr; varying vec4 vCol; varying vec3 vPbr; varying vec3 vObj;`,
  vert: `vCol = vec4(_col.rgb * _col.rgb, _col.a); vPbr = _pbr.xyz / 255.0; vObj = position;`,
  frag: `varying vec4 vCol; varying vec3 vPbr; varying vec3 vObj; uniform float uDirt, uWheel; uniform vec3 uGlow, uTint;
    uniform sampler2D uNoise;
    float mkT(vec2 p) { return texture2D(uNoise, p).r * 0.62 + texture2D(uNoise, p * 3.7 + 0.31).r * 0.38; }`,
};
function shade(mat, U) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + glsl.pars + (U.uG ? 'uniform vec4 uG; uniform float uGrow;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + glsl.vert + (U.uG ? `
        { float r = length(position.yz), tread = smoothstep(0.42, 0.72, r);                     // (only the rubber gives, not the rim)
          transformed.yz *= 1.0 + 0.05 * uGrow * tread; transformed.x *= 1.0 - 0.09 * uGrow * tread;
          float d = dot(transformed, uG.xyz), over = d - (${GEO.R.toFixed(4)} - uG.w);
          if (over > 0.0) transformed -= uG.xyz * over * tread;
          transformed.x *= 1.0 + tread * uG.w * 0.62 * smoothstep(0.25, 0.8, d) * (1.0 - 0.4 * smoothstep(0.7, 0.84, r)); }` : ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + glsl.frag)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= vCol.rgb * mix(vec3(1.0), uTint, step(0.35, vCol.r) * step(vCol.b, 0.05));
        // mud: thrown on in blotches, thickest low down and all over the tyres
        vec2 mkUv = uWheel > 0.5 ? vec2(atan(vObj.y, vObj.z) * 0.4774648, (vObj.x + length(vObj.yz)) * 0.62) : vec2(vObj.z * 0.42 + vObj.x * 0.23, vObj.y * 0.55 + vObj.x * 0.31);
        float mkN = mkT(mkUv), mkH = uWheel > 0.5 ? 0.85 : 1.0 - smoothstep(0.7, 2.5, vObj.y), mkW = clamp(uDirt * (0.35 + 1.1 * mkH), 0.0, 1.0), mkD = clamp(smoothstep(0.78 - 0.62 * mkW, 1.12 - 0.62 * mkW, mkN) * min(1.0, mkW * 2.2), 0.0, 0.9);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.125, 0.07) * (0.62 + 0.76 * mkT(mkUv.yx * 2.3)), mkD);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vPbr.x, 0.96, mkD);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y * (1.0 - mkD);')
      .replace('#include <emissivemap_fragment>', `float mkC = floor(vPbr.z * 4.25 + 0.5); if (mkC > 0.5) totalEmissiveRadiance += (mkC < 1.5 ? vec3(1.0, 0.95, 0.85) * uGlow.x : mkC < 2.5 ? vec3(1.0, 0.03, 0.01) * uGlow.y : vec3(1.0, 0.35, 0.02) * uGlow.z) * (1.0 - 0.6 * mkD);`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= vCol.a; reflectedLight.indirectSpecular *= vCol.a * vCol.a; reflectedLight.directDiffuse *= mix(0.45, 1.0, vCol.a); reflectedLight.directSpecular *= vCol.a;`);
  };
  mat.customProgramCacheKey = () => 'monster' + (U.uG ? 'W' : 'B'); return mat;
}

// a little square of soft noise that tiles, for the mud
let noiseTex = null;
function noise() {
  if (noiseTex) return noiseTex; const N = 128, d = new Uint8Array(N * N * 4), v = new Float32Array(N * N); let s = 91; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (const [n, a] of [[8, 0.5], [16, 0.27], [32, 0.15], [64, 0.08]]) { const g = Float32Array.from({ length: n * n }, rnd), k = N / n; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / k, w = y / k, i = u | 0, j = w | 0, f = u - i, h = w - j, sf = f * f * (3 - 2 * f), sh = h * h * (3 - 2 * h), G = (p, q) => g[(q % n) * n + p % n]; v[y * N + x] += a * ((G(i, j) * (1 - sf) + G(i + 1, j) * sf) * (1 - sh) + (G(i, j + 1) * (1 - sf) + G(i + 1, j + 1) * sf) * sh); } }
  let lo = 9, hi = -9; for (const q of v) { lo = Math.min(lo, q); hi = Math.max(hi, q); } for (let i = 0; i < N * N; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = (v[i] - lo) / (hi - lo) * 255; d[i * 4 + 3] = 255; }
  noiseTex = new THREE.DataTexture(d, N, N); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = noiseTex.minFilter = THREE.LinearFilter; noiseTex.needsUpdate = true; return noiseTex;
}

// packed int16 positions out to floats, so dents, picking and bounds all work on ordinary geometry
function unpack(mesh) {
  const g = mesh.geometry, p = g.attributes.position, m = mesh.matrix.compose(mesh.position, mesh.quaternion, mesh.scale), a = new Float32Array(p.count * 3), v = new THREE.Vector3(), out = new THREE.BufferGeometry();
  for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(a, i * 3);
  out.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const own = (k, T, n, norm) => { const s = g.attributes[k], b = new T(s.count * n), get = ['getX', 'getY', 'getZ', 'getW']; for (let i = 0; i < s.count; i++) for (let j = 0; j < n; j++) { const x = s[get[j]](i); b[i * n + j] = T === Float32Array ? x : norm ? Math.round(x * 255) : x; } out.setAttribute(k, new THREE.BufferAttribute(b, n, norm)); };
  own('normal', Float32Array, 3, false);
  if (g.attributes._col) { own('_col', Uint8Array, 4, true); own('_pbr', Uint8Array, 4, false); }
  if (g.attributes.uv) own('uv', Float32Array, 2, false);
  out.setIndex(new THREE.BufferAttribute(g.index.array.slice(), 1)); out.computeBoundingSphere(); out.computeBoundingBox(); return out;
}

// the black box on the cabin floor was right where the passenger's leg goes: half as wide
function legroom(g) {
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (x > .17 && x < .63 && y > 1.72 && y < 1.99 && z > 1.99 && z < 2.4) p.setX(i, .178 + (x - .178) * .5); } return g;
}

// ---------- the livery ----------
function sideArt(flip) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d'), W = 2048, H = 512;
  const px = z => (flip ? (z + 1.2) : (5 - z)) / 6.2 * W, py = y => H - (y - 1.35) / 1.55 * H, dir = flip ? 1 : -1;       // (metres along the truck and up it)
  // torn black flash running back along the sills and up over the bed
  x.fillStyle = '#0d0e10'; x.beginPath(); x.moveTo(px(4.6), py(1.2)); x.lineTo(px(4.3), py(1.86));
  let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; const top = z => z > 2.6 ? 1.84 + (3.9 - z) * 0.02 : 1.9 + (2.6 - z) * 0.045;
  for (let z = 4.2; z > -1.3; z -= 0.17) { x.lineTo(px(z), py(top(z) + (r() - 0.35) * 0.05)); x.lineTo(px(z - 0.11), py(top(z) + 0.09 + r() * 0.11)); } x.lineTo(px(-1.4), py(1.2)); x.fill();
  // a thin cream pinstripe above the tear
  x.strokeStyle = '#f4ead2'; x.lineWidth = 7; x.lineJoin = 'round'; x.beginPath(); for (let z = 4.2, i = 0; z > -1.3; z -= 0.1, i++) { const y = top(z) + 0.27; i ? x.lineTo(px(z), py(y)) : x.moveTo(px(z), py(y)); }
  // the name, stacked on the door between the two arches
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  for (const [t, z, y, size, wide] of [['COTTON', 1.86, 2.2, 112, 470], ['CRUSHER', 1.76, 1.885, 126, 590]]) {
    x.save(); x.translate(px(z), py(y)); x.transform(1, -0.035 * dir * -1, -0.2, 1, 0, 0); x.font = `900 ${size}px "Arial Black", Impact, system-ui, sans-serif`; x.scale(wide / x.measureText(t).width, 1);
    x.lineWidth = 30; x.strokeStyle = '#0d0e10'; x.strokeText(t, 0, 0); x.lineWidth = 11; x.strokeStyle = '#f26a12'; x.strokeText(t, 0, 0); x.fillStyle = '#efe6d3'; x.fillText(t, 0, 0); x.restore(); }
  return c;
}
function hoodArt() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  // two tapering black stripes and an open cotton boll between them
  x.fillStyle = '#0d0e10'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(256 + s * 60, 0); x.lineTo(256 + s * 150, 0); x.lineTo(256 + s * 126, 512); x.lineTo(256 + s * 78, 512); x.fill(); }
  x.translate(256, 262); x.fillStyle = '#5a3a1c'; for (let i = 0; i < 5; i++) { x.save(); x.rotate(i / 5 * 6.283 + 0.6); x.beginPath(); x.moveTo(-16, 10); x.quadraticCurveTo(-22, 66, 0, 84); x.quadraticCurveTo(22, 66, 16, 10); x.fill(); x.restore(); }
  for (const [a, b, r] of [[-24, -20, 32], [24, -20, 32], [-24, 22, 32], [24, 22, 32], [0, 0, 28]]) { const g = x.createRadialGradient(a - 7, b - 9, 4, a, b, r); g.addColorStop(0, '#efece4'); g.addColorStop(1, '#c9c1ae'); x.fillStyle = g; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
  return c;
}
const artTex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _s = new THREE.Matrix4(), _z = new THREE.Vector3(0, 0, 1);

export function buildMonsterTruck({ load, env, high }) {
  const root = new THREE.Group(), body = new THREE.Group(), frame = new THREE.Group(); root.add(body); body.add(frame); frame.position.y = -SINK;
  { const eye = new THREE.Object3D(); eye.name = 'indoorCamera'; eye.position.set(0, 2.6, 2.18); body.add(eye); }                          // the cab view: just behind the front hoop of the cage
  const glow = { value: new THREE.Vector3(0.12, 0.25, 0.05) }, dirt = { value: 0.12 }, tint = { value: new THREE.Color(1, 1, 1) };
  const M = { root, body, frame, wheels: [], pivots: [], steerPivots: [], halo: null, dome: null, exhaustTip: null, ready: false, glow, dirt, tint, livery: [], stand: null, bones: [],
    pose: { s: [0, 0, 0, 0], steer: [0, 0], spin: [0, 0, 0, 0], squash: [SINK, SINK, SINK, SINK], grow: 0 }, tips: [[0.69, 2.66 - SINK, -0.3], [-0.69, 2.66 - SINK, -0.3]] };
  // rear left, rear right, front left, front right: a pivot that rides the axle and steers, and inside it the wheel that turns
  for (let i = 0; i < 4; i++) {
    const left = i % 2 === 0, front = i > 1, piv = new THREE.Group(), spin = new THREE.Group(); piv.rotation.order = 'ZYX'; piv.position.set(left ? GEO.track : -GEO.track, GEO.hub, front ? GEO.wb : 0); piv.add(spin); root.add(piv);
    M.pivots.push(piv); M.wheels.push({ spin, r: GEO.R, rear: !front, uG: { value: new THREE.Vector4(0, -1, 0, SINK) }, uGrow: { value: 0 }, flip: !left });
  }
  // until the model's in: plain blocks the right size, so the truck is never just a gap in the yard
  const stand = M.stand = new THREE.Group(), sm = new THREE.MeshLambertMaterial({ color: 0xb8541a }), rm = new THREE.MeshLambertMaterial({ color: 0x1b1b1c }); body.add(stand);
  for (const [w, h, d, y, z] of [[1.8, 0.6, 5.1, 1.95, 1.3], [1.5, 0.65, 1.5, 2.6, 1.8]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), sm); b.position.set(0, y, z); b.userData.nodent = true; stand.add(b); }
  for (const w of M.wheels) { const t = new THREE.Mesh(new THREE.CylinderGeometry(GEO.R, GEO.R, 1.05, 20), rm); t.rotation.z = Math.PI / 2; w.spin.add(t); w.stand = t; }

  M.parse = g => {
    const N = {}; g.scene.traverse(o => { if (o.isMesh) N[o.name] = o; }); const meta = g.scene.userData, uni = () => ({ uNoise: { value: noise() }, uDirt: dirt, uGlow: glow, uTint: tint });
    const std = (o = {}) => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, envMap: env(), envMapIntensity: high ? 0.85 : 0.7, ...o }); m.userData.wet = 1; return m; };
    const bm = shade(std(), { ...uni(), uWheel: { value: 0 } });
    const put = (geo, mat, name, parent = frame) => { const m = new THREE.Mesh(geo, mat); m.name = name; parent.add(m); return m; };
    // running gear
    const rg = unpack(N.rig), n = rg.attributes.position.count, si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), pb = rg.attributes._pbr; for (let i = 0; i < n; i++) { si[i * 4] = pb.getW(i); sw[i * 4] = 1; }
    rg.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); rg.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    const rig = new THREE.SkinnedMesh(rg, bm), bones = Array.from({ length: 27 }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; rig.add(b); return b; });
    rig.name = 'monster running gear'; rig.userData.nodent = true; rig.frustumCulled = false; rig.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4()); frame.add(rig); M.bones = bones; M.rig = rig;
    const V = a => new THREE.Vector3(...a);
    M.links = meta.links.map(l => ({ axle: l.axle, a: V(l.a), c: V(l.c) })); M.shocks = meta.shocks.map(k => ({ axle: k.axle, lo: V(k.lo), top: V(k.top), rod: V(k.rod), up: V(k.up) }));
    // the shell, its glass and livery
    M.shell = put(legroom(unpack(N.body)), bm, 'monster body'); M.paint = bm;
    const glass = put(unpack(N.glass), new THREE.MeshStandardMaterial({ name: 'glass', color: 0x0a0f12, transparent: true, opacity: 0.5, depthWrite: false, roughness: 0.04, metalness: 0, envMap: env(), envMapIntensity: 1.5 }), 'monster glass'); glass.renderOrder = 2;
    for (const [k, art] of [['sideL', () => sideArt(false)], ['sideR', () => sideArt(true)], ['hood', hoodArt]]) { const m = std({ map: artTex(art()), transparent: true, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); m.map.flipY = true; m.alphaTest = 0.04; const l = put(unpack(N[k]), m, 'monster livery ' + k); l.userData.dent = true; M.livery.push(l); }
    const swg = new THREE.Group(); swg.position.fromArray(meta.wheel.p); swg.quaternion.fromArray(meta.wheel.q); frame.add(swg);
    // (it was down in the driver's lap: up and back to where hands go, on a bit more column)
    { const from = swg.position.clone(), d = new THREE.Vector3(0, .141, -.103); swg.position.add(d); const c = new THREE.Mesh(new THREE.CylinderGeometry(.022, .026, d.length() + .05, 10), new THREE.MeshLambertMaterial({ color: 0x17181a }));
      c.position.copy(from).addScaledVector(d, .5).add(new THREE.Vector3(0, -.012, .024)); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); c.userData.nodent = true; frame.add(c); } M.wheelTurn = put(unpack(N.steering), bm, 'monster steering wheel', swg); M.wheelTurn.userData.nodent = true;
    const wg = unpack(N.wheel); wg.boundingSphere.radius = 1.15;
    for (const w of M.wheels) { w.spin.remove(w.stand); const m = new THREE.Mesh(wg, shade(std(), { ...uni(), uWheel: { value: 1 }, uG: w.uG, uGrow: w.uGrow })); m.name = 'monster wheel'; if (w.flip) m.rotation.y = Math.PI; w.spin.add(m); w.mesh = m; }
    body.remove(stand); M.ready = true; root.userData.ready = true; M.apply(); if (M.onReady) M.onReady();
  };
  load().then(M.parse).catch(e => console.warn('monster truck model', e));

  // put every moving part where the hubs say. P: s (hub travel, rear left, rear right, front left, front right), steer [front, rear], spin, squash, grow 0..1
  const ax = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
  const aim = (out, a0, b0, a1, b1, stretch) => {           // carry the rest segment a0-b0 onto a1-b1
    _c.copy(b0).sub(a0); const l0 = _c.length(); _c.divideScalar(l0); _d.copy(b1).sub(a1); const l1 = _d.length(); _d.divideScalar(l1);
    _q.setFromUnitVectors(_c, _d); out.makeRotationFromQuaternion(_q).setPosition(a1);
    if (stretch) { const k = stretch - 1, { x, y, z } = _c; _s.set(1 + k * x * x, k * x * y, k * x * z, 0, k * x * y, 1 + k * y * y, k * y * z, 0, k * x * z, k * y * z, 1 + k * z * z, 0, 0, 0, 0, 1); out.multiply(_s); }
    return out.multiply(_n.makeTranslation(-a0.x, -a0.y, -a0.z));
  };
  M.apply = () => {
    const P = M.pose;
    for (let a = 0; a < 2; a++) {                             // 0 rear axle, 1 front
      const L = P.s[a * 2], R = P.s[a * 2 + 1], z = a * GEO.wb, lean = Math.atan2(L - R, 2 * GEO.track), mid = (L + R) / 2, y0 = GEO.R;
      ax[a + 1].makeRotationZ(lean).setPosition(0, y0 + mid, z).multiply(_m.makeTranslation(0, -y0, -z));
      for (let k = 0; k < 2; k++) {
        const i = a * 2 + k, piv = M.pivots[i], w = M.wheels[i], st = P.steer[a ? 0 : 1];
        piv.position.set((k ? -1 : 1) * GEO.track * Math.cos(lean), GEO.hub + (k ? R : L), z); piv.rotation.set(0, st, lean); w.spin.rotation.x = P.spin[i] % 6.2831853;
      }
    }
    M.flatten();
    if (!M.ready) return;
    { const ok = M.shell.material === M.paint; if (M.livery[0].visible !== ok) for (const l of M.livery) l.visible = ok; }      // (burnt out: the signwriting's gone too)
    const B = M.bones; B[0].matrix.identity(); B[1].matrix.copy(ax[1]); B[2].matrix.copy(ax[2]);
    M.links.forEach((l, i) => { _a.copy(l.a).applyMatrix4(ax[l.axle]); aim(B[3 + i].matrix, l.a, l.c, _a, l.c, _a.distanceTo(l.c) / l.a.distanceTo(l.c)); });
    M.shocks.forEach((k, i) => { const lo = _a.copy(k.lo).applyMatrix4(ax[k.axle]), len = lo.distanceTo(k.up), tube = k.lo.distanceTo(k.top);
      aim(B[11 + i].matrix, k.lo, k.top, lo, k.up); _b.copy(lo); aim(B[19 + i].matrix, k.up, k.rod, k.up, _b, Math.max(0.12, (len - tube + 0.06) / k.up.distanceTo(k.rod))); });
    for (const b of B) b.matrixWorldNeedsUpdate = true;
    if (M.wheelTurn) M.wheelTurn.rotation.z = -P.steer[0] * 5.5;
  };
  // where "down" is for each tyre, in the wheel's own turning frame, and how far it's pressed in
  M.flatten = () => {
    root.updateWorldMatrix(true, false);
    for (let i = 0; i < 4; i++) { const w = M.wheels[i], piv = M.pivots[i]; piv.updateMatrix(); w.spin.updateMatrix();
      _m.multiplyMatrices(root.matrixWorld, piv.matrix).multiply(w.spin.matrix); _a.set(0, -1, 0).transformDirection(_n.copy(_m).invert()); if (w.flip) { _a.x = -_a.x; _a.z = -_a.z; }
      _a.x *= 0.2; _a.normalize(); w.uG.value.set(_a.x, _a.y, _a.z, Math.max(0, Math.min(0.42, M.pose.squash[i]))); w.uGrow.value = M.pose.grow; }
  };
  return M;
}
