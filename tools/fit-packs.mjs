// Fits a backpack to each of the backpackers: runs the pack's strap over their shoulder, down the front and back under the arm,
// takes the line of their back, and writes the lot into backpack.mjs. Run it again if their builds (NPC_LOOKS in index.html) or
// people-v1.bin change.
//   node tools/fit-packs.mjs
import fs from 'node:fs';
const LOOKS = { Mathieu: ['m', .3, .1], Alexandre: ['m', .2, .35], Chloé: ['f', .25, 0] };      // body, w, m
const file = fs.readFileSync(new URL('../people-v1.bin', import.meta.url)), n = file.readUInt32LE(4), meta = JSON.parse(file.subarray(8, 8 + n));
const SIZE = { i16: 2, i8: 1, u8: 1, u16: 2 }, READ = { i16: 'readInt16LE', i8: 'readInt8', u8: 'readUInt8', u16: 'readUInt16LE' }, A = {}; let off = 8 + n;
for (const [name, type, count] of meta.arrays) { A[name] = Array.from({ length: count }, (_, i) => file[READ[type]](off + i * SIZE[type])); off = (off + count * SIZE[type] + 3) & ~3; }
const WAIST = { m: [0, 1.1234, -.03205], f: [0, 1.08464, -.02687] };      // (where the chest turns: PPL_G's body and torso)
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// Round the shoulder: from here, look in towards there. The strap's where that lands on them.
const ROUND = [[[.07, .43, -.4], [.07, .43, 0]], [[.075, .60, -.22], [.08, .35, -.03]], [[.085, .72, -.06], [.09, .36, -.02]], [[.1, .70, .1], [.1, .36, .01]], [[.112, .56, .28], [.108, .32, .03]],
  [[.125, .36, .4], [.12, .29, 0]], [[.17, .22, .36], [.12, .2, 0]], [[.27, .13, .24], [.08, .12, .03]], [[.33, .08, .08], [.05, .075, .02]], [[.32, .05, -.08], [.05, .05, 0]], [[.25, .035, -.2], [.05, .035, -.01]]];
const STEPS = 32, HALF = .0215, SHIRT = .005;      // (their shirts are drawn that far out from the skin: pplMat in index.html)

const FIT = {};
for (const [name, [g, w, m]] of Object.entries(LOOKS)) {
  const shape = [Math.max(0, (w - .5) * 2), Math.max(0, (.5 - w) * 2), m], N = A['pos_' + g].length / 3, P = [], mine = [];
  for (let i = 0; i < N; i++) { P.push([0, 1, 2].map(c => A['pos_' + g][i * 3 + c] * meta.q + ['wUp', 'wDn', 'mUp'].reduce((s, k, j) => s + A['mrp_' + k][i * 3 + c] * meta.ms[k] * shape[j], 0) - WAIST[g][c])); let s = 0; for (let k = 0; k < 4; k++) if (A.skinIndex[i * 4 + k] <= 2) s += A.skinWeight[i * 4 + k]; mine.push(s); }
  const T = []; for (let t = 0; t < A.index.length; t += 3) { const [a, b, c] = [0, 1, 2].map(k => A.index[t + k]); if (Math.min(mine[a], mine[b], mine[c]) > 90 && P[a][1] > -.15 && P[a][1] < .6) T.push([P[a], sub(P[b], P[a]), sub(P[c], P[a])]); }      // (not the arms)
  const hit = (o, to) => { const d = unit(sub(to, o)); let best = 9, at = null; for (const [a, e, f] of T) { const p = cross(d, f), k = dot(e, p); if (Math.abs(k) < 1e-9) continue; const s = sub(o, a), u = dot(s, p) / k; if (u < 0 || u > 1) continue; const q = cross(s, e), v = dot(d, q) / k; if (v < 0 || u + v > 1) continue; const r = dot(f, q) / k; if (r > 0 && r < best) { best = r; at = o.map((x, i) => x + d[i] * r); } } return at; };
  const guide = t => { const x = t * (ROUND.length - 1), i = Math.min(ROUND.length - 2, Math.floor(x)), k = x - i, cat = (a, b, c, d) => a.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k * k + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * k * k * k)), R = j => ROUND[Math.max(0, Math.min(ROUND.length - 1, j))]; return [0, 1].map(e => cat(R(i - 1)[e], R(i)[e], R(i + 1)[e], R(i + 2)[e])); };
  // the middle of it, then evened out so the steps are all the same length
  const fine = []; for (let i = 0; i <= 200; i++) { const [o, to] = guide(i / 200), at = hit(o, to); if (at) fine.push({ t: i / 200, at }); }
  let len = 0; fine.forEach((f, i) => { if (i) len += Math.hypot(...sub(f.at, fine[i - 1].at)); f.s = len; });
  const strap = [], away = [];
  for (let i = 0; i <= STEPS; i++) { const s = len * i / STEPS, k = Math.max(1, fine.findIndex(f => f.s >= s - 1e-9)), a = fine[k - 1], b = fine[k], q = (s - a.s) / (b.s - a.s || 1), t = a.t + (b.t - a.t) * q, [o, to] = guide(t), mid = mix(a.at, b.at, q), ahead = unit(sub(fine[Math.min(fine.length - 1, k + 4)].at, fine[Math.max(0, k - 5)].at)), out = unit(sub(o, to)), side = unit(cross(ahead, out)), row = [];
    for (const [e, up] of [[-1, SHIRT - .001], [-.7, SHIRT + .0065], [.7, SHIRT + .0065], [1, SHIRT - .001]]) { const d = side.map(v => v * e * HALF), at = hit(o.map((v, c) => v + d[c]), to.map((v, c) => v + d[c])) || mid.map((v, c) => v + d[c]); row.push(at.map((v, c) => v + out[c] * up)); }
    strap.push(row); away.push(out); }
  // (pulled tight, so it goes straight across the hollows, but never down into the shirt. A bit looser under the arm, where they move about most)
  const soft = strap.map(row => row.map(p => [...p])), ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let k = 0; k < 40; k++) for (let i = 1; i < STEPS; i++) for (let j = 0; j < 4; j++) { const p = soft[i][j], u = away[i], t = i / STEPS, slack = .006 * ease(.35, .6, t) * (1 - ease(.9, 1, t)), out = Math.max(dot(sub(mix(soft[i - 1][j], soft[i + 1][j], .5), p), u), dot(sub(strap[i][j], p), u) + slack); for (let c = 0; c < 3; c++) p[c] += u[c] * out; }
  // the line of their back: how far back they go, every 5 cm up from the waist
  const back = []; for (let j = 0; j < 12; j++) { const y = -.05 + j * .05; let s = 0, w = 0; for (let k = -4; k <= 4; k++) { let z = 9; P.forEach((p, i) => { if (mine[i] > 128 && Math.abs(p[1] - y - k * .0125) < .012 && Math.abs(p[0]) < .12) z = Math.min(z, p[2]); }); if (z < 9) { const g = Math.exp(-k * k / 6); s += g * z; w += g; } } back.push(s / w); }
  FIT[name] = { back: back.map(v => Math.round(v * 1000)), strap: soft.flat(2).map(v => Math.round(v * 1000)) }; console.log(name, 'strap', (len * 100).toFixed(0), 'cm, back', FIT[name].back.join(' '));
}
const url = new URL('../backpack.mjs', import.meta.url), src = fs.readFileSync(url, 'utf8'), mark = /\/\* fit \*\/[\s\S]*?\/\* end \*\//; if (!mark.test(src)) throw Error('backpack.mjs has no place for it');
fs.writeFileSync(url, src.replace(mark, '/* fit */\n' + Object.entries(FIT).map(([k, f]) => `  ${k}: { back: [${f.back}], strap: [${f.strap}] },`).join('\n') + '\n/* end */'));
