// The machines, light enough to have half a dozen of them about at once.
//
// Close up a machine is what it's always been: a few hundred separate pieces, so doors open, booms lift and panels dent. Past the
// point where that can't be seen, all of it was still being drawn: the 9RX is 475 pieces and 190,000 triangles from right across the
// yard. So once the game's running each machine gets a light version of itself. A background worker (meshoptimizer) joins everything
// up, with each corner's paint written on the corner and which moving part it belongs to, and works out simpler versions, each with
// how far it strays from the real shape in metres. Whenever that comes out smaller than a pixel from where you're looking, the light
// one is drawn instead: three or four draws, with its wheels, booms and doors still going, because the graphics card moves them.
//
// Nothing else in the game can tell. The real machine is still there and still doing everything; it's only skipped while the picture's
// being drawn. Its nodes are looked over all the time, a few a frame: if anything's been dented, burnt, repainted, taken off or moved
// that wasn't known to move, the real one's drawn from then on, until it's been left alone for a bit and there's a new light one.
import * as THREE from 'three';

export const PARTS = 48;                    // moving parts a machine can have (each is three rows of numbers for the graphics card)
export const ERRS = [0.006, 0.02, 0.06, 0.2];     // how far the simpler versions can stray, in metres
export const FEW = 14;                      // with fewer pieces than this showing there's nothing to gain

/* ---------- the worker ----------
   In: every shape in the machine once, and a list of pieces: which shape, where it sits on its moving part, which part, which paint.
   Out: a set of corners each for the solid bits, thin sheets you see both sides of, the glass, and glass you see both sides of, with
   the triangles of each version one after the other, and another for each picture (stripes, numbers, plates). */
const WORKER = lib => `import { MeshoptSimplifier as S } from '${lib}';
const SHADE = 4;      // which way a panel faces can slip a quarter of the way round to square for every one of the metres above it's allowed to stray
const TOP = { Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 };
const read = (a, size) => { if (!a) return null; const { arr, has, step, off, norm, n } = a, k = norm ? 1 / (TOP[arr.constructor.name] || 1) : 1, out = new Float32Array(n * size);
  for (let i = 0, o = 0; i < n; i++) for (let j = 0; j < size; j++) out[o++] = j < has ? arr[i * step + off + j] * k : 1; return out; };
// how a piece's corners and the way they face go across to its part (turned over: mirrored, so its triangles run the other way round)
function across(m) {
  const [a, b, c, , d, e, f, , g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C, s = det < 0 ? -1 : 1;
  return { over: det < 0, n: [A * s, B * s, C * s, (c * h - b * i) * s, (a * i - c * g) * s, (b * g - a * h) * s, (b * f - c * e) * s, (c * d - a * f) * s, (a * e - b * d) * s] };
}
const b8 = x => x < 0 ? 0 : x > 1 ? 255 : Math.round(x * 255), s8 = x => Math.max(-127, Math.min(127, Math.round(x * 127)));
function soup(geos, pieces, paints, errs, clear) {
  let nv = 0, ni = 0; for (const p of pieces) { const g = geos[p.g]; nv += g.n; ni += g.idx ? g.idx.length : g.n; }
  if (!ni) return null;
  // corners in the same spot with the same paint are one, so the simplifier sees panels and not loose triangles. Each keeps the ways it faces.
  const size = 1 << Math.ceil(Math.log2(nv * 2 + 16)), mask = size - 1, table = new Int32Array(size).fill(-1), P = new Float32Array(nv * 3), Q = new Int32Array(nv * 3), own = new Uint16Array(nv), tint = new Uint32Array(nv);
  const head = new Int32Array(nv).fill(-1), next = new Int32Array(nv), N = new Float32Array(nv * 3), I = new Uint32Array(ni), groups = [], known = new Map(); let w = 0, nN = 0, t = 0;
  for (const p of pieces) {
    const g = geos[p.g], m = p.m, { over, n: c } = across(m), key = p.part + '|' + p.paint + '|' + p.flat + '|' + p.belt, at = new Uint32Array(g.n);
    let G = known.get(key); if (G === undefined) { known.set(key, G = groups.length); groups.push(p); }
    for (let i = 0; i < g.n; i++) {
      const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2], X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14];
      const a = Math.round(X * 4096), b = Math.round(Y * 4096), d = Math.round(Z * 4096), T = g.col ? (b8(g.col[i * 4 + 3]) << 24 | b8(g.col[i * 4]) << 16 | b8(g.col[i * 4 + 1]) << 8 | b8(g.col[i * 4 + 2])) >>> 0 : 0xffffffff;
      let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(d, 83492791) ^ Math.imul(G + 1, 2654435761) ^ T) & mask, v;
      for (;; h = (h + 1) & mask) { v = table[h]; if (v < 0) { v = table[h] = w++; P[v * 3] = X; P[v * 3 + 1] = Y; P[v * 3 + 2] = Z; Q[v * 3] = a; Q[v * 3 + 1] = b; Q[v * 3 + 2] = d; own[v] = G; tint[v] = T; break; }
        if (Q[v * 3] === a && Q[v * 3 + 1] === b && Q[v * 3 + 2] === d && own[v] === G && tint[v] === T) break; }
      at[i] = v; if (!g.nor || p.flat) continue;
      const nx = g.nor[i * 3], ny = g.nor[i * 3 + 1], nz = g.nor[i * 3 + 2]; let NX = c[0] * nx + c[3] * ny + c[6] * nz, NY = c[1] * nx + c[4] * ny + c[7] * nz, NZ = c[2] * nx + c[5] * ny + c[8] * nz; const L = Math.hypot(NX, NY, NZ); if (!(L > 1e-12)) continue; NX /= L; NY /= L; NZ /= L;
      let e = head[v], k = 0; for (; e >= 0; e = next[e], k++) if (N[e * 3] * NX + N[e * 3 + 1] * NY + N[e * 3 + 2] * NZ > .995) break;
      if (e < 0 && k < 8) { N[nN * 3] = NX; N[nN * 3 + 1] = NY; N[nN * 3 + 2] = NZ; next[nN] = head[v]; head[v] = nN++; }
    }
    for (let i = 0, n = g.idx ? g.idx.length : g.n; i < n; i += 3) { const a = at[g.idx ? g.idx[i] : i], b = at[g.idx ? g.idx[i + 1] : i + 1], d = at[g.idx ? g.idx[i + 2] : i + 2]; if (a === b || b === d || a === d) continue; I[t++] = a; I[t++] = over ? d : b; I[t++] = over ? b : d; }
  }
  // the simpler versions. (Track belts are only in the ones from further off: nearer than that the real ones are still drawn, going round.)
  // Each part's round its own middle, so a left wheel and a right one are in the same spot: they're spread out while it works, or it
  // takes them for one tangled thing.
  const pos = P.slice(0, w * 3), all = I.slice(0, t), belts = groups.some(g => g.belt), fixed = belts ? all.filter((v, i) => !groups[own[all[i - i % 3]]].belt) : all, lists = []; let last = Infinity;
  for (let v = 0; v < w; v++) { const g = groups[own[v]].part; pos[v * 3] += g % 4 * 40; pos[v * 3 + 1] += (g >> 2) % 4 * 40; pos[v * 3 + 2] += (g >> 4) * 40; }
  // Rails, stripes, grilles and bars: a bar thinner than it's allowed to stray is a line as far as it's concerned, and lines don't
  // show. So anything long that's come out with less than half of itself, and is still wide enough to see, is done again more gently.
  const up = new Uint32Array(w).map((_, i) => i), find = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, area = (ix, i) => { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; };
  for (let i = 0; i < t; i += 3) { up[find(I[i])] = find(I[i + 1]); up[find(I[i + 1])] = find(I[i + 2]); }
  const lump = new Int32Array(w).fill(-1), long = [], A0 = [], num = new Map(); for (let v = 0; v < w; v++) { const r = find(v); let q = num.get(r); if (q === undefined) { num.set(r, q = long.length); long.push([1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); A0.push(0); } lump[v] = q; const b = long[q]; for (let k = 0; k < 3; k++) { const x = P[v * 3 + k]; if (x < b[k]) b[k] = x; if (x > b[k + 3]) b[k + 3] = x; } }
  long.forEach((b, i) => { long[i] = Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]); }); for (let i = 0; i < t; i += 3) A0[lump[I[i]]] += area(I, i);
  const gone = (ix, E, only) => { const A = new Float32Array(A0.length), out = new Set(); for (let i = 0; i < ix.length; i += 3) A[lump[ix[i]]] += area(ix, i); for (let q = 0; q < A.length; q++) if ((!only || only.has(q)) && long[q] > 6 * E && A0[q] > E * long[q] && A[q] < A0[q] * .55) out.add(q); return out; }, keep = (ix, f) => ix.filter((v, i) => f(lump[ix[i - i % 3]]));
  // (which way it faces on average counts too, or the strips that keep a flat bonnet flat right up to its rounded edges would go)
  const face = new Float32Array(w * 3); for (let v = 0; v < w; v++) { let x = 0, y = 0, z = 0; for (let e = head[v]; e >= 0; e = next[e]) { x += N[e * 3]; y += N[e * 3 + 1]; z += N[e * 3 + 2]; } const l = Math.hypot(x, y, z) || 1; face[v * 3] = x / l; face[v * 3 + 1] = y / l; face[v * 3 + 2] = z / l; }
  const simple = (from, E) => { const k = E * SHADE; let [ix] = k ? S.simplifyWithAttributes(from, pos, 3, face, 3, [k, k, k], null, 0, E, ['ErrorAbsolute', 'Prune']) : S.simplify(from, pos, 3, 0, E, ['ErrorAbsolute', 'Prune']), lost = gone(ix, E); for (const e of [E * .3, E * .08]) { if (!lost.size) break; const some = keep(from, q => lost.has(q)), [ix2] = S.simplify(some, pos, 3, 0, e, ['ErrorAbsolute']), a = keep(ix, q => !lost.has(q)), b = new Uint32Array(a.length + ix2.length); b.set(a); b.set(ix2, a.length); ix = b; lost = gone(ix, E, lost); } return ix; };
  // (glass stays as it is till it's a long way off: how many panes you're looking through is how dark it is)
  errs.forEach((E, k) => { const from = k ? all : fixed; if (!from.length || clear && k === 1) return; const ix = clear && !k ? all : simple(from, E); if (lists.length && ix.length > last * .8 && !(belts && k === 1)) return; lists.push([ix, E, belts && k > 0]); last = ix.length; });
  // and out: a corner for every way it's used
  const op = [], on = [], oa = [], ob = [], oc = [], idx = [], levels = [], made = new Int32Array(w).fill(-1), older = []; let n = 0;
  const put = (v, x, y, z) => {
    for (let q = made[v]; q >= 0; q = older[q]) if (on[q * 4] * x + on[q * 4 + 1] * y + on[q * 4 + 2] * z > 126.2) return q;      // (near enough the same corner as one that's there already)
    older.push(made[v]); made[v] = n; const g = groups[own[v]], c = paints[g.paint], T = tint[v]; op.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); on.push(s8(x), s8(y), s8(z), 0);
    oa.push(b8(Math.sqrt(c[0] * (T >> 16 & 255) / 255)), b8(Math.sqrt(c[1] * (T >> 8 & 255) / 255)), b8(Math.sqrt(c[2] * (T & 255) / 255)), g.part + g.wet);
    const thin = clear ? (T >>> 24) / 255 : 1, old = c.length > 7; ob.push(b8(c[3]), b8(c[4]), b8(c[5]), b8(old ? c[6] : c[6] * thin)); if (old) oc.push(b8(c[7]), b8(c[8]), b8(c[9]), b8(c[10] * thin)); return n++; };
  // which way a corner faces: whichever way it used to that's nearest to square with what's left of the panel, or if there's nothing
  // like it, worked out from the panels round it that carry on from this one
  for (const [ix, err, belts] of lists) {
    const at = idx.length, F = new Float32Array(ix.length), first = new Uint32Array(w + 1);
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      F[i] = uy * vz - uz * vy; F[i + 1] = uz * vx - ux * vz; F[i + 2] = ux * vy - uy * vx; for (let k = 0; k < 3; k++) first[ix[i + k] + 1]++;
    }
    for (let v = 0; v < w; v++) first[v + 1] += first[v]; const fill = first.slice(), round = new Uint32Array(ix.length); for (let i = 0; i < ix.length; i++) round[fill[ix[i]]++] = i - i % 3;
    for (let i = 0; i < ix.length; i += 3) {
      const L = Math.hypot(F[i], F[i + 1], F[i + 2]); if (!(L > 1e-10)) continue; const x = F[i] / L, y = F[i + 1] / L, z = F[i + 2] / L;
      for (let k = 0; k < 3; k++) {
        const v = ix[i + k]; let best = -1, bd = .5; for (let e = head[v]; e >= 0; e = next[e]) { const d = N[e * 3] * x + N[e * 3 + 1] * y + N[e * 3 + 2] * z; if (d > bd) { bd = d; best = e; } }
        if (best >= 0) { idx.push(put(v, N[best * 3], N[best * 3 + 1], N[best * 3 + 2])); continue; }
        let X = 0, Y = 0, Z = 0; for (let j = first[v]; j < first[v + 1]; j++) { const f = round[j], l = Math.hypot(F[f], F[f + 1], F[f + 2]); if (l > 1e-10 && (F[f] * x + F[f + 1] * y + F[f + 2] * z) / l > .8) { X += F[f]; Y += F[f + 1]; Z += F[f + 2]; } }
        const l = Math.hypot(X, Y, Z) || 1; idx.push(put(v, X / l, Y / l, Z / l));
      }
    }
    levels.push({ at, n: idx.length - at, err, belts });
  }
  return n ? { pos: new Float32Array(op), nor: new Int8Array(on), a: new Uint8Array(oa), b: new Uint8Array(ob), c: oc.length ? new Uint8Array(oc) : null, idx: n > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), levels } : null;
}
function picture(geos, pieces) {
  let nv = 0; for (const p of pieces) nv += geos[p.g].idx ? geos[p.g].idx.length : geos[p.g].n; const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Float32Array(nv * 2), a = new Uint8Array(nv * 4).fill(255), tint = pieces.some(p => geos[p.g].col) ? new Uint8Array(nv * 4).fill(255) : null; let o = 0;
  for (const p of pieces) { const g = geos[p.g], m = p.m, { over, n: c } = across(m), n = g.idx ? g.idx.length : g.n;
    for (let i = 0; i < n; i++) { const j = over ? i - i % 3 + [0, 2, 1][i % 3] : i, v = g.idx ? g.idx[j] : j, x = g.pos[v * 3], y = g.pos[v * 3 + 1], z = g.pos[v * 3 + 2];
      pos[o * 3] = m[0] * x + m[4] * y + m[8] * z + m[12]; pos[o * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; pos[o * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      if (g.nor) { const nx = g.nor[v * 3], ny = g.nor[v * 3 + 1], nz = g.nor[v * 3 + 2], X = c[0] * nx + c[3] * ny + c[6] * nz, Y = c[1] * nx + c[4] * ny + c[7] * nz, Z = c[2] * nx + c[5] * ny + c[8] * nz, L = Math.hypot(X, Y, Z) || 1; nor[o * 4] = s8(X / L); nor[o * 4 + 1] = s8(Y / L); nor[o * 4 + 2] = s8(Z / L); }
      if (g.uv) { uv[o * 2] = g.uv[v * 2]; uv[o * 2 + 1] = g.uv[v * 2 + 1]; } if (g.col) for (let k = 0; k < 4; k++) tint[o * 4 + k] = b8(g.col[v * 4 + k]); a[o * 4 + 3] = p.part; o++; } }
  return tint ? { pos, nor, uv, a, tint } : { pos, nor, uv, a };
}
onmessage = async ({ data: J }) => {
  try {
    await S.ready; const t0 = performance.now(), geos = J.geos.map(g => ({ n: g.pos.n, pos: read(g.pos, 3), nor: read(g.nor, 3), col: read(g.col, 4), uv: read(g.uv, 2), idx: g.idx }));
    const of = k => J.pieces.filter(p => p.kind === k), out = { id: J.id, solid: soup(geos, of(0), J.paints, J.errs), sheet: soup(geos, of(1), J.paints, J.errs), glass: soup(geos, of(2), J.paints, J.errs, true), pane: soup(geos, of(3), J.paints, J.errs, true), pics: J.pics.map((_, i) => picture(geos, of(4 + i))) }, sets = [out.solid, out.sheet, out.glass, out.pane, ...out.pics].filter(Boolean);
    // how big each part is: the middle of its box and half its size
    const box = Array.from({ length: J.parts }, () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); for (const S of sets) for (let i = 0; i < S.pos.length; i += 3) { const b = box[S.a[i / 3 * 4 + 3] & 63]; for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], S.pos[i + k]); b[k + 3] = Math.max(b[k + 3], S.pos[i + k]); } }
    out.boxes = box.map(b => b[0] > b[3] ? null : [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2, (b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2]); out.ms = performance.now() - t0;
    postMessage(out, sets.flatMap(S => Object.values(S).filter(a => a && a.buffer).map(a => a.buffer)));
  } catch (e) { postMessage({ id: J.id, fail: String(e && e.message || e) }); }
};`;

/* ---------- paint ----------
   One paint for the lot: colour, how rough, how much like metal, how much of the sky it shows and how much it glows are all on the
   corners. The machines that were built by hand are in an older sort of paint, with a shine of its own colour, so theirs is too: the
   shine's colour and how tight it is, and the glow's colour. mParts is where each moving part is, in the machine's own space, as three
   rows. Which part a corner's on is the bottom six bits of mA.w, and the next one up says it goes darker in the rain: how much is mWet,
   the material's own colour, which the weather sees to. The top one says there's red dust on it, thicker nearer the ground: that's
   farm-paint.mjs's, how it comes out on average, and mDust is how much of it this machine's got. */
const HEAD = `attribute vec4 mA; uniform vec4 mParts[${PARTS * 3}];
vec3 mTo(vec4 p){ int i = (int(mA.w * 255.0 + 0.5) & 63) * 3; return vec3(dot(mParts[i], p), dot(mParts[i + 1], p), dot(mParts[i + 2], p)); }
`;
function moved(material, U, paint, old, dust = 0) {          // paint: read it off the corners too
  const was = Object.hasOwn(material, 'onBeforeCompile') ? material.onBeforeCompile : null, key = was ? material.customProgramCacheKey() : '';
  material.onBeforeCompile = function (sh, r) {
    was?.call(this, sh, r); sh.uniforms.mParts = U; if (paint) { sh.uniforms.mWet = { value: material.color }; sh.uniforms.mDust = { value: dust }; }
    sh.vertexShader = HEAD + (paint ? 'attribute vec4 mB; uniform vec3 mWet; uniform float mDust; varying vec3 mTint; varying vec4 mPaint;\n' : '') + (old ? 'attribute vec4 mC; varying vec4 mGlow;\n' : '') + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mTo(vec4(normal, 0.0)));').replace('#include <begin_vertex>', 'vec3 transformed = mTo(vec4(position, 1.0));' + (paint ? ' int mK = int(mA.w * 255.0 + 0.5); mTint = mA.rgb * mA.rgb; if ((mK & 64) != 0) mTint *= mWet; if (mK > 127) mTint = mix(mTint * mix(1.0, 0.905, mDust), vec3(0.285, 0.167, 0.086), mDust * 0.56 * ((1.0 - smoothstep(0.08, 2.5, (modelMatrix * vec4(transformed, 1.0)).y)) * 0.51 + 0.08)); mPaint = mB;' : '') + (old ? ' mGlow = mC;' : ''));
    if (old) sh.fragmentShader = 'varying vec3 mTint; varying vec4 mPaint; varying vec4 mGlow;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb = mTint;' + (paint === 'glass' ? ' diffuseColor.a = mGlow.w;' : '')).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += mGlow.rgb * mGlow.rgb;')
      .replace('#include <lights_phong_fragment>', '#include <lights_phong_fragment>\nmaterial.specularColor = mPaint.rgb * mPaint.rgb; material.specularShininess = max(1.0, mPaint.w * 255.0);')
      .replace('#include <opaque_fragment>', (paint === 'glass' ? '' : 'if (mGlow.w > 0.97) outgoingLight = diffuseColor.rgb;\n') + '#include <opaque_fragment>');
    else if (paint) sh.fragmentShader = 'varying vec3 mTint; varying vec4 mPaint;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb = mTint;' + (paint === 'glass' ? ' diffuseColor.a = mPaint.w;' : ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mPaint.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mPaint.y;')
      .replace('#include <emissivemap_fragment>', paint === 'glass' ? '' : 'totalEmissiveRadiance += diffuseColor.rgb * min(mPaint.w, 0.9) * 2.0;')
      .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replaceAll('envMapIntensity', '(envMapIntensity * mPaint.z * 2.0)'))
      .replace('#include <opaque_fragment>', (paint === 'glass' ? '' : 'if (mPaint.w > 0.97) outgoingLight = diffuseColor.rgb;\n') + '#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'machine ' + (old ? 'old ' : '') + (paint || '') + key; return material;
}

/* o: renderer, scene, camera, env (what the paint shines with), dry(material) → [its colour, how much sky it shows] when it isn't
   raining, lib (the simplifier's address), errs (other steps than ERRS), shadows (machines cast them), hold() (not now, something else
   is using the worker), target() (what the picture's drawn into), guest(node) (leave this one out of it), and to be told things:
   back(M) (it's gone back to the real one), dressed(paints) and gone(paint) */
export function createMachineLod(o) {
  const { renderer, scene, camera } = o, list = [], byName = new Map(), hid = new Set(), M4 = THREE.Matrix4, I4 = new M4(), _m = new M4(), _v = new THREE.Vector3(), _c = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), off = [], masks = [];
  const L = { list, hid, on: true, failed: '', ms: 0, built: 0, all: false, errs: o.errs || ERRS }; let worker = null, job = null, idle = 0, drawing = false, turn = 0;

  /* ---------- what there is to a machine ---------- */
  const guest = (M, n) => n.userData.noWreck || n.userData.light || n.isLight || n.isSprite || n.isLine || n.isPoints || n.isCamera || M.keep.has(n) || !!o.guest?.(n);      // people, dogs, lamps, bullet holes, whatever's riding along: always drawn as they are
  const bakes = n => n.isMesh && !n.isSkinnedMesh && n.geometry?.attributes.position && !Object.keys(n.geometry.morphAttributes).length && !Array.isArray(n.material) && !n.material.isShaderMaterial && n.material.side !== THREE.BackSide && n.frustumCulled !== false;
  const held = v => { const out = new Set(), seen = new Set(), look = (q, d) => { if (!q || typeof q !== 'object' || seen.has(q) || d > 4) return; seen.add(q); if (q.isObject3D) { out.add(q); return; } if (Array.isArray(q) || q instanceof Map || q instanceof Set) { for (const x of q.values()) look(x, d + 1); return; } const p = Object.getPrototypeOf(q); if (p === Object.prototype || p === null) for (const k in q) look(q[k], d + 1); };
    for (const k in v.model) if (!['nodes', 'root', 'glb'].includes(k)) look(v.model[k], 0); return out; };
  // moves: names of things that move, besides what the machine's own code holds on to (it finds out for itself if there's any more).
  // still: names of things that only ever turn on the spot, too small to see from any way off. keep: things that change their looks
  // all the time (flashing lights), asked for every time, because a model can turn up after the game's started
  function add(v, { moves = null, still = null, keep = () => [] } = {}) {
    const root = v.model.root, M = { v, root, body: v.model.body || v.model.tilt || null, name: v.name, known: moves, moves: new Set(), still, keeps: keep, keep: new Set(), few: 0, rec: [], light: null, stale: true, use: false, round: false, thin: false, wait: 0, tries: 0, at: 0, chain: [], guests: [], tops: [], own: [], hoses: [], fine: [], belts: [], fail: '' };
    list.push(M); byName.set(v.name, M); const plain = root.updateMatrixWorld;
    root.updateMatrixWorld = function (force) { if (drawing && M.use) place(M); else return plain.call(this, force); };
    return M;
  }
  const poseOf = n => n.matrixAutoUpdate ? [n.position.x, n.position.y, n.position.z, n.quaternion.x, n.quaternion.y, n.quaternion.z, n.quaternion.w, n.scale.x, n.scale.y, n.scale.z] : n.matrix.elements.slice();
  function samePose(n, a) {
    if (n.matrixAutoUpdate !== (a.length === 10)) return false; if (a.length === 16) { const e = n.matrix.elements; for (let i = 0; i < 16; i++) if (Math.abs(e[i] - a[i]) > 1e-6) return false; return true; }
    const p = n.position, q = n.quaternion, s = n.scale; return Math.abs(p.x - a[0]) < 1e-5 && Math.abs(p.y - a[1]) < 1e-5 && Math.abs(p.z - a[2]) < 1e-5 && Math.abs(q.x - a[3]) < 1e-5 && Math.abs(q.y - a[4]) < 1e-5 && Math.abs(q.z - a[5]) < 1e-5 && Math.abs(q.w - a[6]) < 1e-5 && Math.abs(s.x - a[7]) < 1e-5 && Math.abs(s.y - a[8]) < 1e-5 && Math.abs(s.z - a[9]) < 1e-5;
  }
  const kids = (M, n) => { let k = 0; for (const c of n.children) if (!guest(M, c)) k++; return k; };
  // is this node how it was when the light one was made? 0 yes, 1 it's only moved, 2 no
  function changed(M, r) {
    const n = r.n; if (n.parent !== r.up || n.visible !== r.vis || n.material !== r.mat || n.geometry !== r.geo || r.geo && r.geo.attributes.position?.version !== r.ver) return 2;
    if (n.children.length !== r.len) { if (kids(M, n) !== r.kids) return 2; r.len = n.children.length; M.shuffled = true; }      // (somebody's got on or off it)
    return r.moves || samePose(n, r.pose) ? 0 : 1;
  }
  function same(M, from = 0, many = M.rec.length) {
    let ok = true; for (let i = 0; i < many; i++) { const r = M.rec[(from + i) % M.rec.length], k = changed(M, r); if (!k) continue; ok = false; if (k === 1) { M.moves.add(r.n); M.learnt = (M.learnt || 0) + 1; } if (many < M.rec.length) break; } return ok;
  }

  /* ---------- a new light one ----------
     Everything that's showing is copied out a bit at a time (a phone has the game to run as well) and sent off. */
  // Bits on bones are drawn as they are. A hose or a cable's too thin to see from any way off, so then it's left out. (The old John Deere's
  // whole body is on bones, and you'd notice that.)
  const slight = ({ geometry: g }) => { const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count; let area = 0; for (let i = 0; i + 2 < n; i += 3) { _v.fromBufferAttribute(p, ix ? ix.getX(i) : i); _c.fromBufferAttribute(p, ix ? ix.getX(i + 1) : i + 1).sub(_v); area += _w.fromBufferAttribute(p, ix ? ix.getX(i + 2) : i + 2).sub(_v).cross(_c).length() / 2; } if (!g.boundingBox) g.computeBoundingBox(); return area < 1.5 * g.boundingBox.getSize(_v).length(); };
  // how many pieces it's showing (it stops counting once there's enough of them)
  const showing = (M, n = M.root) => { let k = bakes(n) || n.isInstancedMesh && !Array.isArray(n.material) ? 1 : 0; for (const c of n.children) { if (k >= FEW) break; if (c.visible && !guest(M, c)) k += showing(M, c); } return k; };
  function* collect(M) {
    M.keep = new Set(M.keeps().filter(Boolean)); M.few = 0;
    const J = { id: M.name, geos: [], pieces: [], paints: [], pics: [], errs: L.errs, parts: 0 }, rec = [], parts = [M.root], partOf = new Map([[M.root, 0]]), gids = new Map(), pids = new Map(), cans = [], pmats = [], baked = new Set(), belts = [], hoses = [], move = [], moves = held(M.v); let left = 24;
    for (const n of M.moves) moves.add(n);
    const attr = (g, k) => { const a = g.attributes[k]; if (!a) return null; const I = a.isInterleavedBufferAttribute, arr = (I ? a.data.array : a.array).slice(); move.push(arr.buffer); return { arr, has: a.itemSize, step: I ? a.data.stride : a.itemSize, off: I ? a.offset : 0, norm: a.normalized, n: a.count }; };
    const shape = (g, uv, col) => { const key = g.uuid + (uv ? 'u' : '') + (col ? 'c' : ''); let id = gids.get(key); if (id === undefined) { const idx = g.index ? Uint32Array.from(g.index.array) : null; if (idx) move.push(idx.buffer); gids.set(key, id = J.geos.length); J.geos.push({ pos: attr(g, 'position'), nor: attr(g, 'normal'), uv: uv ? attr(g, 'uv') : null, col: col ? attr(g, 'color') : null, idx }); left -= g.attributes.position.count / 3000; } return id; };
    const paint = (m, clear) => { let id = pids.get(m); if (id === undefined) { pids.set(m, id = cans.length); cans.push({ m, clear, n: 0 }); } cans[id].n++; return id; };
    // (as seven numbers, or eleven in the older sort)
    const mix = ({ m, clear }, old) => { const [c, sky] = o.dry(m), basic = m.isMeshBasicMaterial, std = m.isMeshStandardMaterial, e = m.emissive, k = m.emissiveIntensity ?? 1, tight = std ? 2 / Math.max(.02, m.roughness ** 4) - 2 : m.shininess ?? 0, s = m.specular, last = clear ? m.opacity : basic ? 1 : 0;
      if (old) return [c.r, c.g, c.b, Math.sqrt(s ? s.r : std ? .04 : 0), Math.sqrt(s ? s.g : std ? .04 : 0), Math.sqrt(s ? s.b : std ? .04 : 0), tight / 255, Math.sqrt(e ? e.r * k : 0), Math.sqrt(e ? e.g * k : 0), Math.sqrt(e ? e.b * k : 0), last];
      return [c.r, c.g, c.b, std ? m.roughness : tight ? (2 / (tight + 2)) ** .25 : 1, std ? m.metalness : 0, m.envMap ? sky / 2 : 0, last || (e ? Math.min(.9, (e.r + e.g + e.b) * k / Math.max(.02, c.r + c.g + c.b) / 2) : 0)]; };
    const stack = [[M.root, 0, new M4(), true]];
    while (stack.length) {
      const [n, part0, mat0, seen] = stack.pop(), dozy = !!M.still && M.still.test(n.name), mv = n !== M.root && !dozy && (moves.has(n) || !!M.known && M.known.test(n.name));
      rec.push({ n, up: n.parent, vis: n.visible, mat: n.material, geo: n.geometry, ver: n.geometry?.attributes.position?.version, len: n.children.length, kids: kids(M, n), pose: poseOf(n), moves: mv || dozy || n.isBone || n === M.root || n === M.body });
      if (n.matrixAutoUpdate) n.updateMatrix(); let part = part0, mat = mat0; const vis = n === M.root || seen && n.visible;
      if (mv || n === M.body) { if (vis) { partOf.set(n, part = parts.length); parts.push(n); mat = new M4(); } } else if (n !== M.root) mat = new M4().multiplyMatrices(mat0, n.matrix);
      if (vis && n.isMesh) {
        if (n.isSkinnedMesh) hoses.push(n);
        else if (bakes(n) || n.isInstancedMesh && !Array.isArray(n.material)) {
          const m = n.material, g = n.geometry, pic = !!m.map && !!g.attributes.uv, clear = m.transparent && (m.opacity < .995 || !m.depthWrite), col = m.vertexColors && !!g.attributes.color; let kind = (clear ? 2 : 0) + (m.side === THREE.DoubleSide ? 1 : 0);
          if (pic) { let k = pmats.indexOf(m); if (k < 0) { k = pmats.length; pmats.push(m); J.pics.push(0); } kind = 4 + k; }
          const id = shape(g, pic, col), base = { g: id, part, paint: pic ? 0 : paint(m, clear), kind, flat: m.flatShading ? 1 : 0, belt: 0, wet: (m.userData.wet ? 64 : 0) + (m.userData.dust ? 128 : 0) };
          if (n.isInstancedMesh) { belts.push(n); for (let k = 0; k < n.count; k++) { n.getMatrixAt(k, _m); J.pieces.push({ ...base, belt: 1, m: Float32Array.from(new M4().multiplyMatrices(mat, _m).elements) }); } } else { J.pieces.push({ ...base, m: Float32Array.from(mat.elements) }); baked.add(n); }
          left--;
        } else hoses.push(n);
      }
      for (let k = n.children.length; k-- > 0;) if (!guest(M, n.children[k])) stack.push([n.children[k], part, mat, vis]);
      if (left <= 0) { left = 24; yield; }
    }
    // (parts with nothing on them don't need a place of their own)
    const used = new Set(J.pieces.map(p => p.part)), to = new Map(); used.add(0); let n = 0; parts.forEach((q, i) => { if (used.has(i)) to.set(i, n++); }); for (const p of J.pieces) p.part = to.get(p.part); J.parts = n;
    if (n > PARTS) { if (M.moves.size) { M.moves.clear(); return 'later'; } M.fail = n + ' moving parts'; return null; }      // (too many: forget the ones it's found out about, and whichever of them's still at it will turn up again)
    if (baked.size + belts.length < FEW) { M.few = 5; M.fail = 'only ' + (baked.size + belts.length) + ' pieces'; return null; }
    const most = clear => cans.reduce((s, c) => s + (!c.clear === clear ? 0 : c.m.isMeshStandardMaterial ? c.n : -c.n), 0) > 0, old = !most(false), oldGlass = !most(true); J.paints = cans.map(c => mix(c, c.clear ? oldGlass : old));      // (burnt out, it's all the older sort but the windows)
    return { old, oldGlass, wet: cans.some(c => c.m.userData.wet) ? 1 : 0, dust: Math.max(0, ...cans.map(c => c.m.userData.dust || 0)), fine: hoses.filter(slight), J, move, rec, parts: parts.filter((_, i) => used.has(i)), pmats, baked, belts, hoses, held: [...moves] };
  }
  function send(K, M) {
    if (!worker) {
      const url = URL.createObjectURL(new Blob([WORKER(o.lib)], { type: 'text/javascript' })); worker = new Worker(url, { type: 'module' }); URL.revokeObjectURL(url);
      worker.onmessage = ({ data }) => { const j = job; job = null; if (!j || j.M.name !== data.id) return; if (data.fail) { j.M.fail = data.fail; return; } L.ms += data.ms; try { dress(j.M, j.K, data); } catch (e) { if (renderer.getContext().isContextLost()) j.M.stale = true; else j.M.fail = String(e && e.message || e); } };
      worker.onerror = e => { e.preventDefault?.(); L.failed = (e && e.message) || 'worker error'; job = null; quit(); };
    }
    worker.postMessage(K.J, [...new Set(K.move)]); K.J = null;
  }
  const quit = () => { try { worker?.terminate(); } catch (_) {} worker = null; };
  function strip(M) { const G = M.light; if (!G) return; M.light = null; M.use = false; for (const n of M.tops) hid.delete(n); G.group.removeFromParent(); for (const m of G.group.children) { m.geometry.dispose(); o.gone?.(m.material); m.material.dispose(); m.customDepthMaterial?.dispose(); } }
  function dress(M, K, R) {
    strip(M); const U = { value: new Float32Array(PARTS * 12) }, group = new THREE.Group(), ball = new THREE.Sphere(), sets = []; for (let i = 0; i < PARTS; i++) U.value[i * 12] = U.value[i * 12 + 5] = U.value[i * 12 + 10] = 1;
    group.name = 'lightMachine'; group.userData = { light: true, noWreck: true, nodent: true, noMap: true }; group.matrixAutoUpdate = false; group.visible = false;
    const mesh = (S, mat, paint) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(S.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(S.nor, 4, true)); g.setAttribute('mA', new THREE.BufferAttribute(S.a, 4, true)); for (const [q, k] of [['b', 'mB'], ['c', 'mC']]) if (S[q]) g.setAttribute(k, new THREE.BufferAttribute(S[q], 4, true)); if (S.uv) g.setAttribute('uv', new THREE.BufferAttribute(S.uv, 2)); if (S.tint) g.setAttribute('color', new THREE.BufferAttribute(S.tint, 4, true)); if (S.idx) g.setIndex(new THREE.BufferAttribute(S.idx, 1));
      g.boundingSphere = ball; const m = new THREE.Mesh(g, moved(mat, U, paint, paint && (paint === 'glass' ? K.oldGlass : K.old), K.dust)); m.name = 'lightMachine'; m.userData = { light: true, noWreck: true, nodent: true }; m.matrixAutoUpdate = false; m.raycast = () => {}; if (S.levels) { sets.push({ g, levels: S.levels, p: 0 }); g.setDrawRange(S.levels[0].at, S.levels[0].n); }
      if (o.shadows && !mat.transparent) { m.castShadow = m.receiveShadow = true; m.customDepthMaterial = moved(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mat.map || null, alphaTest: mat.alphaTest }), U); } group.add(m); return m; };
    const can = (q, old = K.old) => { const m = old ? new THREE.MeshPhongMaterial(q) : new THREE.MeshStandardMaterial({ envMap: o.env, envMapIntensity: 1, ...q }); m.userData.wet = K.wet; return m; };
    for (const [S, side] of [[R.solid, THREE.FrontSide], [R.sheet, THREE.DoubleSide]]) if (S) mesh(S, can({ side }), 'paint');
    R.pics.forEach((S, i) => { const src = K.pmats[i], m = src.clone(), [c, sky] = o.dry(src); if (Object.hasOwn(src, 'onBeforeCompile')) { m.onBeforeCompile = src.onBeforeCompile; m.customProgramCacheKey = src.customProgramCacheKey; } m.color.copy(c); if (m.envMap) m.envMapIntensity = sky; if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true; mesh(S, m); });
    for (const [S, side] of [[R.glass, THREE.FrontSide], [R.pane, THREE.DoubleSide]]) if (S) { const m = can({ transparent: true, depthWrite: false, side }, K.oldGlass); m.forceSinglePass = true; mesh(S, m, 'glass'); }
    M.light = { group, U, ball, sets, boxes: R.boxes, box: new Float64Array(6), parts: K.parts, tris: L.errs.map(e => sets.reduce((s, { levels: l }) => s + (l.findLast(q => q.err <= e) || l[0]).n / 3, 0)) }; M.rec = K.rec; M.baked = K.baked; M.belts = K.belts; M.hoses = K.hoses; M.fine = K.fine; M.held = K.held; M.stale = false; M.fail = ''; M.at = 0; M.root.add(group); sort(M); place(M);
    if (!same(M)) M.stale = true;      // (something's happened to it while that was being worked out)
    L.built++; o.dressed?.(group.children.map(m => m.material)); const t = renderer.getRenderTarget(); renderer.setRenderTarget(o.target?.() || null); renderer.compile(group, camera, scene); renderer.setRenderTarget(t);
  }
  // Which bits to leave out while the light one's on: the biggest branches that nobody and nothing that's still drawn is on. And which
  // nodes still have to be put in their places every frame: the moving parts, and whatever anybody's sitting on.
  function sort(M) {
    const G = M.light, need = new Set([...G.parts, ...M.held]), tops = [], own = [], guests = []; M.count = M.body ? M.body.children.length : 0; M.count2 = M.root.children.length;
    const real = new Set([...M.belts, ...M.hoses]); for (const h of M.hoses) if (h.skeleton) for (const b of h.skeleton.bones) need.add(b);
    const walk = n => { if (n === G.group) return true; const g = guest(M, n); if (g || real.has(n)) { guests.push(n); for (let p = n.parent; p && p !== M.root; p = p.parent) need.add(p); if (g) return false; }
      const out = []; let clear = !real.has(n); for (const c of n.children) { if (c === G.group) continue; if (walk(c)) out.push(c); else clear = false; } if (clear && n !== M.root && n !== M.body) return true; tops.push(...out); if (M.baked.has(n)) own.push(n); return false; };
    walk(M.root); for (const n of M.tops) hid.delete(n); M.tops = tops; M.own = own; M.guests = guests; if (M.use) for (const n of tops) hid.add(n);
    for (const p of [...need]) for (let q = p.parent; q && q !== M.root; q = q.parent) need.add(q);
    const chain = [], slot = new Map(), down = (n, up) => { let c = up; if (n === M.root || need.has(n)) { c = { n, up, rel: new M4(), part: G.parts.indexOf(n) }; chain.push(c); slot.set(n, c); } for (const k of n.children) if (need.has(k)) down(k, c); }; down(M.root, null); M.chain = chain;
  }
  // put the moving parts where they are now
  function place(M) {
    const G = M.light, R = M.root, V = G.U.value, B = G.ball, bs = G.boxes; if (R.matrixAutoUpdate) R.updateMatrix(); if (R.parent) R.matrixWorld.multiplyMatrices(R.parent.matrixWorld, R.matrix); else R.matrixWorld.copy(R.matrix);
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (const c of M.chain) {
      const n = c.n; if (n !== R) { if (n.matrixAutoUpdate) n.updateMatrix(); n.matrixWorld.multiplyMatrices(n.parent.matrixWorld, n.matrix); c.rel.multiplyMatrices(c.up.rel, n.matrix); } if (c.part < 0) continue;
      const e = c.rel.elements, i = c.part * 12; for (let r = 0; r < 3; r++) { V[i + r * 4] = e[r]; V[i + r * 4 + 1] = e[4 + r]; V[i + r * 4 + 2] = e[8 + r]; V[i + r * 4 + 3] = e[12 + r]; }
      const b = bs[c.part]; if (!b) continue; _v.set(b[0], b[1], b[2]).applyMatrix4(c.rel); const h = r => Math.abs(e[r]) * b[3] + Math.abs(e[4 + r]) * b[4] + Math.abs(e[8 + r]) * b[5], hx = h(0), hy = h(1), hz = h(2); x0 = Math.min(x0, _v.x - hx); y0 = Math.min(y0, _v.y - hy); z0 = Math.min(z0, _v.z - hz); x1 = Math.max(x1, _v.x + hx); y1 = Math.max(y1, _v.y + hy); z1 = Math.max(z1, _v.z + hz);
    }
    const O = G.box; O[0] = x0; O[1] = y0; O[2] = z0; O[3] = x1; O[4] = y1; O[5] = z1;
    B.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); B.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2;
    for (const g of M.guests) if (g.visible) g.updateMatrixWorld(true);
    G.group.matrixWorld.copy(R.matrixWorld); for (const m of G.group.children) m.matrixWorld.copy(R.matrixWorld);
  }

  /* ---------- getting the real ones ready ----------
     The first time a real machine's drawn, a few hundred shapes go across to the graphics card, and the picture stops while they do.
     So as you come up on one they're sent over a few at a time first, by drawing them where nobody can see. */
  const back = new THREE.Scene(), eye = new THREE.OrthographicCamera(), speck = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), plain = new THREE.MeshBasicMaterial({ colorWrite: false, depthTest: false, depthWrite: false }), sent = new WeakSet(), stand = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.BufferGeometry(), plain); m.frustumCulled = false; m.matrixAutoUpdate = false; m.matrix.makeScale(0, 0, 0); m.matrixWorld.copy(m.matrix); back.add(m); return m; });
  back.matrixWorldAutoUpdate = false;
  function warm(M) {
    let k = 0; const S = M.rec; for (M.sent ??= 0; M.sent < S.length && k < stand.length; M.sent++) { const n = S[M.sent].n; if (!n.isMesh || n.isInstancedMesh || !n.geometry || sent.has(n.geometry)) continue; sent.add(n.geometry); stand[k].geometry = n.geometry; stand[k++].visible = true; } if (!k) return false;
    for (let i = k; i < stand.length; i++) stand[i].visible = false; const t = renderer.getRenderTarget(), s = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(speck); renderer.render(back, eye); renderer.setRenderTarget(t); renderer.shadowMap.autoUpdate = s; for (const m of stand) m.geometry = plainGeo; return true;
  }
  const plainGeo = new THREE.BufferGeometry(); plainGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); for (const m of stand) m.geometry = plainGeo;

  /* ---------- every frame ---------- */
  // how far the camera is from the outside of it (a header or a boom sticks out a long way from the middle)
  const away = M => { const R = M.root, O = M.light?.box; if (!O) return _c.distanceTo(R.position) - 4; _v.copy(_c).sub(R.position).applyQuaternion(_q.copy(R.quaternion).invert()); return Math.hypot(Math.max(O[0] - _v.x, 0, _v.x - O[3]), Math.max(O[1] - _v.y, 0, _v.y - O[4]), Math.max(O[2] - _v.z, 0, _v.z - O[5])); };
  // k: metres away that a metre has to be to come out smaller than a pixel
  function step(k, dt) {
    if (L.failed && !list.some(M => M.light)) return; _c.setFromMatrixPosition(camera.matrixWorld); let near = null, nd = 1e9;
    for (const M of list) {
      const R = M.root, G = M.light, seen = R.visible && R.parent === scene, d = seen ? away(M) : 1e9, far = d > L.errs[0] * k * (M.use ? .92 : 1); M.d = d;
      if (G) { G.ready ||= renderer.info.programs.every(p => p.isReady()); }
      let use = L.on && seen && far && !!G && G.ready && !M.stale;
      if (use) { const n = M.use && !L.all ? Math.min(M.rec.length, 60) : M.rec.length; if (!same(M, M.use ? M.at : 0, n)) { use = false; M.stale = true; M.wait = 1; if (n < M.rec.length) same(M); } M.at = (M.at + n) % M.rec.length; }
      if (use && (M.shuffled || M.root.children.length !== M.count2 || M.body && M.body.children.length !== M.count)) { M.shuffled = false; sort(M); }
      if (use !== M.use) { M.use = use; for (const n of M.tops) use ? hid.add(n) : hid.delete(n); if (!use) o.back?.(M); }
      if (use) { M.round = false; for (const s of G.sets) { let p = 0; const l = s.levels; for (let i = l.length - 1; i > 0; i--) if (l[i].err * k < d) { p = i; break; } if (p !== s.p) { s.p = p; s.g.setDrawRange(l[p].at, l[p].n); } M.round ||= l[p].belts; } M.thin = d > L.errs[0] * k * 2.6; }
      if (M.few && seen && (M.few -= dt) <= 0) { M.few = 5; if (showing(M) >= FEW) { M.few = M.wait = 0; M.fail = ''; } }      // (its model was still on its way when it was tried)
      if (M.wait > 0) M.wait -= dt; if (M.tries > 0) M.tries = Math.max(0, M.tries - dt / 20); if (L.on && seen && M.stale && !M.fail && M.wait <= 0 && !(job && job.M === M)) { const w = d - (G ? 0 : 1e4); if (w < nd) { nd = w; near = M; } }
      if (G && !use && seen) M.sent = 1e9; else if (use && d < L.errs[0] * k + 24 && !(M.sent >= M.rec.length) && !warmed) warmed = warm(M);
    }
    warmed = false;
    if (!job && near && !L.failed && nd < 480 && !o.hold?.()) { near.tries++; near.wait = Math.min(60, 1.5 * near.tries); job = { M: near, run: collect(near) }; idle = 0; }
    if (job?.run) { const t0 = performance.now(); do { const s = job.run.next(); if (s.done) { job.run = null; if (s.value === 'later') job = null; else if (!s.value) { job.M.fail ||= 'nothing to it'; job = null; } else { job.K = s.value; try { send(job.K, job.M); } catch (e) { L.failed = String(e && e.message || e); job = null; } } break; } } while (performance.now() - t0 < 1.5); }
    else if (!job && worker && (idle += dt) > 8) quit();
  }
  let warmed = false;
  // round the drawing of the picture: the light ones on, the bits they stand for off, and everything back how it was after
  function begin() {
    if (drawing) return; drawing = true;
    for (const M of list) if (M.use) { for (const n of M.tops) if (n.visible) { n.visible = false; off.push(n); } for (const n of M.own) { masks.push(n, n.layers.mask); n.layers.mask = 0; } if (M.round) for (const n of M.belts) if (n.visible) { n.visible = false; off.push(n); } if (M.thin) for (const n of M.fine) if (n.visible) { n.visible = false; off.push(n); } M.light.group.visible = true; }
  }
  function end() {
    if (!drawing) return; drawing = false; for (const n of off) n.visible = true; off.length = 0; for (let i = 0; i < masks.length; i += 2) masks[i].layers.mask = masks[i + 1]; masks.length = 0; for (const M of list) if (M.light) M.light.group.visible = false;
  }
  // it's had new paint (told, because the paint's the same paint with another colour)
  const stale = name => { const M = byName.get(name); if (M) { M.stale = true; M.wait = .3; } };
  const busy = () => !!job || list.some(M => M.stale && !M.fail && M.root.visible && M.root.parent === scene && M.d < 480);      // (is there still one to be made?)
  return Object.assign(L, { add, step, begin, end, stale, same, busy, showing, get: n => byName.get(n), quit });
}
