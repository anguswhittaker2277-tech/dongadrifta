// Clothes are painted onto the people's bodies, so a shirt shows every bump of what's under it. This reshapes the front of the
// woman's body in people-v1.bin so her shirts hang the way cloth does: straight across the chest and down to the belt, with nothing
// showing through. Only her own points and the way they catch the light change. The rest of the file is shared with the men.
//   node tools/fit-womens-shirts.mjs      (then make-people-far.mjs)
import fs from 'node:fs';
const url = new URL('../people-v1.bin', import.meta.url), file = fs.readFileSync(url), n = file.readUInt32LE(4), meta = JSON.parse(file.subarray(8, 8 + n));
if (meta.shirts) { console.log('Already done'); process.exit(); }
const SIZE = { i16: 2, i8: 1, u8: 1, u16: 2 }, READ = { i16: 'readInt16LE', i8: 'readInt8', u8: 'readUInt8', u16: 'readUInt16LE' }, A = {}, AT = {};
let off = 8 + n;
for (const [name, type, count] of meta.arrays) { AT[name] = off; A[name] = Array.from({ length: count }, (_, i) => file[READ[type]](off + i * SIZE[type])); off = (off + count * SIZE[type] + 3) & ~3; }
const N = A.pos_f.length / 3, P = A.pos_f.map(v => v * meta.q), I = A.index;
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// The front of her body, from the belt to the collar: how much of each point's place is up to the shirt. (The same test for what's
// body and not arm, leg or eye as pplReg in index.html.)
const cloth = Array.from({ length: N }, (_, i) => { const [x, y, z] = P.slice(i * 3, i * 3 + 3);
  return A.a1[i * 4 + 2] || A.a1[i * 4 + 3] || A.a2[i * 2 + 1] > 127 ? 0 : step(0.015, 0.06, z) * step(1.055, 1.1, y) * (1 - step(1.465, 1.51, y)) * (1 - step(0.135, 0.178, Math.abs(x))); });
const on = []; for (let i = 0; i < N; i++) if (cloth[i] > 0) on.push(i);
// (weighed by area, because the points are bunched up where there's most detail)
const size = new Float64Array(N);
for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]].map(i => P.slice(i * 3, i * 3 + 3)), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
  const s = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 6; for (let k = 0; k < 3; k++) size[I[t + k]] += s; }

// How far out the cloth sits at x, y: on the body, evened out over a few centimetres, or on a line down from the chest, whichever's further out.
const body = (x, y) => { let s = 0, z = 0; for (const j of on) { const d = (x - P[j * 3]) ** 2 + (y - P[j * 3 + 1]) ** 2; if (d < 0.0064) { const w = size[j] * Math.exp(-d / (2 * 0.024 ** 2)); s += w; z += w * P[j * 3 + 2]; } } return z / s; };
const LINE = [[1.06, 0.158], [1.15, 0.171], [1.24, 0.178], [1.32, 0.184], [1.39, 0.187], [1.43, 0.182], [1.47, 0.166], [1.51, 0.14]];
const at = y => { let i = 1; while (i < LINE.length - 1 && LINE[i][0] < y) i++; const [a, u] = LINE[i - 1], [b, v] = LINE[i]; return u + (v - u) * Math.min(1, Math.max(0, (y - a) / (b - a))); };
const line = y => { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const g = Math.exp(-k * k / 8); s += g * at(y + k * 0.008); w += g; } return s / w; };
const out = (x, y) => { const a = body(x, y), b = line(y) - 0.8 * x * x; return (a + b + Math.hypot(a - b, 0.008)) / 2; };

const L = A.nrm_f.map(v => v / 127); let most = 0;
for (const i of on) { const [x, y, was] = P.slice(i * 3, i * 3 + 3), e = 0.002, k = cloth[i], z = was + (out(x, y) - was) * k; most = Math.max(most, Math.abs(z - was));
  const f = [(out(x - e, y) - out(x + e, y)) / (2 * e), (out(x, y - e) - out(x, y + e)) / (2 * e), 1], l = Math.hypot(...f), m = f.map((v, c) => L[i * 3 + c] + (v / l - L[i * 3 + c]) * k), h = Math.hypot(...m);
  for (let c = 0; c < 3; c++) file.writeInt8(Math.round(m[c] / h * 127), AT.nrm_f + i * 3 + c); file.writeInt16LE(Math.round(z / meta.q), AT.pos_f + (i * 3 + 2) * 2); }

meta.shirts = 1; const head = Buffer.from(JSON.stringify(meta)), text = Buffer.concat([head, Buffer.alloc((4 - head.length % 4) % 4, 32)]), long = Buffer.alloc(4); long.writeUInt32LE(text.length);
fs.writeFileSync(url, Buffer.concat([file.subarray(0, 4), long, text, file.subarray(8 + n)]));
console.log(`${on.length} points moved, by ${(most * 1000).toFixed(0)} mm at the most`);
