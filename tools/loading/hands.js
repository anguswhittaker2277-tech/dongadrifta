// Closing people's hands. Their bodies stop at the wrist as far as joints go, so for the pictures the fingers get rolled up in the shape
// itself before it's posed. Everything's worked out on the left hand (the right one's its mirror image).
window.HANDS = (() => {
  const T = THREE, keep = {}, HOLD = {}, V3 = (x, y, z) => new T.Vector3(x, y, z), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // the hand's own directions: a0 fingertips to wrist, a1 thumb side to little finger, a2 palm to back of the hand
  function frame(geo) {
    const p = geo.attributes.position, a = geo.attributes.a1, L = []; for (let i = 0; i < p.count; i++) if (p.getX(i) > 0 && a.getZ(i) * 1.3 > .98) L.push(V3(p.getX(i), p.getY(i), p.getZ(i)));
    const c = V3(0, 0, 0); for (const q of L) c.add(q); c.divideScalar(L.length); const M = [0, 0, 0, 0, 0, 0]; for (const q of L) { const x = q.x - c.x, y = q.y - c.y, z = q.z - c.z; M[0] += x * x; M[1] += x * y; M[2] += x * z; M[3] += y * y; M[4] += y * z; M[5] += z * z; }
    const mul = v => V3(M[0] * v.x + M[1] * v.y + M[2] * v.z, M[1] * v.x + M[3] * v.y + M[4] * v.z, M[2] * v.x + M[4] * v.y + M[5] * v.z), big = (v, o) => { for (let i = 0; i < 400; i++) { v = mul(v); if (o) v.addScaledVector(o, -v.dot(o)); v.normalize(); } return v; };
    const a0 = big(V3(-.54, .7, -.45)); if (a0.y < 0) a0.negate(); const a1 = big(V3(.4, -.2, -.8), a0); if (a1.z > 0) a1.negate(); const a2 = V3().crossVectors(a0, a1); if (a2.x < 0) a2.negate(); return { c, a0, a1, a2 };
  }
  // the wrist bent and tipped sideways, about where it is; the forearm turned over, all the way along from the elbow
  const Q4 = new T.Quaternion(); function bend(F, v, m, w, k) { const o = V3().addScaledVector(F.a0, .125); v.sub(o); for (const [ax, an] of [[F.a1, w[0]], [F.a2, w[1]]]) { Q4.setFromAxisAngle(ax, an * k); v.applyQuaternion(Q4); m?.applyQuaternion(Q4); } v.add(o); }
  function turn(geo, F, side, v, m, an) { const E = V3().setFromMatrixPosition(PPL.inv[geo === PPL.geo.f ? 'f' : 'm'][PPL_BN.indexOf('elL')].clone().invert()), W = V3().copy(F.c).addScaledVector(F.a0, .125), ax = E.clone().sub(W).normalize(); Q4.setFromAxisAngle(ax, an); v.sub(W).applyQuaternion(Q4).add(W); m?.applyQuaternion(Q4); }
  // h: {curl: how far the fingers roll up (rad), thumb: how far it comes across, spread: how fanned out they stay, wrist: [flex, sideways, twist], point: the first finger left out straight}
  function pose(geo, side, h) {
    const id = geo.uuid; HOLD[id + side] = h; keep[id] ||= { p: geo.attributes.position.array.slice(), n: geo.attributes.normal.array.slice(), f: frame(geo) }; const K = keep[id], { c, a0, a1, a2 } = K.f, p = geo.attributes.position, n = geo.attributes.normal, t = geo.attributes.a1; const { curl = 0, thumb = 0, spread = 1, wrist = [0, 0, 0], point = 0 } = h;
    if (!(p.array instanceof Float32Array)) throw new Error('not floats'); if (n.array instanceof Int8Array) { const f = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { f[i * 3] = K.n[i * 3] / 127; f[i * 3 + 1] = K.n[i * 3 + 1] / 127; f[i * 3 + 2] = K.n[i * 3 + 2] / 127; } K.n = f.slice(); geo.setAttribute('normal', new T.Float32BufferAttribute(f, 3)); }
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, v = V3(), m = V3(), W = .073, q3 = new T.Quaternion();
    const slope = b => { const P = [[-.03, .62], [0, .36], [.03, .16], [.055, .06]]; if (b <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (b <= P[i][0]) { const k = (b - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k; } return P[3][1]; };
    const tb = [.121, .003], td = [-.615, -.789];      // the thumb: where it starts, and which way it goes (along a0, a1)
    for (let i = 0; i < p.count; i++) {
      const x = K.p[i * 3] * side, tt = t.getZ(i) * 1.3; if (x <= 0 || tt < .5) continue; if (tt < .93 && !wrist[2]) { P[i * 3] = K.p[i * 3]; P[i * 3 + 1] = K.p[i * 3 + 1]; P[i * 3 + 2] = K.p[i * 3 + 2]; N[i * 3] = K.n[i * 3]; N[i * 3 + 1] = K.n[i * 3 + 1]; N[i * 3 + 2] = K.n[i * 3 + 2]; continue; } v.set(x, K.p[i * 3 + 1], K.p[i * 3 + 2]).sub(c); m.set(K.n[i * 3] * side, K.n[i * 3 + 1], K.n[i * 3 + 2]);
      const q00 = v.dot(a0); let q0 = q00, q1 = v.dot(a1), q2 = v.dot(a2), n0 = m.dot(a0), n1 = m.dot(a1), n2 = m.dot(a2);
      if (tt >= .93) { const r0 = q0 - tb[0], r1 = q1 - tb[1], al = r0 * td[0] + r1 * td[1], la = Math.abs(r0 * td[1] - r1 * td[0]), th = sm(.045, .075, al) * (1 - sm(.024, .032, la));
      if (th > 0 && thumb) {   // swing it round in front of the palm, then bend it
        const k = th * thumb, A = V3(1, 0, 0), B = V3(td[1], -td[0], 0), o = V3(tb[0] + td[0] * .05, tb[1] + td[1] * .05, .004), w = V3(q0, q1, q2).sub(o), nn = V3(n0, n1, n2);
        for (const [ax, an] of [[A, -.95 * k], [V3(0, 0, 1), -.35 * k]]) { q3.setFromAxisAngle(ax, an); w.applyQuaternion(q3); nn.applyQuaternion(q3); } w.add(o); q0 = w.x; q1 = w.y; q2 = w.z; n0 = nn.x; n1 = nn.y; n2 = nn.z;
      } else if (curl && q0 < .035) {
        const s = .035 - q0, s1 = Math.max(0, s - .012); let b = q1; for (let j = 0; j < 6; j++) b = q1 + slope(b) * s1; const lane = b, un = q1 - (b - slope(b) * s1 * spread); q1 -= un * sm(0, .03, s1);
        const idx = point ? 1 - sm(-.024, -.012, lane) : 0, C = curl * (1 - idx * point), L = .117, r = L / Math.max(.05, C), a = C * Math.min(1.15, s / L), mid = -.004 - .16 * Math.max(0, s - .02) + 1.1 * Math.max(0, s - .02) ** 2 * 0, h2 = q2 - mid;
        const cs = Math.cos(a), sn = Math.sin(a); q0 = .035 - (r - 0 + h2) * sn; q2 = -r + (r + h2) * cs + mid * 0 - .004; const t0 = n0; n0 = t0 * cs - n2 * sn; n2 = t0 * sn + n2 * cs;
      } }
      v.set(0, 0, 0).addScaledVector(a0, q0).addScaledVector(a1, q1).addScaledVector(a2, q2); m.set(0, 0, 0).addScaledVector(a0, n0).addScaledVector(a1, n1).addScaledVector(a2, n2);
      const kw = 1 - sm(.095, .155, q00); if (kw > 0 && (wrist[0] || wrist[1])) bend(K.f, v, m, wrist, kw); v.add(c); if (wrist[2]) turn(geo, K.f, side, v, m, wrist[2] * sm(.5, .97, tt)); v.sub(c);
      v.add(c); m.normalize(); P[i * 3] = v.x * side; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; N[i * 3] = m.x * side; N[i * 3 + 1] = m.y; N[i * 3 + 2] = m.z;
    }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
  }
  // where something held in a closed hand goes: the middle of the grip and which way it runs (thumb end first), as the forearm has it
  function grip(P, side, r = .043) {
    const g = P.look.g === 'f' ? 'f' : 'm', geo = PPL.geo[g], K = keep[geo.uuid], { c, a0, a1, a2 } = K ? K.f : frame(geo), M = PPL.inv[g][PPL_BN.indexOf(side > 0 ? 'elL' : 'elR')], w = HOLD[geo.uuid + side]?.wrist || [0, 0, 0], p = V3().addScaledVector(a0, .035).addScaledVector(a2, -r - .004).addScaledVector(a1, .004), d = a1.clone().negate(), b = a0.clone().negate(), pal = a2.clone().negate(), F = { c, a0, a1, a2 }; { const q = V3().copy(p); bend(F, p, d, w, 1); bend(F, q.clone(), b, w, 1); bend(F, q.clone(), pal, w, 1); p.add(c); const z = V3(); turn(geo, F, side, p, d, w[2]); turn(geo, F, side, z, b, w[2]); turn(geo, F, side, z, pal, w[2]); } for (const v of [p, d, b, pal]) v.x *= side; const q = new T.Matrix3().setFromMatrix4(M);
    return { pos: p.applyMatrix4(M), axis: d.applyMatrix3(q).normalize(), out: b.applyMatrix3(q).normalize(), palm: pal.applyMatrix3(q).normalize() };
  }
  // hold(P, side, thing): thing's own +y goes up through the thumb end of the fist, its +z out the way the knuckles point
  function hold(P, side, o, r = .043, dy = 0, turn = 0) { const G = grip(P, side, r), y = G.axis, z = G.out.clone().addScaledVector(y, -G.out.dot(y)).normalize(), x = V3().crossVectors(y, z); const el = side > 0 ? P.elL : P.elR; el.add(o); o.position.copy(G.pos).addScaledVector(y, dy); o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); if (turn) o.rotateY(turn); return o; }
  return { grip, hold, set(who, L, R) { const g = PPL.geo[who]; pose(g, 1, L || {}); pose(g, -1, R || L || {}); }, frame };
})(); void 0
