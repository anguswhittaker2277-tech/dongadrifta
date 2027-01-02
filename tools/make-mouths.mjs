// Mouths that open. The people's bodies (people-v1.bin) come with the inside of a mouth, but nothing that says what moves when they talk.
// This works it out and puts it in the same file, two small numbers a point:
//   jaw     how far that point goes with the jaw (the chin and the bottom lip all the way, the top lip not at all, the cheeks in between)
//   inside  0 on the face, half way in the mouth, and all the way for the row of points just behind the top lip, which are its teeth
// Run it again and it replaces what it put there last time:  node tools/make-mouths.mjs
import fs from 'node:fs';
const url = new URL('../people-v1.bin', import.meta.url), file = fs.readFileSync(url), T = { i16: Int16Array, i8: Int8Array, u8: Uint8Array, u16: Uint16Array };
const ab = file.buffer.slice(file.byteOffset, file.byteOffset + file.length), n = new DataView(ab).getUint32(4, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 8, n))), A = {};
let off = 8 + n; for (const [nm, ty, cnt] of meta.arrays) { A[nm] = new T[ty](ab, off, cnt); off += cnt * T[ty].BYTES_PER_ELEMENT; off = (off + 3) & ~3; }
const P = A.pos_m, N = P.length / 3, X = i => P[i * 3] * meta.q, Y = i => P[i * 3 + 1] * meta.q, Z = i => P[i * 3 + 2] * meta.q;

// who's joined to who, round the face. (Points in the same place are the same point: the two sides of a fold in the paint)
const at = new Map(), one = new Int32Array(N); for (let i = 0; i < N; i++) { const k = P[i * 3] + ',' + P[i * 3 + 1] + ',' + P[i * 3 + 2]; if (!at.has(k)) at.set(k, i); one[i] = at.get(k); }
const face = i => Y(i) > 1.56 && Z(i) > -.02, J = new Map(), join = (a, b) => { if (!J.has(a)) J.set(a, new Set()); J.get(a).add(b); };
for (let t = 0; t < A.index.length; t += 3) { const q = [0, 1, 2].map(k => one[A.index[t + k]]); if (q.every(face)) for (let k = 0; k < 3; k++) { join(q[k], q[(k + 1) % 3]); join(q[(k + 1) % 3], q[k]); } }
const dist = (a, b) => Math.hypot(X(a) - X(b), Y(a) - Y(b), Z(a) - Z(b)), near = (x, y, z) => { let b = -1, d = 1; for (const i of J.keys()) { const e = Math.hypot(X(i) - x, Y(i) - y, Z(i) - z); if (e < d) { d = e; b = i; } } return b; };

// how far it is over the skin from a point (the lips touch, but it's a long way round from one to the other)
function walk(from) { const D = new Map([[from, 0]]), Q = [[0, from]]; while (Q.length) { let m = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[m][0]) m = i; const [d, a] = Q.splice(m, 1)[0]; if (d > D.get(a)) continue; for (const b of J.get(a)) { const e = d + dist(a, b); if (e < .16 && e < (D.get(b) ?? 9)) { D.set(b, e); Q.push([e, b]); } } } return D; }
const LIP = 1.7211, up = walk(near(0, 1.7291, .1788)), down = walk(near(0, 1.7117, .1746)), low = i => (down.get(i) ?? 9) < (up.get(i) ?? 9);
// in the mouth: on the far side of the line where the lips touch. Painted in from a point in the middle of it, and the lips' edge stops it
const edge = i => A.a0[i * 4 + 1] > 200 && A.a0[i * 4] < 60, lips = i => A.a0[i * 4 + 1] > 40, IN = new Set(), Q = [near(0, 1.7637, .1373)]; while (Q.length) { const a = Q.pop(); if (IN.has(a)) continue; IN.add(a); for (const b of J.get(a)) if (!lips(b) && !IN.has(b)) Q.push(b); }
if (IN.size > 900 || IN.size < 60) throw new Error('that isn’t a mouth: ' + IN.size);

// the jaw: all of it, none of it, and evenly in between for the rest
const W = new Map(), set = new Set(); for (const i of J.keys()) { const x = Math.abs(X(i)), y = Y(i), z = Z(i), D = low(i); let w = -1;
  if (IN.has(i)) w = D ? 1 : 0; else if (lips(i)) { if (x < .017) w = D ? 1 : 0; }
  else if (y > 1.742 || z < .015 || y < 1.615 || (y < 1.665 && z < .075)) w = 0;
  else if (D && x < .034 && y < 1.703 && y > 1.668 && z > .105) w = 1;
  else if (!D && x < .02 && y > LIP) w = 0;
  W.set(i, w < 0 ? .4 : w); if (w >= 0) set.add(i); }
for (let k = 0; k < 900; k++) for (const [i, B] of J) { if (set.has(i)) continue; let s = 0; for (const b of B) s += W.get(b); W.set(i, s / B.size); }

// the teeth: the first row behind the top lip, and its edge
const teeth = i => IN.has(i) && !low(i) && Math.abs(X(i)) < .0185 && Y(i) < 1.7295 && Z(i) > .145, inner = i => lips(i) && !low(i) && A.a0[i * 4] < 60 && [...J.get(i)].some(b => teeth(b));
const jaw = new Uint8Array(N * 2); let c = [0, 0, 0]; for (let i = 0; i < N; i++) { const o = one[i]; if (!W.has(o)) continue; jaw[i * 2] = Math.round(W.get(o) * 255); const t = teeth(o) || inner(o); jaw[i * 2 + 1] = t ? 255 : IN.has(o) ? 128 : 0; if (jaw[i * 2]) c[0]++; if (IN.has(o)) c[1]++; if (t) c[2]++; }
console.log('points that go with the jaw', c[0], '· in the mouth', c[1], '· teeth', c[2]);

// back in the file, after everything else
const arrays = meta.arrays.filter(a => a[0] !== 'jaw'); A.jaw = jaw; arrays.push(['jaw', 'u8', jaw.length]); meta.arrays = arrays;
let head = Buffer.from(JSON.stringify(meta)); while ((8 + head.length) % 4) head = Buffer.concat([head, Buffer.from(' ')]); const out = [Buffer.from(ab.slice(0, 4)), Buffer.alloc(4), head]; out[1].writeUInt32LE(head.length);
for (const [nm] of arrays) { const a = A[nm], b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4; out.push(b); if (pad) out.push(Buffer.alloc(pad)); }
fs.writeFileSync(process.argv[2] || url, Buffer.concat(out));
