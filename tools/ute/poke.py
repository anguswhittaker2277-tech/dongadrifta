# does anything inside the cab poke out through the panels or the glass?
import numpy as np, sys
from lib import *; import body, cab, nose, inside
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
import atlas; cab.UV.update(atlas.UV); K = Kit(); info = body.build(K); cab.build(K, info); nose.build(K, info); n0 = {k: len(v) for k, v in K.m.items()}
out = [(v[0], v[4]) for (n, m), L_ in K.m.items() for v in L_ if m in ('paint', 'glass') or (m == 'trim')]; inside.build(K, info); sc = rtcore_scene.EmbreeScene(); TriangleMesh(sc, np.concatenate([v[f] for v, f in out]).astype(np.float32))
bad = []
for (n, m), L_ in K.m.items():
    for i, (V, N, C, T, F) in enumerate(L_[n0.get((n, m), 0):]):
        P = np.concatenate([V, V[F].mean(1), (V[F[:, 0]] + V[F[:, 1]]) / 2, (V[F[:, 1]] + V[F[:, 2]]) / 2]); a = np.degrees(np.arctan2(P[:, 1] - np.interp(P[:, 2], body.S.z, body.S.yc), np.abs(P[:, 0]))); ok = (P[:, 2] > .66) & (P[:, 2] < 2.72) & (a > -30) & (P[:, 1] > .56) & (np.abs(P[:, 0]) > .004); P = P[ok]; a = a[ok]
        if not len(P): continue
        D = np.c_[np.sign(P[:, 0]) * np.cos(np.radians(a)), np.sin(np.radians(a)), 0 * a]; d = sc.run((P - D * 1e-4).astype(np.float32), D.astype(np.float32), query='DISTANCE', dists=np.full(len(P), 50, np.float32)); q = (d >= 49) | (d <= 0)
        if q.any(): bad.append((n, m, i, int(q.sum()), len(P), np.round(P[q].mean(0), 3), np.round(np.ptp(P[q], axis=0), 3), np.round(C[0], 3)))
for b in bad: print(*b)
print('parts poking out:', len(bad))
