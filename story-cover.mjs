// What there is to get behind in a paddock: bins, bags of grain and machinery. Some of it's round and some of it's square. Where somebody'd stand so it's between
// you and him, where he leans out from to have a go at you, and the way from one place to another without walking through any of it.
// One of them's { pos, tall } and either r (how far round it is) or yaw, hl and hw (half of it along the way it's pointing, and half of it across): see SOLIDS
// in index.html, which makes them (G.solid). hide: false, and nobody gets behind that one.
const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), W = [0, 0], ROOM = .55, OFF = .62;      // (ROOM: how much somebody needs to get past. OFF: how far off it he stands)

// How far off the side of it somewhere is (less than nothing, and that's inside it), and which way's straight out
export function gap(M, x, z, way) {
  const dx = x - M.pos.x, dz = z - M.pos.z; if (M.r) { const d = Math.hypot(dx, dz) || .001; if (way) { way[0] = dx / d; way[1] = dz / d; } return d - M.r; }
  const u = dx * M.s + dz * M.c, w = dx * M.c - dz * M.s, a = Math.abs(u) - M.hl, b = Math.abs(w) - M.hw; let p = 0, q = 0, d;
  if (a > 0 && b > 0) { d = Math.hypot(a, b); p = a / d * Math.sign(u); q = b / d * Math.sign(w); } else if (a > b) { d = a; p = Math.sign(u) || 1; } else { d = b; q = Math.sign(w) || 1; }
  if (way) { way[0] = p * M.s + q * M.c; way[1] = p * M.c - q * M.s; } return d;
}
// Does the straight line from one place to another go through it, with that much room left round it?
export function across(M, ax, az, bx, bz, room = 0) {
  const x = ax - M.pos.x, z = az - M.pos.z, dx = bx - ax, dz = bz - az; if (M.r) { const L = dx * dx + dz * dz, t = L ? clamp(-(x * dx + z * dz) / L, 0, 1) : 0, R = M.r + room; return (x + dx * t) ** 2 + (z + dz * t) ** 2 < R * R; }
  let p = x * M.s + z * M.c, v = dx * M.s + dz * M.c, h = M.hl + room, t0 = 0, t1 = 1;
  for (let i = 0; i < 2; i++) { if (i) { p = x * M.c - z * M.s; v = dx * M.c - dz * M.s; h = M.hw + room; } if (Math.abs(v) < 1e-9) { if (Math.abs(p) >= h) return false; continue; } const a = (-h - p) / v, b = (h - p) / v; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t0 >= t1) return false; }
  return true;
}
// somewhere, going by the thing itself: u along it and w across it
const at = (M, u, w) => [M.pos.x + u * M.s + w * M.c, M.pos.z + u * M.c - w * M.s];

export class Cover {
  constructor(list) { this.list = list; this.holes = []; for (const M of list) this.#holes(M); this.#net(); }
  // which one's within that much of there, if any is
  in(x, z, room = 0) { for (const M of this.list) if (gap(M, x, z) < room) return M; return null; }
  // and out of it
  out(p, room = ROOM + .01) { for (let k = 0; k < 2; k++) for (const M of this.list) { const d = gap(M, p.x, p.z, W); if (d < room) { p.x += W[0] * (room - d); p.z += W[1] * (room - d); } } return p; }
  clear(ax, az, bx, bz, room = ROOM) { for (const M of this.list) if (across(M, ax, az, bx, bz, room)) return false; return true; }

  /* ---------- somewhere to hide ---------- */
  // Every place there is: round the back of each end of each side. And behind a low one, anywhere along it: he just stands up (over)
  #holes(M) {
    if (M.hide === false) return; if (M.r) { this.holes.push({ M }); return; }
    const add = (hide, peek, over) => { if (!this.in(...hide, .4) && !this.in(...peek, .35)) this.holes.push({ M, hide, peek, over }); }, in1 = Math.min(.8, M.hl * .6), in2 = Math.min(.8, M.hw * .6);
    for (const e of [1, -1]) for (const s of [1, -1]) { add(at(M, e * (M.hl - in1), s * (M.hw + OFF)), at(M, e * (M.hl + .7), s * (M.hw + .5))); add(at(M, e * (M.hl + OFF), s * (M.hw - in2)), at(M, e * (M.hl + .5), s * (M.hw + .7))); }
    if (M.tall > 1.45) return; for (const s of [1, -1]) { for (let u = 2 - M.hl; u < M.hl - 1.9; u += 2.1) { const q = at(M, u, s * (M.hw + OFF)); add(q, q, true); } for (let w = 2 - M.hw; w < M.hw - 1.9; w += 2.1) { const q = at(M, s * (M.hl + OFF), w); add(q, q, true); } }
  }
  // Would you see him there (not if it's any good), and could he see you from where he leans out?
  good(H, me) {
    const { M } = H; if (M.r) return true; const [x, z] = H.hide, dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz) || 1, a = dz / d * .24, b = -dx / d * .24; if (!across(M, me.x, me.z, x + a, z + b, -.02) || !across(M, me.x, me.z, x - a, z - b, -.02)) return false;
    return H.over || !across(M, me.x, me.z, ...H.peek, .1);
  }
  // where he stands so it's between you and him, and (out) where he leans out from. side: which way round, if it's a round one
  place(H, me, out, side, v) {
    const { M } = H; if (!M.r) { const p = out ? H.peek : H.hide; return v.set(p[0], 0, p[1]); } const x = M.pos.x - me.x, z = M.pos.z - me.z, d = Math.hypot(x, z) || 1, k = M.r + .76; if (!out) return v.set(M.pos.x + x / d * (M.r + .86), 0, M.pos.z + z / d * (M.r + .86));
    return v.set(M.pos.x + x / d * .9 + z / d * side * k, 0, M.pos.z + z / d * .9 - x / d * side * k);
  }

  /* ---------- getting round it ---------- */
  // the corners of everything, and which of them you can walk to from which
  #net() {
    const N = this.nodes = [], R = ROOM + .1, add = q => { if (!this.in(...q, ROOM + .02)) N.push(q); };
    for (const M of this.list) if (M.r) for (let i = 0; i < 8; i++) { const a = i * PI / 4, k = (M.r + R) / Math.cos(PI / 8); add([M.pos.x + Math.sin(a) * k, M.pos.z + Math.cos(a) * k]); } else for (const e of [1, -1]) for (const s of [1, -1]) add(at(M, e * (M.hl + R), s * (M.hw + R)));
    this.far = N.map((a, i) => Float32Array.from(N, (b, j) => i !== j && this.clear(...a, ...b) ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0));
  }
  // The way there: which corners to go round, and then the place itself
  path(ax, az, bx, bz) {
    if (this.clear(ax, az, bx, bz)) return [[bx, bz]]; const p = this.out({ x: ax, z: az }), q = this.out({ x: bx, z: bz }), end = [q.x, q.z]; ax = p.x; az = p.z; bx = q.x; bz = q.z; if (this.clear(ax, az, bx, bz)) return [end];
    const N = this.nodes, n = N.length, D = new Float32Array(n).fill(1e9), from = new Int16Array(n).fill(-1), done = new Uint8Array(n); let best = 1e9, last = -1; for (let i = 0; i < n; i++) if (this.clear(ax, az, ...N[i])) D[i] = Math.hypot(N[i][0] - ax, N[i][1] - az);
    for (;;) { let u = -1, low = best; for (let i = 0; i < n; i++) if (!done[i] && D[i] < low) { low = D[i]; u = i; } if (u < 0) break; done[u] = 1; const [x, z] = N[u], d = low + Math.hypot(x - bx, z - bz); if (d < best && this.clear(x, z, bx, bz)) { best = d; last = u; } const F = this.far[u]; for (let i = 0; i < n; i++) if (F[i] && low + F[i] < D[i]) { D[i] = low + F[i]; from[i] = u; } }
    const L = [end]; for (let i = last; i >= 0; i = from[i]) L.unshift(N[i]); return L;
  }
  // For somebody on his way: where to make for just now. (b hangs on to the way he's going, and it's only worked out again every so often, or if where he's off to has moved)
  next(b, ax, az, bx, bz, t) {
    let R = b.route; if (!R || t > R.t || Math.abs(R.x - bx) + Math.abs(R.z - bz) > 1.4) R = b.route = { t: t + .7 + Math.random() * .4, x: bx, z: bz, p: this.path(ax, az, bx, bz) };
    while (R.p.length > 1 && Math.hypot(R.p[0][0] - ax, R.p[0][1] - az) < .45) R.p.shift(); return R.p.length > 1 ? R.p[0] : [bx, bz];
  }
}
