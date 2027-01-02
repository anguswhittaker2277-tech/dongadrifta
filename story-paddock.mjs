// The wheat paddock, the week the Boss went away: the harvest's nearly done. It's all been stripped but for one square in the corner nearest Angus's, and that's got sides
// like a ruler, because that's what a header leaves: it goes up and down. The last run's half done, and everything's been left where it was when they knocked off. Nothing's
// been driven through what's still standing, and nobody in their right mind would. Everything here's in the same rows the crop's drawn in: u across them, v along them.
import { across, along as down, worldX, worldZ } from './crop-grid.mjs?v=1';

const xz = (u, v) => [worldX(u, v), worldZ(u, v)], PI = Math.PI;
// what's left: from u0 to u1 and v0 to v1. And the run they were on: that wide, and that far down it
export const BLOCK = { u0: -92, u1: 24, v0: 344, v1: 460, run: 16, got: 392 };
export const ROWS = Math.atan2(worldX(0, 1), worldZ(0, 1));      // (which way the rows point)
// is it still standing there?
export function left(x, z) { const u = across(x, z), v = down(x, z), B = BLOCK; return u > B.u0 && u < B.u1 && v > B.v0 && v < B.v1 && !(u > B.run && v < B.got); }
// the corner of the paddock it takes up, and the bit of everything else that could be in a mission
export const ROOM = (() => { const B = BLOCK, P = [xz(B.u0, B.v0), xz(B.u1, B.v0), xz(B.u0, B.v1), xz(B.u1, B.v1)], X = P.map(p => p[0]), Z = P.map(p => p[1]); return { x0: Math.min(...X) - 1, x1: Math.max(...X) + 1, z0: Math.min(...Z) - 1, z1: Math.max(...Z) + 1 }; })();

/* Everything that was being used, where it was left: the header with its nose in the wheat, the tractor beside it with the chaser bin under its spout, the big mother bin up against the fence, a couple of field bins,
   grain in bags, and some seed for next year. All of it out on the stubble. [x, z, which way it points, and how long it is] */
const at = (u, v, ...more) => [...xz(u, v), ...more], FENCE = .1965;
export const GEAR = { header: at(20, 385, ROWS), tractor: at(27.6, 392.6, ROWS), mother: [56.3, 387, FENCE + PI], bins: [[52.6, 384.6], [60.5, 421.5]], bags: [[47.8, 411.5, FENCE, 14], [51, 427.5, FENCE, 11]], seed: [[50.2, 398.4, .95]] };

/* ---------- once round it ---------- */
// Out on the stubble, a header's width off the wheat, and it's on your right the whole way: along the bottom of it, up the far side and back along the top to the camp
const OFF = 8, TURN = 14, B = BLOCK;
const TRACK = (() => { const L = [], go = (u, v) => L.push(xz(u, v)), bend = (u, v, a) => { for (let i = 1; i < 7; i++) { const q = a + i / 7 * PI / 2; go(u - Math.sin(q) * TURN, v + Math.cos(q) * TURN); } }, W = B.u0 - OFF, S = B.v1 + OFF, N = B.v0 - OFF; for (let u = B.u1 + 4; u > W + TURN; u -= 12) go(u, S); go(W + TURN, S); bend(W + TURN, S - TURN, 0); for (let v = S - TURN; v > N + TURN; v -= 12) go(W, v); go(W, N + TURN); bend(W + TURN, N + TURN, PI / 2); for (let u = W + TURN; u < B.u1 + 8; u += 12) go(u, N); return L; })();
const S = TRACK.reduce((L, [x, z], i) => [...L, i ? L[i - 1] + Math.hypot(x - TRACK[i - 1][0], z - TRACK[i - 1][1]) : 0], []);
export const LANE = TRACK, LONG = S.at(-1);
// that far along it, and that far off to the left (so the wheat starts at -8)
export function along(s, d = 0) { let i = 1; while (i < TRACK.length - 1 && s > S[i]) i++; const [a, b] = TRACK[i - 1], [c, e] = TRACK[i], L = S[i] - S[i - 1], u = (s - S[i - 1]) / L; return [a + (c - a) * u + (e - b) / L * d, b + (e - b) * u - (c - a) / L * d]; }
// and the other way about: how far along it somewhere is, and how far off to the left
export function where(x, z) { let best = null; for (let i = 1; i < TRACK.length; i++) { const [a, b] = TRACK[i - 1], L = S[i] - S[i - 1], dx = (TRACK[i][0] - a) / L, dz = (TRACK[i][1] - b) / L, t = Math.max(0, Math.min(L, (x - a) * dx + (z - b) * dz)), px = x - a - dx * t, pz = z - b - dz * t, d = Math.hypot(px, pz); if (!best || d < best[2]) best = [S[i - 1] + t, px * dz - pz * dx, d]; } return best; }

// where you're round the corner and onto the far side of it, and onto the top
export const SIDES = [xz(B.u0 - OFF, B.v1 + OFF - TURN), xz(B.u0 - OFF + TURN, B.v0 - OFF)].map(p => where(...p)[0]);

/* ---------- putting it like that ---------- */
// crop: G.wheat. burnt(x, z): has that bit gone up in smoke? (Left out: nothing has.) Whatever you've had off it yourself's back afterwards: see syFieldBack in index.html
export function paddock(crop, burnt) { const g = crop.grid; for (let k = 0; k < g.count; k++) { const x = g.x(k), z = g.z(k); crop.look(k, !left(x, z) ? 1 : burnt?.(x, z) ? 2 : 255); } }
// what was gone by the time they got it out, going by where it was lit
export const SCORCH = [[24, 355, 7], [11, 361, 9], [0, 362, 9], [-11, 376, 11], [4, 378, 9], [18, 372, 9], [4, 394, 11], [21, 390, 8], [29, 394, 6], [21, 404, 6], [27, 364, 7]];
export const scorched = (x, z) => SCORCH.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + Math.sin(x * .9 + z * 1.3) * 1.1);
