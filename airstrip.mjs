/* Angus's strip: the plane's got a runway of its own now, beside the Warren road instead of on it. It starts by the mixing tank on the spray pad and
   runs south past the edge of the scan and out into the paddock.

   u: metres to the left of the middle as you take off (east), v: metres down it from the top end. The bit over the scan is done the way the machinery lot is
   (see machinery-lot.mjs): what the drone saw there gets cut out, what's round it gets eased to the same height, and this is the ground there instead.
   Out in the paddock the ground itself is graded to match (see yard-edge.mjs). */
import * as THREE from 'three';
import { Kit } from './fun-props.mjs?v=5';

const X = 191.4, Z = 354, YAW = .235, S = Math.sin(YAW), C = Math.cos(YAW), LONG = 350, HALF = 7;
const FADE = 2, BATTER = 3, WEST = -19, EAST = 31;      // (its edge wears away over FADE metres, and the ground next to that comes up or down to it over BATTER more. WEST, EAST: as far out to either side as any of it gets)
const sm = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// what gets cleared: the strip, somewhere to turn round at the far end, and where the trees and the scrub stood too close to it on either side
const BOXES = [[-HALF, HALF, 0, LONG], [-8, -6, 13, 40], [6, 25, 51.5, 78]], TURN = [0, LONG - 13, 13];
// how high it is down the middle: near enough to what was there, without the lumps
const LEVEL = [[-20, .09], [12, .11], [38, .16], [62, .27], [80, .32], [112, .28], [160, .24], [400, .21]];

export const STRIP = { x: X, z: Z, yaw: YAW, long: LONG, half: HALF, park: 9 };      // (park: how far down it the plane stands)
export const stripSpot = (u, v) => [X + u * C + v * S, Z - u * S + v * C];
export const stripLocal = (x, z) => { const a = x - X, b = z - Z; return [a * C - b * S, a * S + b * C]; };
function edge(u, v) { let d = Math.hypot(u - TURN[0], v - TURN[1]) - TURN[2]; for (const [a, b, c, e] of BOXES) { const p = Math.max(a - u, u - b), q = Math.max(c - v, v - e); d = Math.min(d, p > 0 && q > 0 ? Math.hypot(p, q) : Math.max(p, q)); } return d; }
function level(v) { let k = 1; while (k < LEVEL.length - 1 && v > LEVEL[k][0]) k++; const [a, h] = LEVEL[k - 1], [b, g] = LEVEL[k]; return h + (g - h) * sm(v, a, b); }
// is that within r metres of it? (trees keep off it, and so does anything else that gets put about)
export function nearStrip(x, z, r) { const [u, v] = stripLocal(x, z); return Math.max(Math.abs(u) - HALF, -v, v - LONG) <= r && Math.hypot(Math.max(0, Math.abs(u) - HALF), Math.max(0, -v, v - LONG)) <= r; }

// what yard-edge.mjs wants to know about something that's been graded
export const graded = {
  at(x, z) { const [u, v] = stripLocal(x, z); return u < WEST || u > EAST || v < -6 || v > LONG + 6 ? 0 : 1 - sm(edge(u, v), FADE, FADE + BATTER); },
  y(x, z) { return level(stripLocal(x, z)[1]); },
  over(x, z) { const [u, v] = stripLocal(x, z); return u > WEST && u < EAST && edge(u, v) <= 0; },
  round(step) { const L = []; for (let v = -6; v < LONG + 6 + step; v += step) for (let u = WEST; u < EAST + step; u += step) { const [a, b] = [Math.min(u, EAST), Math.min(v, LONG + 6)]; if (edge(a, b) < FADE + BATTER + 1) L.push(stripSpot(a, b)); } return L; },
};

// ---------- the ground you see ----------
function dirt(rnd) {
  const c = document.createElement('canvas'), n = 256; c.width = c.height = n; const x = c.getContext('2d'), t = document.createElement('canvas'), y = t.getContext('2d'); x.fillStyle = '#ccc'; x.fillRect(0, 0, n, n);
  for (const size of [8, 16, 32, 64, 128]) { t.width = t.height = size; const p = y.createImageData(size, size); for (let i = 0; i < p.data.length; i += 4) { p.data[i] = p.data[i + 1] = p.data[i + 2] = rnd() * 255; p.data[i + 3] = 255; } y.putImageData(p, 0, 0); x.globalAlpha = size <= 32 ? .15 : .08; x.drawImage(t, 0, 0, n, n); }
  const m = new THREE.CanvasTexture(c); m.wrapS = m.wrapT = THREE.RepeatWrapping; m.anisotropy = 4; return m;
}
export function stripGround(rnd) {
  const P = [], U = [], K = [], I = [], DU = .7, a = -16, nu = Math.round(44 / DU), rows = []; for (let v = -FADE; v < LONG + FADE; v += v < 90 ? .8 : 2) rows.push(v); rows.push(LONG + FADE);
  const drift = Array.from({ length: 48 }, () => rnd() - .5), wave = (v, k) => { const t = v / 9 + k * 7, i = Math.floor(t), f = t - i, at = j => drift[((j % 48) + 48) % 48]; return at(i) + (at(i + 1) - at(i)) * f * f * (3 - 2 * f); };
  rows.forEach((v, j) => { for (let i = 0; i <= nu; i++) {
    const u = a + i * DU, [x, z] = stripSpot(u, v), n = P.length / 3, d = edge(u, v), g = rnd() - .5; P.push(x, level(v) + .014 + .03 * (1 - sm(Math.abs(u), 2, HALF)), z); U.push(u / 9, v / 9);
    // graded pale down the middle, darker and dustier out to the sides, and two lines worn in it where the wheels go (and the scrape the tail makes between them)
    const wheel = 1 - sm(Math.abs(Math.abs(u + .35 * wave(v, 1)) - 1.25), .1, .62), tail = .5 * (1 - sm(Math.abs(u + .3 * wave(v, 2)), .05, .34)), used = (wheel + tail) * (.45 + .55 * sm(v, -4, 20) * (1 - sm(v, 120, 250))), old = .5 + .5 * Math.sin(u * 2.1 + wave(v, 3) * 4);
    const l = .46 + .075 * (1 - sm(Math.abs(u), 1, HALF)) + .05 * wave(v, 4) + .03 * old + .05 * g - .085 * used; K.push(l * 1.06, l * .815, l * .6, 1 - sm(d, .1, FADE - .75 * rnd()));
    if (i && j) { const A = n - nu - 2; if (K[A * 4 + 3] || K[(A + 1) * 4 + 3] || K[(n - 1) * 4 + 3] || K[n * 4 + 3]) I.push(A, n - 1, n, A, n, A + 1); }
  } });
  const to = new Map(), used = (L, w) => { const A = new Float32Array(to.size * w); for (const [o, n] of to) for (let q = 0; q < w; q++) A[n * w + q] = L[o * w + q]; return new THREE.BufferAttribute(A, w); }; for (const o of I) if (!to.has(o)) to.set(o, to.size);      // (only the spots there's some of it at)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', used(P, 3)); g.setAttribute('uv', used(U, 2)); g.setAttribute('color', used(K, 4)); g.setIndex(I.map(o => to.get(o)));
  const mat = new THREE.MeshBasicMaterial({ map: dirt(rnd), vertexColors: true, transparent: true, alphaTest: .01, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); mat.userData.wet = 1; mat.userData.scan = 1;
  const m = new THREE.Mesh(g, mat); m.name = 'Angus’s strip'; return m;
}
// the same again for what's solid: only the bit over the scan (the paddock's ground does the rest)
export function stripFloor(ground) { const g = ground.geometry, p = g.attributes.position, I = []; for (let k = 0; k < g.index.count; k += 3) { const a = g.index.getX(k), b = g.index.getX(k + 1), c = g.index.getX(k + 2); if (stripLocal(p.getX(a), p.getZ(a))[1] < 92) I.push(a, b, c); } const f = new THREE.BufferGeometry(); f.setAttribute('position', p); f.setIndex(I); return f; }

// ---------- what stands beside it ----------
function board() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), F = 'Barlow, Impact, sans-serif'; x.fillStyle = '#e9e4d4'; x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 512; i += 16) { const g = x.createLinearGradient(i, 0, i + 16, 0); g.addColorStop(0, '#0000'); g.addColorStop(.5, '#0002'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(i, 0, 16, 256); }      // (a sheet of old tin, and he's done it with a brush)
  x.textAlign = 'center'; x.textBaseline = 'middle'; const word = (t, y, size, col, w) => { x.font = `italic 800 ${size}px ${F}`; const m = x.measureText(t).width; if (m > w) x.font = `italic 800 ${Math.floor(size * w / m)}px ${F}`; x.fillStyle = col; x.fillText(t, 256, y); };
  word('ANGUS INTERNATIONAL', 74, 82, '#a32a1c', 470); x.fillStyle = '#a32a1c'; x.fillRect(40, 122, 432, 7); word('Departures: when it’s not windy', 168, 42, '#20262a', 440); word('Arrivals: mostly', 214, 42, '#20262a', 440);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshLambertMaterial({ map: t });
}
/* White tyres down both sides and boards across the ends so you can see it from up there, a windsock to say which way the wind's going, and somewhere to wait.
   ground(x, z): how high it is. solid(x, y, z, r, h): something you can run into. What comes back: wind(dt, how hard it's blowing, which way) */
export function stripGear(scene, ground, solid) {
  const k = new Kit(), at = (u, v) => { const [x, z] = stripSpot(u, v); return [x, ground(x, z), z]; }, WHITE = 0xe2dfd2, STEEL = 0x8c9296, WOOD = 0x6f5a42, tyre = new THREE.LatheGeometry([[.21, .03], [.225, .2], [.28, .235], [.355, .225], [.4, .17], [.4, .05], [.36, 0]].map(p => new THREE.Vector2(...p)), 14);
  for (let v = 2; v <= LONG; v += 29) for (const s of [-1, 1]) { const w = Math.abs(v - TURN[1]) < TURN[2] ? Math.sqrt(TURN[2] ** 2 - (v - TURN[1]) ** 2) : 0, [x, y, z] = at(s * (Math.max(HALF, w) + .7), v); k.add(tyre, WHITE, x, y - .03, z, 0, v); }
  for (const v of [-.6, LONG + .7]) for (const u of [-5.4, -2.7, 2.7, 5.4]) { const [x, y, z] = at(u, v); k.box(2.1, .07, .34, WHITE, x, y + .04, z, 0, YAW, 0); }
  // the windsock: up a pipe with a ring of tyres round the bottom of it
  const [px, py, pz] = at(HALF + 4.5, 36); k.tube(.055, 5.6, STEEL, px, py + 2.8, pz).ball(.085, STEEL, px, py + 5.62, pz); for (let i = 0; i < 6; i++) k.add(tyre, WHITE, px + Math.sin(i * 1.047) * .95, py - .03, pz + Math.cos(i * 1.047) * .95, 0, i); solid?.(px, py, pz, .1, 5.6);
  // the trees that were in the way, pushed up in a heap to burn when he gets round to it
  { const [hx, hy, hz] = at(19, 64), L = [[0, .3, -1.1, 0, 5.6, .27], [.2, .28, -.45, .05, 5.1, .24], [-.3, .3, .25, -.06, 5.9, .26], [.4, .26, .9, .1, 4.6, .22], [.1, .72, -.75, -.04, 5.2, .22], [-.2, .74, -.1, .09, 4.7, .24], [.3, .7, .55, -.12, 5, .2], [0, 1.1, -.4, .14, 4.4, .2], [.2, 1.08, .25, -.1, 4.1, .18], [-.4, 1.42, 0, .3, 3.5, .15]];
    for (const [x, y, z, a, l, r] of L) { const q = YAW + .5 + a, c = Math.cos(YAW + .5), s = Math.sin(YAW + .5); k.tube(r, l, 0x8d8070, hx + x * c + z * s, hy + y, hz - x * s + z * c, Math.PI / 2, 0, -q, 7, r * .72); }
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 1.1 + (i * 37 % 10) / 7; k.tube(.045, 1.9 + (i % 4) * .4, i % 3 ? 0x6d6152 : 0x7d6f5c, hx + Math.sin(a) * r, hy + .55 + (i % 5) * .22, hz + Math.cos(a) * r, .9 + (i % 3) * .3, a, .5, 5, .015); }
    for (const [x, z, r] of [[2.9, 1.2, .5], [-2.7, -1.6, .44]]) k.tube(r, .7, 0x5d4c3b, hx + x, hy + .25, hz + z, 1.1, x, .4, 8, r * .6); solid?.(hx, hy, hz, 1.9, 1.3); }
  // the terminal: his sign
  const sign = at(HALF + 3.4, 3.2), q = YAW - 2.5, sx = Math.cos(q), sz = -Math.sin(q); for (const s of [-1, 1]) { k.tube(.045, 2.5, WOOD, sign[0] + sx * s * 1.05, sign[1] + 1.2, sign[2] + sz * s * 1.05); solid?.(sign[0] + sx * s * 1.05, sign[1], sign[2] + sz * s * 1.05, .07, 2.4); } k.box(2.44, 1.22, .03, 0xa9a594, sign[0], sign[1] + 1.75, sign[2], 0, q, 0);
  const m = k.mesh(true); scene.add(m); const face = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), board()); face.position.set(sign[0] + Math.sin(q) * .05, sign[1] + 1.75, sign[2] + Math.cos(q) * .05); face.rotation.y = q; scene.add(face);
  const mats = [0xe8622a, 0xf1eee4].map(color => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })), sock = new THREE.Group(), R = [.3, .265, .23, .195, .16, .125], parts = []; sock.position.set(px, py + 5.35, pz); scene.add(sock);
  let on = sock; for (let i = 0; i < 5; i++) { const g = new THREE.Group(); g.position.z = i ? .46 : .1; on.add(g); g.add(new THREE.Mesh(new THREE.CylinderGeometry(R[i + 1], R[i], .47, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, .23), mats[i % 2])); parts.push(g); on = g; }
  let t = 0, turn = 0; const wind = (dt, hard, x, z) => { t += dt; turn = Math.atan2(x, z); sock.rotation.y = turn + Math.sin(t * .7) * .16 + Math.sin(t * 1.9) * .07; const droop = 1.35 * Math.exp(-hard / 3.1); parts.forEach((g, i) => { g.rotation.x = (i ? .16 : .62) * droop + Math.sin(t * (2.2 + hard * .35) - i * .9) * .035 * Math.min(1.6, .35 + hard / 4); g.rotation.y = Math.sin(t * (1.7 + hard * .25) - i * .8) * .05; }); };
  wind(0, 3, 1, .2); return { wind, sock, sign, pole: [px, pz] };
}
