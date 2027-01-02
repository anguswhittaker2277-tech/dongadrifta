// The Gravy Boat: the ship the Boss is having his fortnight on, so that when he rings up you can see where he's ringing from. It's a bit of deck,
// a rail and a lot of sea, and it's up in the sky over wherever the rest of the scene is, so going back and forth between him and the farm is only
// ever a cut. It's only there to see while the camera's up there with it. Who's on board is in here too. What G can do is in syHost in index.html.
import * as THREE from 'three';
import { Kit } from './fun-props.mjs?v=5';
import { PERCH, perch } from './seats.mjs?v=8';

const PI = Math.PI, HP = PI / 2, ABOVE = 150, DROP = 12.5;      // (how far over the ground the deck is, and how far over the sea)
const WHITE = 0xf4f6f6, TEAK = 0xa8703f, NAVY = 0x1d3557, RED = 0xd1342f, BRASS = 0xc99a3c, STEEL = 0xc9d2d6, GOLD = 0xf0b73c;
function* tick() { return yield dt => dt || false; }

/* ---------- the sea ----------
   Flat, and the waves are only in how the light comes off it. Near you they're all there. Further off, the small ones are left out, or it'd sparkle like static. */
const sea = G => new THREE.ShaderMaterial({
  uniforms: { ...G.sky.u, tide: { value: 0 } }, fog: false,
  vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; p.y = mix(p.y, cameraPosition.y, smoothstep(1200., 2600., length(p.xz - cameraPosition.xz))); gl_Position = projectionMatrix * viewMatrix * p; }',      // (the far edge of it comes up to meet the sky, so there's nothing in between)
  fragmentShader: G.sky.glsl + `
    varying vec3 w; uniform float tide;
    float h2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec3 e = cameraPosition - w; float far = length(e); e /= far; vec2 p = w.xz, q = p + 7. * vec2(n2(p * .035), n2(p * .035 + 40.)), g = vec2(0.); float a = .0;
      for (int i = 0; i < 9; i++) {      // (the swell first, then smaller and smaller, and less and less all the one way)
        float n = float(i), k = .11 * pow(1.62, n), on = 1. / (1. + pow(far * k / 260., 2.)), t = .7 + sin(n * 4.7) * (.35 + n * .09); vec2 d = vec2(cos(t), sin(t)); float s = dot(q, d) * k + tide * sqrt(9.8 * k) + n * 2.1;
        g += d * cos(s) * .085 * on; a += on; }
      g += (vec2(n2(p * 2.1 + tide * .8), n2(p * 2.1 - tide * .7 + 9.)) - .5) * .22 / (1. + far * .02);
      vec3 n = normalize(vec3(-g.x, 1., -g.y)); float f = .02 + .98 * pow(1. - max(dot(e, n), 0.), 5.); f *= mix(1., .62, smoothstep(40., 500., far));
      vec3 r = reflect(-e, n); r.y = max(abs(r.y), .07); vec3 up = skyAt(normalize(r)), lit = vec3(.08) + .92 * (daylight + twilight * .4), deep = mix(vec3(.004,.075,.13), vec3(.01,.19,.24), smoothstep(-.05, .3, dot(g, e.xz))) * lit;
      float crest = smoothstep(.77, .93, n2(q * .33 + vec2(tide * .22, 0.)) * .62 + n2(p * 2.6 + tide * .3) * .38 + length(g) * .2) * (1. - smoothstep(20., 150., far));
      vec3 col = mix(deep, min(up, vec3(3.)), f); col = mix(col, vec3(.86,.92,.94) * lit, crest * .8);
      vec3 off = skyAt(normalize(vec3(-e.x, .02, -e.z))); col = mix(col, off, .8 * (1. - exp(-max(0., far - 60.) / 1100.)));
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });

/* ---------- the ship ---------- */
const name = () => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 512; c.height = 128; x.fillStyle = '#f7f5ec'; x.fillRect(0, 0, 512, 128); x.strokeStyle = '#1d3557'; x.lineWidth = 8; x.strokeRect(9, 9, 494, 110); x.fillStyle = '#1d3557'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 800 62px Barlow, Impact, sans-serif'; x.fillText('THE GRAVY BOAT', 256, 68, 460); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
// planks, the rail, the side of the ship and the cabins behind. a: across, out to sea. b: along. The rail's at RAIL
const RAIL = 2.15, WALL = -3.1;
function deck(k) {
  k.box(6.2, .3, 44, 0x3a2a1c, -.5, -.17, 0); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let a = WALL + .06; a < RAIL + .3; a += .135) { const c = new THREE.Color(0xc08a55).multiplyScalar(.82 + r() * .3); k.box(.125, .03, 44, c.getHex(), a, -.012, 0); }
  for (let b = -21; b <= 21; b += 1.5) k.tube(.02, 1.02, WHITE, RAIL, .51, b, 0, 0, 0, 7); for (const y of [.18, .4, .62, .84]) k.tube(.011, 43, STEEL, RAIL, y, 0, HP, 0, 0, 5); k.tube(.036, 43, TEAK, RAIL, 1.05, 0, HP, 0, 0, 9); k.box(.2, .16, 44, WHITE, RAIL + .06, .0, 0);
  // over the side: the hull, with a blue stripe and a row of little round windows
  k.box(.4, DROP + .5, 44, WHITE, RAIL - .06, -DROP / 2 - .3, 0).box(.42, .7, 44, NAVY, RAIL - .06, -1.5, 0); for (let b = -19.5; b <= 20; b += 3) for (const y of [-3.4, -6.4]) k.tube(.3, .06, BRASS, RAIL + .15, y, b, 0, 0, HP, 14).tube(.23, .08, 0x22384a, RAIL + .15, y, b, 0, 0, HP, 14);
  // and the cabins: a white wall, round windows, a door, and the next deck up sticking out over it
  k.box(.2, 2.9, 44, WHITE, WALL - .1, 1.4, 0).box(.03, .12, 44, NAVY, WALL + .01, .3, 0).box(1.5, .16, 44, WHITE, WALL + .45, 2.86, 0).box(.05, .05, 44, TEAK, WALL + 1.2, 2.96, 0); for (const b of [-10.5, -6.6, -2.7, 1.2, 5.1, 9]) k.tube(.27, .05, BRASS, WALL + .01, 1.62, b, 0, 0, HP, 18).tube(.21, .065, 0x2b4a5c, WALL + .01, 1.62, b, 0, 0, HP, 18);
  for (const b of [-8.6, 3.2, 11]) k.box(.05, 2.02, .86, 0xe8e2d2, WALL + .01, 1.03, b).box(.07, .05, .9, TEAK, WALL + .01, 2.06, b).tube(.025, .05, BRASS, WALL + .06, 1.02, b + .3, 0, 0, HP, 8);
}
// a canvas chair, lying back, facing +z
const chair = (k, a, b, q, c) => { const S = Math.sin(q), C = Math.cos(q), at = (x, y, z, fn) => fn(a + x * C + z * S, y, b - x * S + z * C);
  for (const s of [-1, 1]) { at(s * .32, .56, -.2, (x, y, z) => k.add(new THREE.BoxGeometry(.035, 1.5, .05), TEAK, x, y, z, -.72, q, 0)); at(s * .29, .36, .02, (x, y, z) => k.add(new THREE.BoxGeometry(.035, 1.15, .05), TEAK, x, y, z, .98, q, 0)); at(s * .33, .67, -.12, (x, y, z) => k.add(new THREE.BoxGeometry(.06, .03, .56), TEAK, x, y, z, 0, q, 0)); }
  for (let i = -2; i <= 2; i++) { const t = i & 1 ? WHITE : c; at(i * .116, .44, .02, (x, y, z) => k.add(new THREE.BoxGeometry(.114, .014, .56), t, x, y, z, -.06, q, 0)); at(i * .116, .83, -.43, (x, y, z) => k.add(new THREE.BoxGeometry(.114, .88, .014), t, x, y, z, -.42, q, 0)); } };
// a round table with a parasol up the middle of it, or not
const table = (k, a, b, r, h, top) => k.tube(r, .03, top, a, h, b, 0, 0, 0, 22).tube(.03, h, WHITE, a, h / 2, b, 0, 0, 0, 9).tube(r * .62, .03, WHITE, a, .02, b, 0, 0, 0, 18), shade = (k, a, b, h, r, c) => k.tube(.026, h, WHITE, a, h / 2, b, 0, 0, 0, 9).add(new THREE.ConeGeometry(r, .42, 8, 1, true), v => Math.floor((Math.atan2(v.z, v.x) + PI) / (PI / 4) + .01) % 2 ? WHITE : c, a, h - .08, b).ball(.04, BRASS, a, h + .14, b);
// prawns, as many as they'd let him have. And a glass of something, with a little umbrella in it
const prawns = (k, a, y, b) => { k.tube(.15, .014, WHITE, a, y + .008, b, 0, 0, 0, 20, .17); let s = 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const t = r() * 6.3, d = Math.sqrt(r()) * .11 * (1 - i / 40); k.add(new THREE.TorusGeometry(.021, .0085, 5, 8, 4), i % 3 ? 0xf08a5a : 0xf7b08c, a + Math.cos(t) * d, y + .025 + i * .0042, b + Math.sin(t) * d, r() * 3, r() * 3, r() * 3); } };
const tipple = (k, a, y, b, c = 0xf59b2c) => k.tube(.021, .012, 0xdfeef2, a, y + .006, b, 0, 0, 0, 12, .03).tube(.007, .05, 0xdfeef2, a, y + .036, b, 0, 0, 0, 7).tube(.026, .1, c, a, y + .11, b, 0, 0, 0, 14, .036).tube(.037, .014, 0xf8e6b8, a, y + .165, b, 0, 0, 0, 14).ball(.012, RED, a + .02, y + .18, b).tube(.0025, .11, 0xf4f4f4, a - .015, y + .2, b, .2, 0, .3, 5).add(new THREE.ConeGeometry(.045, .026, 8, 1, true), v => Math.floor((Math.atan2(v.z, v.x) + PI) / (PI / 4) + .01) % 2 ? 0xff6fa5 : 0xffe08a, a - .034, y + .25, b, .2, 0, .3);

export class Ship {
  // floating over x, z in the world. q: which way the deck runs (+b, that is. The sea's off to its left)
  constructor(G, x, z, q = 0) {
    this.G = G; this.x = x; this.z = z; this.q = q; this.y = G.h(x, z) + ABOVE; this.mine = []; const o = this.root = new THREE.Group(), k = new Kit(); o.position.set(x, this.y, z); o.rotation.y = q; o.userData.noMap = true; deck(k);
    for (const b of [-2.2, -4.6, -7]) chair(k, -.5, b, -.35, 0x2f8f8a); shade(k, -1.35, -3.4, 2.5, 1.35, 0xe0533d);
    o.add(k.mesh()); const buoy = new Kit().add(new THREE.TorusGeometry(.31, .075, 9, 28), v => Math.abs(Math.sin(Math.atan2(v.y, v.x) * 2)) > .8 ? RED : WHITE, RAIL - .1, .62, -1.35, 0, HP, 0).mesh(); o.add(buoy);
    const t = name(), m = new THREE.MeshLambertMaterial({ map: t }), sign = new THREE.Mesh(new THREE.BoxGeometry(.03, .34, 1.36), [new THREE.MeshLambertMaterial({ color: WHITE }), m, ...Array(4).fill(new THREE.MeshLambertMaterial({ color: WHITE }))]); sign.position.set(RAIL - .09, .62, .2); o.add(sign);
    const disc = new THREE.RingGeometry(.01, 2700, 56, 9), P = disc.attributes.position; for (let i = 0; i < P.count; i++) { const k = (Math.hypot(P.getX(i), P.getY(i)) / 2700) ** 1.6; P.setXY(i, P.getX(i) * k, P.getY(i) * k); } this.sea = new THREE.Mesh(disc.rotateX(-HP), sea(G)); this.sea.position.y = -DROP; this.sea.frustumCulled = false; this.sea.renderOrder = -5; o.add(this.sea); this.mine.push(t, this.sea.material, ...new Set(sign.material)); G.prop(o); G.paints(o); this.hum = G.hum('sea', 30);
    G.also(this.sail());
  }
  // somewhere on board, in the world: a across (+ is out to sea), h up off the deck, b along it
  at(a, h, b) { const s = Math.sin(this.q), c = Math.cos(this.q); return [this.x + a * c + b * s, this.y + h, this.z - a * s + b * c]; }
  // somebody on board, facing r (0: along the deck, HP: out to sea)
  put(who, a, b, r, pose) { const [x, , z] = this.at(a, 0, b), n = this.G.put(who, x, z, r + this.q, pose); n.gy = n.pos.y = this.y; return n; }
  *sail() {
    const G = this.G, u = this.sea.material.uniforms; try { for (;;) { const on = G.camera.position.y > this.y - 9 && Math.hypot(G.camera.position.x - this.x, G.camera.position.z - this.z) < 90; if (on !== this.on) { this.on = this.root.visible = on; G.sky.u.sea.value = on ? 1 : 0; } if (on) this.hum.at(G.camera.position, .55); const dt = yield* tick(); u.tide.value += dt; } } finally { this.gone(); }
  }
  gone() { if (!this.mine.length) return; if (this.on) this.G.sky.u.sea.value = 0; this.on = this.root.visible = false; this.hum.stop(); for (const o of this.mine.splice(0)) o.dispose(); }
}

/* ---------- who's on it ---------- */
// Flat out in a deck chair, on the phone, with a drink in the other hand
const lounge = (Q, t, k, m, n) => { perch(n.P, n.s || .9, PERCH.couch, Q); if (n.root) Q.bodyY += .78; Object.assign(Q, { R: 'phone', shLx: -.25, shLz: .3, elL: -1, headX: .26 + Math.sin(t * .8) * .02 }); return [0, 0]; };
// at the card table, on the phone, with her cards face down in front of her
const cards = (Q, t, k, m, n) => { perch(n.P, n.s || .9, PERCH.bench, Q); if (n.root) Q.bodyY += .78; Object.assign(Q, { R: 'phone', shLx: -.62, shLz: .1, elL: -.95, gL: ['flat', .8], headX: -.04, torsoX: .02 }); return [0, 0]; };
// and out to it
const doze = (Q, t, k, m, n) => { perch(n.P, n.s || .9, PERCH.couch, Q); if (n.root) Q.bodyY += .78; Object.assign(Q, { L: 'thigh', R: 'thigh', headX: .46 + Math.sin(t * 1.3) * .03, torsoX: (Q.torsoX || 0) + Math.sin(t * 1.3) * .012 }); return [0, 0]; };
for (const p of [lounge, cards]) p.phone = true; for (const p of [lounge, cards, doze]) p.sits = true;
export const DECK = { lounge, cards, doze };
const bits = (par, list) => { const k = new Kit(); list(k); const m = k.mesh(false); m.userData.trim = true; par.add(m); return m; };
export const ABOARD = {
  // his good shirt. He's had his hat on the whole time
  boss: { name: 'The Boss', size: 1.04, paint: { top: 0x1f8a8c, legs: 0xe9dcb8, shoe: 0x7a5230, sleeve: .38 }, look: { h: .7, w: 1, m: .1, skin: 0, hair: 'crop', hc: 4, hat: 'akubra', hatc: 0, shirt: 'drill', sc: 0, legs: 'shorts', lc: 4, shoes: 'thongs', shc: 0, gl: 'sunnies', fh: 2 },
    extra: (T, P) => bits(P.torso, k => { for (const [x, y, z, c] of [[-.1, .38, .15, 0], [.11, .33, .165, 1], [-.055, .25, .188, 2], [.135, .19, .175, 0], [-.145, .14, .18, 1], [.05, .1, .205, 2], [-.06, .03, .195, 0], [.15, .03, .165, 1], [.02, .36, .17, 1], [-.155, .27, .15, 2]]) { const t = [0xffd24a, 0xff6f61, 0xfff3d6][c]; for (let i = 0; i < 5; i++) { const q = i / 5 * 2 * PI + x * 20; k.ball(.017, t, x + Math.cos(q) * .018, y + Math.sin(q) * .018, z, 1, 1, .4, 7); } k.ball(.009, 0xc2385a, x, y, z + .006, 1, 1, .6, 6); } }) },
  // Crispin's Mummy. You can see where he gets it
  mummy: { name: 'Mummy', size: 1, paint: { top: 0xf4f1e7, legs: 0xf1ede1, shoe: 0x17181b, sleeve: .97 }, look: { g: 'f', h: .62, w: .25, m: 0, skin: 0, hair: 'bob', hc: 4, hat: 'akubra', hatc: 1, shirt: 'drill', sc: 5, legs: 'long', lc: 4, shoes: 'boots', shc: 1, gl: 'sunnies', fh: 0 },
    extra: (T, P) => { P.hat.clear(); bits(P.hat, k => k.tube(.33, .012, 0xf7f3ea, 0, .305, .01, -.05, 0, 0, 30).tube(.15, .12, 0xf7f3ea, 0, .36, .008, -.02, 0, 0, 20, .128).tube(.153, .04, 0x17181b, 0, .33, .009, -.03, 0, 0, 20, .15).ball(.03, 0x17181b, .14, .335, .06, 1, 1, 1, 8)); bits(P.torso, k => { for (const d of [0, .03]) for (let i = 0; i < 19; i++) { const t = i / 19 * 2 * PI; k.ball(.0125, 0xfbf6ea, Math.sin(t) * (.088 + d * .4), .45 - d * .6 - (1 + Math.cos(t)) * (.022 + d * .6), .034 + Math.cos(t) * (.126 + d * .5), 1, 1, 1, 6); } k.ball(.02, 0xd9b45a, .1, .33, .165, 1, 1, .5, 8); }); } },
};
// how burnt he's got: 0 the first morning, 1 by the end of it
export function burnt(G, k) { const P = G.own('boss'), c = P.ppl.u.uSkin.value; (P.pale ||= c.clone()); c.copy(P.pale).lerp(new THREE.Color(0xd8452f), .72 * k); }
// The Boss in his chair, where he always is, with a drink. red: how burnt he is. (The last time, there's a crayon in his hat)
export function bossAboard(G, x, z, q = 0, red = 0) {
  const s = new Ship(G, x, z, q), k = new Kit(); chair(k, 0, 0, -.35, GOLD); table(k, .72, .1, .25, .5, TEAK); prawns(k, .68, .52, .06); for (const [a, b, c] of [[.86, .2, 0x8fd0c0], [.84, -.02, 0xe65b6b], [.62, .25, 0xf59b2c]].slice(0, 1 + Math.round(red * 2))) tipple(k, a, .515, b, c); const m = k.mesh(); s.root.add(m);
  s.put('boss', 0, 0, -.35, 'lounge'); burnt(G, red); const g = new Kit(); tipple(g, 0, -.09, 0); G.give('boss', 'L', ['tin', 0], G.prop(g.mesh()), [0, 0, 0], [0, .01, 0]); if (red >= 1) G.own('boss').hat.add(G.prop(new Kit().tube(.0095, .13, RED, -.152, .37, .075, .3, 0, -.22, 8).tube(.0095, .03, RED, -.135, .444, .098, .3, 0, -.22, 8, .002).mesh(false))); return s;
}
// Mummy, and the card table. It's the same ship: that's him behind her, sleeping it off
export function mummyAboard(G, x, z, q = 0) {
  const s = new Ship(G, x, z, q), k = new Kit(); table(k, .35, .62, .52, .72, 0x1f6b46); k.tube(.535, .04, TEAK, .35, .712, .62, 0, 0, 0, 26); k.box(.44, .05, .42, WHITE, 0, .445, -.02, 0, -.0, 0).box(.44, .5, .04, WHITE, 0, .74, -.24); for (const s1 of [-1, 1]) for (const t of [-1, 1]) k.tube(.016, .44, GOLD, s1 * .19, .22, -.02 + t * .18, 0, 0, 0, 7);
  for (const [a, b, r] of [[.2, .42, .2], [.235, .43, .3], [.27, .445, .42], [.3, .47, .55]]) k.box(.062, .003, .09, 0xfcfbf5, a, .742 + r * .004, b, 0, r, 0).box(.05, .0032, .078, 0x9c2a35, a, .7425 + r * .004, b, 0, r, 0);      // (hers, face down)
  for (const [a, b, r] of [[.5, .86, 1.2], [.55, .84, 1.5], [.6, .83, 1.9]]) k.box(.062, .003, .09, 0xfcfbf5, a, .743 + r * .003, b, 0, r, 0).box(.016, .0034, .02, RED, a, .7436 + r * .003, b, 0, r, 0); for (const [a, b, n, c] of [[.1, .78, 9, RED], [.16, .84, 7, 0x2456c9], [.09, .86, 11, 0x17181b], [.22, .8, 5, GOLD]]) for (let i = 0; i < n; i++) k.tube(.02, .0042, i % 4 === 3 ? WHITE : c, a, .744 + i * .0046, b, 0, 0, 0, 14);
  k.tube(.028, .07, 0xdfeef2, .55, .775, .52, 0, 0, 0, 12, .034); for (const [i, c] of [RED, 0x2456c9, 0xffd24a, 0x3fa34d].entries()) k.tube(.0075, .1, c, .54 + (i % 2) * .018, .815, .512 + (i >> 1) * .018, .12 - i * .07, 0, .1 - i * .06, 7).tube(.0025, .02, c, .532 + (i % 2) * .03, .872, .52 + (i >> 1) * .012, .12 - i * .07, 0, .1 - i * .06, 7, .007);      // (crayons, in a glass)
  tipple(k, .7, .735, .6, 0xe65b6b); s.root.add(k.mesh()); s.put('mummy', 0, 0, .5, 'cards'); s.put('boss', -.5, -2.2, -.35, 'doze'); burnt(G, 1); return s;
}
