/* Where the drone's scan of the yard stops and the paddocks start.

   The scan's own edge is a mess: it droops, tears and curls up at the corners, and it's anything up to two metres off the height of the paddock next to it.
   All of that used to be hidden behind an invisible wall. Now the torn bits get cut off along one line, the last few metres of what's left ease to a smooth
   height along that line, and from there the ground runs out to the paddock over REACH metres, so you can drive across it wherever you like.

   Anything that's been graded (the airstrip) is in here as well: it's as flat as it says it is, on the scan and off it. */
import * as THREE from 'three';
import { X0, Z0, CELL, NX, NZ, GROUND, KEEP } from './yard-trim.mjs?v=1';

export const REACH = 14;            // how far out past the line it takes to get to the paddock's own height
const FINE = 2.5, R = 2;            // the size of a square of the fine ground, and of the quick "am I in the yard?" map
const FLAT = 1.4, EASE = 4;         // the scan's at the line's height for the last FLAT metres, and back to its own by EASE
const HEM = 4.2;                    // how far in the paddock's dirt fades out over the scan
const LIP = .035, UNDER = 1.2;      // the scan lies this far over the top of the ground next to it, and the ground carries on this far in under the scan
// How high it is part way across a square with its corners at a, b (down from it), c (across from that) and d (across from a): u across, v down. It's two triangles, the
// same two it's drawn as, so what you drive on is what you see
export const onSquare = (a, b, c, d, u, v) => u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

export class YardEdge {
  // line: [[x, z], …] right round. graded: things with at(x, z) → how much of it's theirs (1: all of it, less and less down their batters), y(x, z), how high they are,
  // over(x, z): they've got ground of their own there and the scan's goes, and round(step): spots all over them, no further apart than that
  constructor(line, graded = []) {
    this.line = line; this.graded = graded; this.seg = []; this.long = 0;
    line.forEach(([x, z], i) => { const [a, b] = line[(i + 1) % line.length], dx = a - x, dz = b - z, L = Math.hypot(dx, dz); if (L > 1e-6) { this.seg.push({ x, z, dx, dz, L, s: this.long }); this.long += L; } });
    this.h = new Float32Array(Math.ceil(this.long)); this.heard = Array.from(this.h, () => []);      // (the height every metre along it)
    // the quick map. 0: well out, 1: well in, 2: in, and near the line, 3: out, and near it, 4: the line goes through this square
    const xs = line.map(p => p[0]), zs = line.map(p => p[1]), M = 10; this.x0 = Math.min(...xs) - M; this.z0 = Math.min(...zs) - M;
    const w = this.w = Math.ceil((Math.max(...xs) + M - this.x0) / R), d = this.d = Math.ceil((Math.max(...zs) + M - this.z0) / R), map = this.map = new Uint8Array(w * d), put = (i, j) => { if (i >= 0 && j >= 0 && i < w && j < d) map[j * w + i] = 4; };
    for (const q of this.seg) for (let t = 0, n = Math.ceil(q.L / .25); t <= n; t++) { const i = Math.floor((q.x + q.dx * t / n - this.x0) / R), j = Math.floor((q.z + q.dz * t / n - this.z0) / R); put(i, j); put(i + 1, j); put(i - 1, j); put(i, j + 1); put(i, j - 1); }
    for (let j = 0; j < d; j++) { const z = this.z0 + (j + .5) * R, X = []; for (const q of this.seg) if (q.z > z !== q.z + q.dz > z) X.push(q.x + q.dx * (z - q.z) / q.dz); X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, Math.ceil((X[k] - this.x0) / R - .5)); i < w && this.x0 + (i + .5) * R < X[k + 1]; i++) if (!map[j * w + i]) map[j * w + i] = 1; }
    const on = []; for (let k = 0; k < map.length; k++) if (map[k] === 4) on.push(k);
    for (const k of on) { const i = k % w, j = (k - i) / w; for (let b = Math.max(0, j - 3); b <= Math.min(d - 1, j + 3); b++) for (let a = Math.max(0, i - 3); a <= Math.min(w - 1, i + 3); a++) if (map[b * w + a] < 2) map[b * w + a] = map[b * w + a] ? 2 : 3; }
    // which bits of the line are anywhere near, by the 8 m square
    this.by = new Map(); const far = REACH + 5;
    for (const q of this.seg) for (let j = Math.floor((Math.min(q.z, q.z + q.dz) - far) / 8); j <= Math.floor((Math.max(q.z, q.z + q.dz) + far) / 8); j++) for (let i = Math.floor((Math.min(q.x, q.x + q.dx) - far) / 8); i <= Math.floor((Math.max(q.x, q.x + q.dx) + far) / 8); i++) { const k = i * 8192 + j; let L = this.by.get(k); if (!L) this.by.set(k, L = []); L.push(q); }
  }
  code(x, z) { const i = Math.floor((x - this.x0) / R), j = Math.floor((z - this.z0) / R); return i < 0 || j < 0 || i >= this.w || j >= this.d ? 0 : this.map[j * this.w + i]; }
  inside(x, z) {
    const c = this.code(x, z); if (c < 4) return c === 1 || c === 2;
    let n = false; for (const q of this.seg) if (q.z > z !== q.z + q.dz > z && x < q.x + q.dx * (z - q.z) / q.dz) n = !n; return n;
  }
  // how far out past the line (in the yard: less than nothing), and this.s, how far along it. A long way off: Infinity
  out(x, z) {
    const L = this.by.get(Math.floor(x / 8) * 8192 + Math.floor(z / 8)); if (!L) return this.inside(x, z) ? -Infinity : Infinity; let best = 1e9;
    for (const q of L) { const t = Math.min(1, Math.max(0, ((x - q.x) * q.dx + (z - q.z) * q.dz) / (q.L * q.L))), d = (x - q.x - t * q.dx) ** 2 + (z - q.z - t * q.dz) ** 2; if (d < best) { best = d; this.s = q.s + t * q.L; } }
    return Math.sqrt(best) * (this.inside(x, z) ? -1 : 1);
  }
  at(s) { const n = this.h.length, k = Math.floor(s); return this.h[((k % n) + n) % n]; }
  point(s) { s = ((s % this.long) + this.long) % this.long; const q = this.seg.find(q => s < q.s + q.L) || this.seg.at(-1), t = (s - q.s) / q.L; return [q.x + q.dx * t, q.z + q.dz * t]; }

  // ---------- how high the line is: what the scan's doing along the last couple of metres inside it ----------
  // pos: some of the scan's points. skip(x, y, z): not that one, it's a shed
  hear(pos, skip) {
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); if (this.code(x, z) < 2) continue; const d = this.out(x, z), y = pos.getY(i); if (d <= 0 && d > -2.2 && !skip(x, y, z)) this.heard[Math.floor(this.s) % this.h.length].push(y); }
  }
  settle(level) {
    const n = this.h.length, get = (A, i) => A[((i % n) + n) % n], all = [];
    // a drum's higher than what it's standing on, so it goes by the low side of what's there
    for (let i = 0; i < n; i++) { const L = [...get(this.heard, i - 1), ...this.heard[i], ...get(this.heard, i + 1)].sort((a, b) => a - b); all.push(L.length > 2 ? L[Math.floor(L.length * .3)] : null); }
    if (all.every(v => v === null)) all.fill(level); for (let i = 0; i < n; i++) if (all[i] === null) { let a = 1; while (get(all, i - a) === null) a++; let b = 1; while (get(all, i + b) === null) b++; this.h[i] = get(all, i - a) + (get(all, i + b) - get(all, i - a)) * a / (a + b); } else this.h[i] = all[i];
    const run = f => { const was = this.h.slice(); for (let i = 0; i < n; i++) this.h[i] = f(k => get(was, i + k)); };
    run(g => Math.min(g(-2), g(-1), g(0), g(1), g(2))); run(g => Math.max(g(-2), g(-1), g(0), g(1), g(2)));      // (anything narrower than a ute's a lump, not the lie of the land)
    for (let k = 0; k < 4; k++) run(g => (g(-2) + 2 * g(-1) + 3 * g(0) + 2 * g(1) + g(2)) / 9);
    run(g => Math.min(level + 2, Math.max(level - 2.5, g(0)))); this.heard = null;
  }

  // ---------- the fine ground: from the line to the paddock, and whatever's graded ----------
  // pad: the paddock's own height at a spot. big: { x0, z0, cell }, its squares; the fine ground takes the place of whole ones
  build(pad, big) {
    const near = new Set(), N = this.n = big.cell / FINE, mark = (x, z, r) => { for (let j = Math.floor((z - r - big.z0) / big.cell); j <= Math.floor((z + r - big.z0) / big.cell); j++) for (let i = Math.floor((x - r - big.x0) / big.cell); i <= Math.floor((x + r - big.x0) / big.cell); i++) near.add(j * 65536 + i); };
    for (let s = 0; s < this.long; s += 2) mark(...this.point(s), REACH); for (const g of this.graded) for (const [x, z] of g.round(big.cell / 3)) mark(x, z, 1);
    this.near = [...near].map(k => [k % 65536, Math.floor(k / 65536)]); const I = this.near.map(k => k[0]), J = this.near.map(k => k[1]), a = Math.min(...I), b = Math.min(...J);
    const nx = this.nx = (Math.max(...I) - a + 1) * N + 1, nz = this.nz = (Math.max(...J) - b + 1) * N + 1; this.fx = big.x0 + a * big.cell; this.fz = big.z0 + b * big.cell; this.fx1 = this.fx + (nx - 1) * FINE; this.fz1 = this.fz + (nz - 1) * FINE;
    const H = this.fine = new Float32Array(nx * nz).fill(NaN), D = this.far = new Float32Array(nx * nz); this.first = this.near.map(([i, j]) => ((j - b) * nx + i - a) * N);
    // the line's height every metre, by the 8 m square, to average the near ones: one side of a gap in the yard and the other meet in the middle that way, with no step
    const marks = new Map(); for (let s = 0; s < this.h.length; s++) { const [x, z] = this.point(s + .5), k = Math.floor(x / 8) * 8192 + Math.floor(z / 8); if (!marks.has(k)) marks.set(k, []); marks.get(k).push([x, z, this.h[s]]); }
    const W = REACH + 4, edge = (x, z) => { let sum = 0, by = 0; for (let j = Math.floor((z - W) / 8); j <= Math.floor((z + W) / 8); j++) for (let i = Math.floor((x - W) / 8); i <= Math.floor((x + W) / 8); i++) for (const [a, b, h] of marks.get(i * 8192 + j) || []) { const q = (x - a) ** 2 + (z - b) ** 2; if (q > W * W) continue; const k = (1 - q / (W * W)) ** 2 / (q + .2) ** 2; sum += k * h; by += k; } return by ? sum / by : null; };
    for (const o of this.first) for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const k = o + j * nx + i; if (H[k] === H[k]) continue; const x = this.fx + (k % nx) * FINE, z = this.fz + Math.floor(k / nx) * FINE, d = this.out(x, z), base = pad(x, z), e = d < REACH ? edge(x, z) : null; D[k] = Math.max(-99, Math.min(99, d));
      H[k] = this.lie(x, z, e === null ? base : e + (base - e) * smooth(d / REACH));
    }
  }
  lie(x, z, y) { for (const g of this.graded) { const k = g.at(x, z); if (k > 0) y += (g.y(x, z) - y) * k; } return y; }
  // how high it is there. NaN: that's the paddock's business
  height(x, z) {
    if (!(x >= this.fx && x < this.fx1 && z >= this.fz && z < this.fz1)) return NaN;
    const a = (x - this.fx) / FINE, b = (z - this.fz) / FINE, i = Math.floor(a), j = Math.floor(b), H = this.fine, k = j * this.nx + i; return onSquare(H[k], H[k + this.nx], H[k + this.nx + 1], H[k + 1], a - i, b - j);
  }

  // the big squares there's no call for any more: [across, down] of each, the ones the fine ground does and the ones with nothing but yard in them
  spare(big) {
    const L = this.near.slice(), had = new Set(L.map(([i, j]) => j * 65536 + i)); const i0 = Math.floor((this.x0 - big.x0) / big.cell), j0 = Math.floor((this.z0 - big.z0) / big.cell);
    for (let j = j0; j <= j0 + this.d * R / big.cell + 1; j++) for (let i = i0; i <= i0 + this.w * R / big.cell + 1; i++) if (!had.has(j * 65536 + i) && this.inside(big.x0 + (i + .5) * big.cell, big.z0 + (j + .5) * big.cell)) L.push([i, j]);
    return L;
  }

  // ---------- the scan itself ----------
  // its points near the line, brought to the line's height, and what's under or beside anything that's been graded.
  // gone: 128 goes on the ones that are right over it (a triangle with three of those isn't wanted any more)
  grade(pos, gone) {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), c = this.code(x, z); let y = pos.getY(i), g = null, k = 0; for (const q of this.graded) if ((k = q.at(x, z)) > 0) { g = q; break; }
      if (g && g.over(x, z)) gone[i] |= 128; if (c < 2 && !g) continue;
      if (c >= 2) { const d = -this.out(x, z); if (d < EASE) { const h = this.height(x, z); if (h === h) y += (h + LIP - y) * (1 - smooth((d - FLAT) / (EASE - FLAT))); } }
      if (g) { const h = g.y(x, z); if (k >= 1 || y < h + .6) y += (h - y) * k; }      // (what's standing beside it doesn't get squashed)
      pos.setY(i, y);
    }
  }
  // The hem: the scan's last few metres again, for the paddock to be drawn over the top of, less and less the further in it goes, so there's no line to see where one stops and the
  // other starts. Called with each of the scan's triangles (pos: its points, a, b, c: which)
  sew(pos, a, b, c) {
    const d = [a, b, c].map(i => { const x = pos.getX(i), z = pos.getZ(i); return this.code(x, z) < 2 ? 99 : -this.out(x, z); }); if (Math.min(...d) > HEM) return;
    const H = this.hem ||= { p: [], d: [], i: [], of: null, at: null }; if (H.of !== pos) { H.of = pos; H.at = new Map(); }
    [a, b, c].forEach((i, k) => { let n = H.at.get(i); if (n === undefined) { n = H.d.length; H.at.set(i, n); H.p.push(pos.getX(i), pos.getY(i), pos.getZ(i)); H.d.push(Math.min(d[k], 20)); } H.i.push(n); });
  }
  hemmed() { const H = this.hem, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(H.p, 3)); g.setAttribute('hem', new THREE.Float32BufferAttribute(H.d, 1)); g.setIndex(H.i); this.hem = null; return pieces(g); }
  // the torn bits out past the line: is this one of them?
  cut(x, z) { const c = this.code(x, z); return c === 0 || c >= 3 && this.out(x, z) > .35; }

  // ---------- something to look at ----------
  // The fine ground as triangles, trimmed off just inside the line.
  mesh() {
    const { nx, n: N, fine: H, far: D } = this, at = new Map(), P = [], I = [], spot = k => { let n = at.get(k); if (n === undefined) { n = P.length / 3; at.set(k, n); P.push(this.fx + (k % nx) * FINE, H[k], this.fz + Math.floor(k / nx) * FINE); } return n; };
    for (const o of this.first) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = o + j * nx + i, q = [k, k + nx, k + nx + 1, k + 1], f = q.map(k => D[k] + UNDER); if (f.every(v => v <= 0)) continue;
      if (f.every(v => v > 0)) { const [a, b, c, d] = q.map(spot); I.push(a, b, d, b, c, d); continue; }
      const poly = []; for (let m = 0; m < 4; m++) { const n = (m + 1) % 4; if (f[m] > 0) poly.push(spot(q[m])); if (f[m] > 0 !== f[n] > 0) { const t = f[m] / (f[m] - f[n]), a = q[m], b = q[n], X = k => this.fx + (k % nx) * FINE, Z = k => this.fz + Math.floor(k / nx) * FINE; poly.push(P.length / 3); P.push(X(a) + (X(b) - X(a)) * t, H[a] + (H[b] - H[a]) * t, Z(a) + (Z(b) - Z(a)) * t); } }
      for (let m = 1; m + 1 < poly.length; m++) I.push(poly[0], poly[m], poly[m + 1]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return pieces(g);
  }
}
// The same triangles in a few lots, so the ones behind you needn't be drawn. They all use the one list of points
function pieces(g) {
  const P = g.attributes.position, I = g.index.array, by = new Map(), v = new THREE.Vector3(); for (let i = 0; i < I.length; i += 3) { const k = Math.floor(P.getX(I[i]) / 190) + ',' + Math.floor(P.getZ(I[i]) / 190); let L = by.get(k); if (!L) by.set(k, L = []); L.push(I[i], I[i + 1], I[i + 2]); }
  return [...by.values()].map(L => { const q = new THREE.BufferGeometry(), B = q.boundingBox = new THREE.Box3(); for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.setIndex(L); for (const i of L) B.expandByPoint(v.fromBufferAttribute(P, i)); q.boundingSphere = B.getBoundingSphere(new THREE.Sphere()); return q; });
}

/* The trees and bushes in the scan.

   A drone only gets to see the top of one, so they came out as torn shells: crowns hanging in mid air, trunks like mushrooms, hedges sliced off wherever the yard stops.
   They all get laid flat, which leaves a picture of each on the ground, and whole ones get planted in the same spots (yard-trim.mjs says where they are and how the ground goes
   underneath; buildYardTrees() and yardBushes() in index.html plant them). */
export class LaidFlat {
  constructor() {
    const b = atob(GROUND), y = this.y = new Float32Array(NX * NZ).fill(NaN), w = this.w = new Float32Array(NX * NZ); let row = 0;
    for (let p = 0; p < b.length;) { row += b.charCodeAt(p); let k = row * NX + b.charCodeAt(p + 1), n = b.charCodeAt(p + 2); p += 3; while (n--) y[k++] = b.charCodeAt(p++) / 40 - 2.5; }
    for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { let all = true; for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) if (y[b * NX + a] !== y[b * NX + a]) all = false; if (all) w[j * NX + i] = 1; }      // (it eases off round the outside)
  }
  // how much of what's there gets laid flat, 0 to 1, and this.g: how high the ground is
  at(x, z) {
    const a = (x - X0) / CELL - .5, b = (z - Z0) / CELL - .5, i = Math.floor(a), j = Math.floor(b); if (i < 0 || j < 0 || i > NX - 2 || j > NZ - 2) return 0;
    const k = j * NX + i, u = a - i, v = b - j, mix = A => (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + NX] * (1 - u) + A[k + NX + 1] * u) * v, w = mix(this.w); if (!w) return 0;
    this.g = mix(this.y); return Math.min(1, w * 1.7);
  }
  // is it part of something that's staying? (a wreck, a tank, the old house: see KEEP)
  kept(x, z, h) {
    for (const k of this.keep ||= KEEP.map(p => { const X = p.filter((v, i) => i % 2), Z = p.filter((v, i) => i && !(i % 2)); return { top: p[0], X, Z, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }; })) {
      if (h > k.top || x < k.x0 || x > k.x1 || z < k.z0 || z > k.z1) continue; let n = false; for (let i = 0, j = k.X.length - 1; i < k.X.length; j = i++) if (k.Z[i] > z !== k.Z[j] > z && x < k.X[i] + (k.X[j] - k.X[i]) * (z - k.Z[i]) / (k.Z[j] - k.Z[i])) n = !n; if (n) return true; }
    return false;
  }
  // some of the scan's points. The top of a tree ends up a whisker under the ground, so wherever the drone did get to see the ground below it, that's what shows.
  // (And the other way up: where all it saw was the shade under one, it made a hole of it)
  lay(pos) { for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), k = this.at(x, z); if (!k) continue; const y = pos.getY(i), h = y - this.g, a = Math.abs(h); if (a > .1 && !this.kept(x, z, h)) pos.setY(i, y + (this.g + Math.sign(h) * .1 * Math.exp((.1 - a) / .15) - Math.max(0, .012 * h) - y) * k); } }
  // a triangle in there that's face down or edge on now: the underneath of a tree, or the side of one
  under(a, b, c) { return (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z) < 1e-4 && this.at((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3) > .5 && !this.kept(a.x, a.z, 0) && !this.kept(b.x, b.z, 0) && !this.kept(c.x, c.z, 0); }
}
