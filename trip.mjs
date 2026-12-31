// What three bowls of Dima's mushroom soup do to the place: a sky that isn't there, a moon that looks at you, a picture that won't
// keep still, a road that rolls like the sea, and what's on it. Only fetched along with the story. None of it touches the game's own
// materials or its lights: the sky goes over the top of the real one, and the wobble's done to the picture once it's been drawn.
import * as THREE from 'three';
import { Kit } from './fun-props.mjs?v=5';

const CALM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion:reduce)').matches, PI = Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

/* ---------- the sky, and the moon ---------- */
const DOME_VS = 'varying vec3 dir; void main() { dir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = vec4(p.xy, p.w * .999999, p.w); }';
const DOME_FS = `varying vec3 dir; uniform float t, k, say, cross_; uniform vec3 moon;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float blob(vec2 p, vec2 at, vec2 r) { return 1. - smoothstep(.86, 1., length((p - at) / r)); }
void main() {
  vec3 d = normalize(dir); float a = atan(d.x, d.z), w = d.y * 3.1 + .3 * sin(a * 3. + t * .22) + .2 * sin(a * 5. - t * .31 + d.y * 6.);
  vec3 c = mix(vec3(1., .55, .34), vec3(.96, .29, .58), smoothstep(-.15, .32, w)); c = mix(c, vec3(.50, .19, .80), smoothstep(.22, 1.05, w)); c = mix(c, vec3(.13, .06, .40), smoothstep(.95, 2.7, w));
  float m = acos(clamp(dot(d, moon), -1., 1.)); c += vec3(.17, .09, .21) * (.5 + .5 * sin(m * 40. - t * 1.7)) * exp(-m * 2.3);
  vec2 g = vec2(a * 20., d.y * 26.), id = floor(g), f = fract(g) - .5; float h = hash(id); c += step(.84, h) * smoothstep(.13, 0., length(f - (vec2(hash(id + 3.), hash(id + 7.)) - .5) * .6)) * (.55 + .45 * sin(t * 3. + h * 90.)) * smoothstep(.12, .4, d.y);
  // the moon. He's got a hat on
  vec3 r = normalize(cross(vec3(0., 1., 0.), moon)), u = cross(moon, r); vec2 p = -vec2(dot(d, r), -dot(d, u)) / .19; p.y += .05 * sin(t * .8);
  if (dot(d, moon) > 0. && length(p) < 2.2) {
    float disc = blob(p, vec2(0.), vec2(1.)); vec3 q = mix(vec3(1., .95, .80), vec3(.93, .80, .66), smoothstep(-.2, 1.1, length(p - vec2(-.35, .3)))); q -= .07 * (blob(p, vec2(.5, -.45), vec2(.17)) + blob(p, vec2(-.62, -.1), vec2(.12)) + blob(p, vec2(.1, -.82), vec2(.13)));
    for (float s = -1.; s < 2.; s += 2.) { vec2 e = vec2(.32 * s, .12); float lid = .24 * (1. - .75 * cross_) * (1. - .94 * step(.965, sin(t * 1.3 + 1.))); q = mix(q, vec3(1.), blob(p, e, vec2(.17, lid))); q = mix(q, vec3(.12, .07, .2), blob(p, e + vec2(.045 * sin(t * .5), -.05), vec2(.078, min(lid, .1)))); q = mix(q, vec3(.42, .26, .2), blob(p, e + vec2(0., .3 - .06 * cross_ + s * (p.x - e.x) * cross_ * .5), vec2(.2, .04))); }
    q = mix(q, vec3(.38, .23, .18), max(blob(p, vec2(-.13, -.27), vec2(.2, .075)), blob(p, vec2(.13, -.27), vec2(.2, .075))));      // (and a moustache)
    q = mix(q, vec3(.35, .06, .12), blob(p, vec2(0., -.5), vec2(.2 + .05 * say, .025 + .15 * say))); c = mix(c, q, disc);
    float brim = blob(p, vec2(0., .72), vec2(1.28, .15)), crown = step(.72, p.y) * step(p.y, 1.42) * step(abs(p.x), .72 - .12 * (p.y - .72)); c = mix(c, vec3(.96, .92, .80), max(brim, crown)); c = mix(c, vec3(.16, .15, .2), crown * step(p.y, .92) * step(.78, p.y));
  }
  gl_FragColor = vec4(pow(max(c, 0.), vec3(2.2)), k);
  #include <colorspace_fragment>
}`;

/* ---------- the picture: colours that wander, edges that ripple, and a bit of the last one left behind ---------- */
const FULL_VS = 'varying vec2 at; void main() { at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const FULL_FS = `varying vec2 at; uniform sampler2D now, was; uniform float t, k, wet, shape, move;
vec3 turn(vec3 c, float a) { float s = sin(a), o = cos(a); return c * o + cross(vec3(.57735), c) * s + .3333 * (c.r + c.g + c.b) * (1. - o); }
void main() {
  // (hardly any of it in the middle, so what's in the crosshair is where it looks to be)
  vec2 p = at - .5, w = vec2(p.x * shape, p.y); float r = length(w), edge = smoothstep(.05, .6, r) * k * move; vec2 q = p * (1. - edge * .035 * (1. + sin(t * 1.1)));
  q += edge * vec2(sin(p.y * 15. + t * 1.9), cos(p.x * 12. + t * 1.5)) * .012 + edge * normalize(w + 1e-5) * sin(r * 22. - t * 2.6) * .008; q += .5; vec2 s = p * edge * .012;
  vec3 c = vec3(texture2D(now, q + s).r, texture2D(now, q).g, texture2D(now, q - s).b); float l = dot(c, vec3(.3, .59, .11));
  c = turn(c, k * (.55 * sin(t * .21 + p.x * 2.6) + .5 * sin(t * .34 - p.y * 3.4 + r * 3.))); c = mix(vec3(l), c, 1. + k * .5);
  if (wet > 0.) c = mix(c, texture2D(was, (at - .5) * (1. - k * move * .008) + .5).rgb, wet);
  c *= mix(vec3(1.), vec3(1.12, .76, 1.24), k * .8 * smoothstep(.35, .95, r)); gl_FragColor = vec4(c, 1.);
}`;

// k: how far gone you are. Nothing's 0, and 1's as far as it goes. want: where that's heading, and rate: how fast
export class Trip {
  constructor({ lite = false } = {}) {
    this.k = this.want = 0; this.rate = .5; this.t = Math.random() * 20; this.lite = lite; this.fog = new THREE.Color(0xb04a9c); this.on = true; this.eye = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.way = new THREE.Vector3(); this.look = null;      // (look: something that has to know where the camera's ended up)
    const D = this.d = { t: { value: 0 }, k: { value: 0 }, say: { value: 0 }, cross_: { value: 0 }, moon: { value: new THREE.Vector3(0, .35, 1).normalize() } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20), new THREE.ShaderMaterial({ uniforms: D, vertexShader: DOME_VS, fragmentShader: DOME_FS, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -100; this.dome.userData.keep = true;
    this.u = { now: { value: null }, was: { value: null }, t: { value: 0 }, k: { value: 0 }, wet: { value: 0 }, shape: { value: 1 }, move: { value: CALM ? .25 : 1 } };
    this.cam = new THREE.Camera(); this.scene = new THREE.Scene(); const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: FULL_VS, fragmentShader: FULL_FS, depthTest: false, depthWrite: false })); m.frustumCulled = false; this.scene.add(m); this.size = new THREE.Vector2(); this.full = m;
  }
  // where the moon is, seen from anywhere
  moon(x, y, z) { this.d.moon.value.set(x, y, z).normalize(); }
  step(dt) { this.t += dt; const d = this.want - this.k; this.k += Math.sign(d) * Math.min(Math.abs(d), dt * this.rate); }
  pre(R, raw, scene, camera) { this.look?.(raw, camera); const k = this.k, p = camera.position, d = camera.getWorldDirection(this.way); if (p.distanceToSquared(this.eye) > 16 || d.dot(this.dir) < .93) this.fresh = false; this.eye.copy(p); this.dir.copy(d);      // (a cut to somewhere else: nothing trails across it)
    if (this.dome.parent !== scene) scene.add(this.dome); this.dome.visible = k > .01; if (k < .01) return; this.d.t.value = this.u.t.value = this.t; this.d.k.value = smooth(.1, .8, k); scene.fog?.color.lerp(this.fog, this.d.k.value * .8); }
  draw(R, raw) {
    const k = this.k; if (k < .01 || R.getRenderTarget()) return; const s = R.getDrawingBufferSize(this.size), w = s.x, h = s.y;
    if (!this.a || this.a.image.width !== w || this.a.image.height !== h) { this.a?.dispose(); this.b?.dispose(); const mk = () => { const x = new THREE.FramebufferTexture(w, h); x.minFilter = x.magFilter = THREE.LinearFilter; return x; }; this.a = mk(); this.b = this.lite ? null : mk(); this.fresh = false; }
    R.copyFramebufferToTexture(this.a); const U = this.u; U.now.value = this.a; U.was.value = this.b; U.k.value = k; U.shape.value = w / h; U.wet.value = this.b && this.fresh ? Math.min(.72, .02 ** (raw / .22)) * k : 0;
    const auto = R.autoClear; R.autoClear = false; R.render(this.scene, this.cam); R.autoClear = auto; if (this.b) { R.copyFramebufferToTexture(this.b); this.fresh = true; }
  }
  dispose() { this.on = false; this.dome.removeFromParent(); this.dome.geometry.dispose(); this.dome.material.dispose(); this.full.geometry.dispose(); this.full.material.dispose(); this.a?.dispose(); this.b?.dispose(); this.a = this.b = null; }
}

/* ---------- a road that won't lie down ---------- */
const ROAD_VS = `#include <fog_pars_vertex>
attribute vec2 rd; uniform float t, len, wide; varying vec2 v; varying float lit;
void main() {
  float s = rd.y, e = smoothstep(0., 60., s) * smoothstep(0., 80., len - s); vec3 p = position;
  p.y += e * (2.4 * sin(s * .058 - t * 1.35) + 1.1 * sin(s * .127 + t * .8)) + e * .15 * sin(s * .021 - t * .6) * rd.x * wide;
  lit = e * (.139 * cos(s * .058 - t * 1.35) + .14 * cos(s * .127 + t * .8)); v = rd; vec4 mvPosition = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const ROAD_FS = `#include <fog_pars_fragment>
uniform float t; varying vec2 v; varying float lit;
void main() {
  float x = abs(v.x), s = v.y; vec3 c = mix(vec3(.25, .10, .52), vec3(.52, .19, .72), smoothstep(-.6, .6, sin(s * .42 + x * 5. - t * 3.)));
  if (x < .022 && fract(s / 9.) < .5) c = vec3(1., .93, .72); if (x > .9) c = .55 + .45 * cos(s * .16 - t * 2. + vec3(0., 2.1, 4.2)); c *= .84 + lit * 1.7;
  gl_FragColor = vec4(pow(max(c, 0.), vec3(2.2)), 1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
export class Road {
  // way: the middle of it, as [x, y, z] every few metres. wide: from the middle to either edge
  constructor(way, wide = 6) {
    this.way = way; this.wide = wide; this.t = 0; const n = way.length, S = this.s = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][2] - way[i - 1][2])); this.len = S[n - 1];
    const pos = [], rd = [], idx = [], X = [-1, -.45, 0, .45, 1], K = X.length; this.yaw = way.map((p, i) => { const a = way[Math.max(0, i - 1)], b = way[Math.min(n - 1, i + 1)]; return Math.atan2(b[0] - a[0], b[2] - a[2]); });
    way.forEach(([x, y, z], i) => { const q = this.yaw[i]; for (const l of X) { pos.push(x + Math.cos(q) * l * wide, y, z - Math.sin(q) * l * wide); rd.push(l, S[i]); } }); for (let i = 0; i < n - 1; i++) for (let j = 0; j < K - 1; j++) { const a = i * K + j, b = a + K; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('rd', new THREE.Float32BufferAttribute(rd, 2)); g.setIndex(idx);
    this.u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, len: { value: this.len }, wide: { value: wide } }]); this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: ROAD_VS, fragmentShader: ROAD_FS, side: THREE.DoubleSide, fog: true })); this.mesh.frustumCulled = false;
  }
  step(dt) { this.t += dt; this.u.t.value = this.t; }
  // how far it's lifted, s along it and l out from the middle (to the left)
  swell(s, l = 0) { const t = this.t, e = smooth(0, 60, s) * smooth(0, 80, this.len - s); return e * (2.4 * Math.sin(s * .058 - t * 1.35) + 1.1 * Math.sin(s * .127 + t * .8)) + e * .15 * Math.sin(s * .021 - t * .6) * l; }
  // that spot on it, and which way it's going there
  at(s, l, out) { const S = this.s, n = S.length; s = clamp(s, 0, this.len - .01); let a = 0, b = n - 1; while (b - a > 1) { const m = a + b >> 1; if (S[m] <= s) a = m; else b = m; } const f = (s - S[a]) / (S[b] - S[a]), p = this.way[a], q = this.way[b]; let dy = this.yaw[b] - this.yaw[a]; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const y = this.yaw[a] + dy * f; out.set(p[0] + (q[0] - p[0]) * f + Math.cos(y) * l, p[1] + (q[1] - p[1]) * f + this.swell(s, l), p[2] + (q[2] - p[2]) * f - Math.sin(y) * l); return y; }
  up(s, l = 0) { return Math.atan2(this.swell(s + 1.5, l) - this.swell(s - 1.5, l), 3); }
  lean(s) { return Math.atan(smooth(0, 60, s) * smooth(0, 80, this.len - s) * .15 * Math.sin(s * .021 - this.t * .6)); }
}

/* ---------- things ---------- */
const SOFT = () => new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x4a2a55 });
// lots of the same thing, in one draw. put(i, …) moves one and off(i) puts it away
export class Lots {
  constructor(geo, n, mat = SOFT()) { const m = this.mesh = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = m.receiveShadow = false; this.n = n; this.o = new THREE.Object3D(); this.o.rotation.order = 'YXZ'; for (let i = 0; i < n; i++) this.off(i); }
  put(i, x, y, z, yaw = 0, s = 1, rx = 0, rz = 0, sy = s) { const o = this.o; o.position.set(x, y, z); o.rotation.set(rx, yaw, rz); o.scale.set(s, sy, s); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix); this.mesh.instanceMatrix.needsUpdate = true; }
  off(i) { this.o.position.set(0, -999, 0); this.o.rotation.set(0, 0, 0); this.o.scale.setScalar(.0001); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.instanceMatrix.needsUpdate = true; }
  tint(i, c) { this.mesh.setColorAt(i, c); if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
}
// a flat round spot on something round (a: which way round, e: how far up), so many high and so many wide
function spot(k, r, col, x, y, z, w, h, a, e) { const nx = Math.cos(a) * Math.cos(e), ny = Math.sin(e), nz = Math.sin(a) * Math.cos(e), up = Math.atan2(ny / h, Math.hypot(nx, nz) / w); k.tube(r, .02, col, x + nx * w, y + ny * h, z + nz * w, 0, -a, up - PI / 2, 7); }
// a mushroom a metre high: a bit of a lean on it, a fat red hat with spots, and frills underneath
export function mushroom() {
  const k = new Kit().tube(.13, .42, 0xf3e6cf, .01, .2, 0, 0, 0, .05, 12, .095).tube(.1, .42, 0xf3e6cf, .012, .55, 0, 0, 0, -.06, 12, .085).tube(.17, .03, 0xe6d3b4, .02, .53, 0, 0, 0, 0, 14, .1).tube(.36, .03, 0xe9c9b0, .02, .735, 0, 0, 0, 0, 20, .4).ball(.43, 0xe2352f, .02, .75, 0, 1, .62, 1, 20);
  for (const [a, e, r] of [[0, 1.45, .085], [.4, .85, .07], [1.5, .7, .08], [2.5, .95, .062], [3.5, .75, .08], [4.4, .95, .07], [5.4, .72, .072], [.95, .36, .05], [3, .36, .05], [4.9, .34, .05]]) spot(k, r, 0xfff6e6, .02, .75, 0, .432, .268, a, e);
  return k.geometry();
}
export function pie() { return new Kit().tube(.4, .24, 0xd9d2c4, 0, 0, 0, 0, 0, 0, 18, .47).tube(.49, .1, 0xc98a45, 0, .15, 0, 0, 0, 0, 18, .46).ball(.44, 0xb9752f, 0, .19, 0, 1, .28, 1, 18).box(.3, .02, .035, 0x7a4419, 0, .315, 0, 0, .8).box(.3, .02, .035, 0x7a4419, 0, .315, 0, 0, -.8).geometry(); }
// a golf ball with dimples in it, a metre from the middle to the outside
export function golfball() { const k = new Kit().ball(1, 0xffffff, 0, 0, 0, 1, 1, 1, 20), n = 40; for (let i = 0; i < n; i++) spot(k, .13, 0xb9bfd0, 0, 0, 0, .985, .985, i * 2.39996, Math.asin(1 - (i + .5) / n * 2)); return k.geometry(); }
// a witch's hat, off to work
export function hat() { return new Kit().box(.95, .07, .95, 0x2b2b30, 0, .2, 0).tube(.33, 1.05, 0xff6a1f, 0, .75, 0, 0, 0, 0, 16, .07).tube(.262, .2, 0xffffff, 0, .72, 0, 0, 0, 0, 16, .212).ball(.085, 0xffffff, -.1, 1, .13, 1, 1, .6, 8).ball(.085, 0xffffff, .1, 1, .13, 1, 1, .6, 8).ball(.04, 0x141018, -.09, 1, .18, 1, 1, .6, 6).ball(.04, 0x141018, .11, 1, .18, 1, 1, .6, 6).tube(.05, .2, 0x2b2b30, -.2, .1, 0).tube(.05, .2, 0x2b2b30, .2, .1, 0).geometry(); }
// a stubby as long as the road's wide, on its side
export function stubby(L = 11.4) { const r = .62, k = new Kit(), g = 0x7a3f12; k.tube(r, L * .62, g, -L * .19, r, 0, 0, 0, PI / 2, 20).tube(r, L * .13, g, L * .185, r, 0, 0, 0, PI / 2, 20, r * .45).tube(r * .45, L * .2, g, L * .35, r, 0, 0, 0, PI / 2, 16, r * .36).tube(r * .46, L * .03, 0xe9c64a, L * .46, r, 0, 0, 0, PI / 2, 16).tube(r * 1.012, L * .34, 0xf4ead0, -L * .2, r, 0, 0, 0, PI / 2, 20); for (const x of [-.36, -.04]) k.tube(r * 1.02, L * .012, 0xc23b2a, L * x, r, 0, 0, 0, PI / 2, 20); return k.geometry(); }
// somebody's pride and joy
export function gnome(white) { const coat = white ? 0xf4f1e7 : 0x2f62b8, k = new Kit(); k.tube(.15, .3, coat, 0, .27, 0, 0, 0, 0, 14, .1).ball(.085, 0x2b2b30, -.075, .05, .04, .8, .6, 1.3, 8).ball(.085, 0x2b2b30, .075, .05, .04, .8, .6, 1.3, 8).tube(.15, .035, 0x3a2a1c, 0, .22, 0, 0, 0, 0, 14).ball(.1, 0xf0b68e, 0, .47, 0, 1, 1, 1, 12).ball(.095, 0xffffff, 0, .4, .045, 1, 1.35, .75, 12).ball(.03, 0xe58a72, 0, .47, .1, 1, 1, 1, 8).ball(.012, 0x141018, -.035, .5, .09).ball(.012, 0x141018, .035, .5, .09); for (const s of [-1, 1]) k.tube(.035, .2, coat, s * .15, .32, .04, -.6, 0, s * .5, 8).ball(.032, 0xf0b68e, s * .17, .24, .11);
  if (white) k.tube(.19, .012, 0xf3e9cd, 0, .555, 0, 0, 0, 0, 18).tube(.1, .09, 0xf3e9cd, 0, .6, 0, 0, 0, 0, 14, .085).tube(.103, .025, 0x23262b, 0, .575, 0, 0, 0, 0, 14, .1).tube(.008, .5, 0x8d6b3f, .19, .3, .13, .12).box(.03, .04, .09, 0x555a60, .19, .06, .13); else k.tube(.112, .3, 0xd23a2b, 0, .68, -.01, -.1, 0, 0, 14, .008); return k.geometry(); }
// where something's about to land
export function mark() { const p = [], c = [], n = 40, R = [[0, .3], [.8, .3], [.8, 1], [1, 1]]; for (let i = 0; i < n; i++) for (const j of [0, 2]) { const [a, b] = [i / n * PI * 2, (i + 1) / n * PI * 2], [r0, k0] = R[j], [r1] = R[j + 1], q = [[r0, a], [r1, b], [r1, a], [r0, a], [r0, b], [r1, b]]; for (const [r, t] of q) { p.push(Math.sin(t) * r, 0, Math.cos(t) * r); c.push(1, .16, .1, k0); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); return g; }
export const markPaint = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
// what comes out of things when they burst, whoever they are
export class Party {
  constructor(n = 220) { this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, w: 0, s: 1, g: 0 })); this.lots = new Lots(new THREE.PlaneGeometry(.34, .22), n, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); const c = new THREE.Color(); for (let i = 0; i < n; i++) this.lots.tint(i, c.setHSL((i * .381) % 1, .95, .62)); this.mesh = this.lots.mesh; }
  burst(x, y, z, n = 30, v = 6, s = 1, floor = 0) { for (let k = 0; k < n; k++) { const q = this.p[this.i = (this.i + 1) % this.n], a = Math.random() * PI * 2, u = Math.random() * 1.6 - .5; Object.assign(q, { t: 1.1 + Math.random() * .9, x, y, z, vx: Math.cos(a) * v * Math.random(), vy: v * u + v * .4, vz: Math.sin(a) * v * Math.random(), a, w: (Math.random() - .5) * 22, s: s * (.6 + Math.random() * .8), g: floor }); } }
  step(dt) { this.p.forEach((q, i) => { if (q.t <= 0) return; q.t -= dt; if (q.t <= 0) { this.lots.off(i); return; } const f = Math.exp(-1.6 * dt); q.vx *= f; q.vz *= f; q.vy = q.vy * f - 7 * dt; q.x += q.vx * dt; q.y = Math.max(q.g + .04, q.y + q.vy * dt); q.z += q.vz * dt; q.a += q.w * dt; this.lots.put(i, q.x, q.y, q.z, q.a, q.s * Math.min(1, q.t * 3), q.a * 1.3, q.a * .7); }); }
}
/* What they'd do on the telly: a handful of small squares, just big enough, where somebody's got no clothes on. There's nothing behind
   it: it's a person with nothing on, and they come out of the box like a shop dummy. The squares are the colour of them, lighter in the
   middle and darker round the sides like they are, there's none out past the edge of them, and it won't keep still */
export class Pixels {
  constructor(skin = 0xc99672, w = .3, h = .25, nx = 9, ny = 8) {
    const n = nx * ny, c = this.c = new THREE.DataTexture(new Uint8Array(n * 4), nx, ny); c.magFilter = c.minFilter = THREE.NearestFilter; c.colorSpace = THREE.SRGBColorSpace; this.n = [nx, ny]; this.t = 0; this.w = Array.from({ length: n }, () => Math.random()); const s = new THREE.Color(skin); this.rgb = [s.r, s.g, s.b].map(v => Math.pow(v, 1 / 2.2) * 255);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: c, alphaTest: .5, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.roll();
  }
  roll() {
    const [nx, ny] = this.n, d = this.c.image.data, W = this.w; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = Math.abs((i + .5) / nx * 2 - 1), y = Math.abs((j + .5) / ny * 2 - 1), r = x ** 2.3 + y ** 2.3; W[k] += (Math.random() - W[k]) * .5; const l = (1 - .3 * x * x) * (.86 + W[k] * .2); for (let q = 0; q < 3; q++) d[k * 4 + q] = clamp(this.rgb[q] * (l + (q ? 0 : W[k] * .035)), 0, 255); d[k * 4 + 3] = r < .98 + (W[k] - .5) * .3 ? 255 : 0;
    } this.c.needsUpdate = true;
  }
  // round the middle of them. It's as big as it'd be right on them, but in front of anything of theirs that sticks out (out: how far)
  step(dt, x, y, z, cam, out = .3) { if ((this.t -= dt) <= 0) { this.t = .12; this.roll(); } const m = this.mesh, p = cam.position, dx = p.x - x, dy = p.y - y, dz = p.z - z, l = Math.hypot(dx, dy, dz) || 1, o = Math.min(out, l * .6); m.position.set(x + dx / l * o, y + dy / l * o, z + dz / l * o); m.scale.setScalar((l - o) / l); m.quaternion.copy(cam.quaternion); }
}
