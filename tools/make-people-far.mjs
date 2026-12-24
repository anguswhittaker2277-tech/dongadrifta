// Makes people-far-v1.bin: a lighter set of triangles for the people's bodies, for when they're a fair way off.
// It's a list of corners (16-bit numbers) into the same points as people-v1.bin, so it works for the man and the woman, in any pose.
//   node tools/make-people-far.mjs
import fs from 'node:fs';
import { MeshoptSimplifier as S } from '../vendor/simplifier.mjs';
const root = new URL('../', import.meta.url), TRIS = 4200;
const file = fs.readFileSync(new URL('people-v1.bin', root)), ab = file.buffer.slice(file.byteOffset, file.byteOffset + file.length);
const n = new DataView(ab).getUint32(4, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 8, n)));
const T = { i16: Int16Array, i8: Int8Array, u8: Uint8Array, u16: Uint16Array }, A = {};
let off = 8 + n;
for (const [name, type, count] of meta.arrays) { A[name] = new T[type](ab, off, count); off += count * T[type].BYTES_PER_ELEMENT; off = (off + 3) & ~3; }
// Halfway between the two of them.
const pos = new Float32Array(A.pos_m.length); for (let i = 0; i < pos.length; i++) pos[i] = (A.pos_m[i] + A.pos_f[i]) / 2 * meta.q;
// The clothes, hair, brows, lips and beard are painted by what's in these, so keep where they change.
const points = pos.length / 3, PAINT = [['a0', 4, 1, .05], ['a0', 4, 2, .06], ['a0', 4, 3, .08], ['a1', 4, 0, .1], ['a1', 4, 1, .12], ['a1', 4, 2, .06], ['a1', 4, 3, .06], ['a2', 2, 0, .1], ['a2', 2, 1, .05]];
const look = new Float32Array(points * PAINT.length);
PAINT.forEach(([name, size, k], j) => { for (let i = 0; i < points; i++) look[i * PAINT.length + j] = A[name][i * size + k] / 255; });
await S.ready;
const [out, error] = S.simplifyWithAttributes(new Uint32Array(A.index), pos, 3, look, PAINT.length, PAINT.map(p => p[3]), null, TRIS * 3, .05, ['ErrorAbsolute', 'Prune']);
fs.writeFileSync(new URL('people-far-v1.bin', root), Buffer.from(new Uint16Array(out).buffer));
console.log(`${A.index.length / 3} triangles down to ${out.length / 3}, at most ${(error * 1000).toFixed(1)} mm out, ${(out.length * 2 / 1024).toFixed(0)} KB`);
