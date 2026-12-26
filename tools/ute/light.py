# how much sky each corner can see, worked out by casting rays: this is what makes gaps, arches and the inside go dark
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
def hemi(n, seed=3):      # directions round +z, more of them near the top
    i = np.arange(n) + .5; r = np.sqrt(i / n); a = i * 2.399963; return np.c_[r * np.cos(a), r * np.sin(a), np.sqrt(1 - r * r)]
def ao(V, N, solid, n=72, reach=1.1, ground=0., keep=.0, eps=.0025):
    T = np.concatenate([v[f] for v, f in solid]).astype(np.float32); sc = rtcore_scene.EmbreeScene(); TriangleMesh(sc, T); D = hemi(n); t = np.where(np.abs(N[:, :1]) < .9, [[1., 0, 0]], [[0, 1., 0]]); a = np.cross(N, t); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(N, a); O = V + N * eps; out = np.zeros(len(V)); M = len(V); org = np.repeat(O, n, 0); dr = (D[None, :, :1] * a[:, None] + D[None, :, 1:2] * b[:, None] + D[None, :, 2:] * N[:, None]).reshape(-1, 3); d = sc.run(org.astype(np.float32), dr.astype(np.float32), query='DISTANCE', dists=np.full(len(org), 50, np.float32)).astype(float); d = np.where(d <= 0, 50, d); hit = np.clip(1 - d / reach, 0, 1) ** .7; hit = np.where(d >= 49, 0, np.maximum(hit, .0))
    if ground: g = np.where(dr[:, 1] < -1e-4, org[:, 1] / np.maximum(-dr[:, 1], 1e-4), 1e9); hit = np.where((d >= 49) & (g < 6), ground, hit)
    return 1 - hit.reshape(M, n).mean(1)
