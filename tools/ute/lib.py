# a small kit for building the ute: every shape goes in with proper normals, and a colour on each corner
import numpy as np, mapbox_earcut as earcut
from shapely.geometry import Polygon, LineString, Point, box as sbox
from shapely.ops import polygonize, unary_union
from shapely.prepared import prep
from scipy.interpolate import CubicSpline, RectBivariateSpline
from scipy.spatial import cKDTree
V3 = lambda *a: np.array(a, float)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def lin(c):      # 0xrrggbb (as on a screen) to the straight-line colours the lighting wants
    if not isinstance(c, (int, np.integer)): return np.asarray(c, float)
    v = np.array([c >> 16 & 255, c >> 8 & 255, c & 255]) / 255; return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
class Kit:
    def __init__(s): s.m = {}; s.sg = 1; s.two = False; s.node = 'body'; s.warp = None; s.alpha = 1
    def add(s, mat, V, F, N=None, col=0xffffff, T=None, node=None, soft=None):
        V = np.asarray(V, float).reshape(-1, 3); F = np.asarray(F, int).reshape(-1, 3)
        if not len(F): return
        if N is None: V, F, N, T, col = s.shade(V, F, T, col, soft)
        N = unit(np.asarray(N, float).reshape(-1, 3)); C = lin(col); C = np.broadcast_to(C, (len(V), 3)).copy() if C.ndim == 1 else C.reshape(-1, 3); T = np.zeros((len(V), 2)) if T is None else np.asarray(T, float).reshape(-1, 2); al = s.alpha
        if mat == 'glass' and al == 1: C[:] = (.02, .026, .03); al = .62      # window glass, unless told otherwise
        C = np.c_[C, np.full(len(C), float(al))]
        fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); w = (fn * N[F].sum(1)).sum(1) < 0; F = np.where(w[:, None], F[:, ::-1], F)      # every face turned the way its normals say
        if s.warp: V = s.warp(V)
        for sg in (1, -1) if s.two else (s.sg,):      # two: the same again on the other side
            n = (node or s.node).replace('*', 'L' if sg > 0 else 'R'); s.m.setdefault((n, mat), []).append((V, N, C, T, F) if sg > 0 else (V * [-1, 1, 1], N * [-1, 1, 1], C, T, F[:, ::-1]))
    def shade(s, V, F, T, col, soft):      # flat faces, smoothed where they meet at less than `soft` degrees
        T3 = V[F]; fn = np.cross(T3[:, 1] - T3[:, 0], T3[:, 2] - T3[:, 0]); ar = np.linalg.norm(fn, axis=1); ok = ar > 1e-12; F = F[ok]; fn = fn[ok]; un = unit(fn); P = V[F].reshape(-1, 3); T = None if T is None else np.asarray(T, float).reshape(-1, 2)[F].reshape(-1, 2); c = lin(col); c = c if c.ndim == 1 else c.reshape(-1, 3)[F].reshape(-1, 3)
        N = np.repeat(un, 3, axis=0)
        if soft:
            key = np.round(P * 2e4).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); order = np.argsort(inv); cs = np.cos(np.radians(soft)); N = np.zeros_like(P); st = np.r_[0, np.nonzero(np.diff(inv[order]))[0] + 1, len(order)]; f3 = np.repeat(np.arange(len(F)), 3)
            for a, b in zip(st[:-1], st[1:]):
                g = order[a:b]; u = un[f3[g]]; w = fn[f3[g]]; N[g] = ((u @ u.T) > cs) @ w
        return P, np.arange(len(P)).reshape(-1, 3), N, T, c
    # ---- solids
    def box(s, mat, c, d, r=.004, col=0xffffff, rot=None, node=None, taper=None, seg=1, skip=''):
        """rounded box: middle c, size d. taper: function on the unit corner points (-1..1)"""
        d = np.asarray(d, float) / 2; r = min(r, d.min() * .999); S = []; 
        for ax in range(3):
            for sg in (-1, 1):
                if 'xyz'[ax] + '-+'[sg > 0] in skip.split(): continue
                S.append((ax, sg))
        V, N, F = [], [], []; idx = {}
        for ax, sg in S:
            o = [(ax + 1) % 3, (ax + 2) % 3]
            for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                p = np.zeros(3); p[ax] = sg * d[ax]; p[o[0]] = a * (d[o[0]] - r); p[o[1]] = b * (d[o[1]] - r); n = np.zeros(3); n[ax] = sg; q = [0, 0, 0]; q[ax] = sg; q[o[0]] = a; q[o[1]] = b; idx[(ax, *q)] = len(V); V.append(p); N.append(n)
            k = len(V) - 4; F += [(k, k + 1, k + 2), (k, k + 2, k + 3)] if sg > 0 else [(k, k + 2, k + 1), (k, k + 3, k + 2)]
        for ax in range(3):      # the edges running along ax
            o1, o2 = (ax + 1) % 3, (ax + 2) % 3
            for a in (-1, 1):
                for b in (-1, 1):
                    def g(f, e): q = [0, 0, 0]; q[ax] = e; q[o1] = a; q[o2] = b; return idx.get((f, *q))
                    i = [g(o1, -1), g(o1, 1), g(o2, 1), g(o2, -1)]
                    if None in i: continue
                    f = [(i[0], i[1], i[2]), (i[0], i[2], i[3])]; F += f if a * b < 0 else [t[::-1] for t in f]
        for a in (-1, 1):
            for b in (-1, 1):
                for c_ in (-1, 1):
                    i = [idx.get((f, a, b, c_)) for f in range(3)]
                    if None not in i: F.append(tuple(i) if a * b * c_ > 0 else tuple(i[::-1]))
        V = np.array(V); N = np.array(N)
        if taper: V = taper(V, d)
        if rot is not None: V = V @ rot.T; N = N @ rot.T
        # which way round: every face should look the way its corners' normals do
        F = np.array(F); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); bad = (fn * N[F].sum(1)).sum(1) < 0; F[bad] = F[bad][:, ::-1]
        if taper: N = s._re(V, F, N)
        s.add(mat, V + np.asarray(c, float), F, N, col, node=node)
    def _re(s, V, F, N):      # after a taper the big faces lean, so take their normals again
        fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); out = np.zeros_like(N); 
        for k in range(0, len(V), 4):
            f = np.all((F >= k) & (F < k + 4), axis=1); out[k:k + 4] = unit(fn[f].sum(0)) if f.any() else N[k:k + 4]
        return out
    def grid(s, mat, P, col=0xffffff, flip=False, wrap=False, N=None, T=None, node=None):
        P = np.asarray(P, float); a, b = P.shape[:2]
        if N is None:
            def d(P, ax, w): return (np.roll(P, -1, ax) - np.roll(P, 1, ax)) if w else np.gradient(P, axis=ax)
            N = np.cross(d(P, 0, wrap), d(P, 1, False)); N = -N if flip else N
        i = np.arange(a * b).reshape(a, b); j = np.roll(i, -1, 0) if wrap else i[1:]; i0 = i if wrap else i[:-1]
        A, B, C, D = i0[:, :-1], j[:, :-1], j[:, 1:], i0[:, 1:]; F = np.concatenate([np.stack([A, B, C], -1).reshape(-1, 3), np.stack([A, C, D], -1).reshape(-1, 3)]); F = F[:, ::-1] if flip else F
        col = lin(col); col = np.broadcast_to(col, (a, b, 3)).reshape(-1, 3) if col.ndim == 1 else col.reshape(-1, 3); s.add(mat, P.reshape(-1, 3), F, N.reshape(-1, 3), col, None if T is None else np.asarray(T).reshape(-1, 2), node)
    def loft(s, mat, rings, col=0xffffff, caps=(1, 1), node=None, soft=None, colr=None):
        """rings of the same number of points, one after the other (closed); normals from the shape, or flat-ish with soft"""
        R = np.asarray(rings, float); n, m = R.shape[:2]; c = R.mean(1, keepdims=True); 
        if soft is None:
            dt = np.roll(R, -1, 1) - np.roll(R, 1, 1); dl = np.gradient(R, axis=0) if n > 2 else np.broadcast_to((R[-1] - R[0])[None], R.shape); N = np.cross(dt, dl); sgn = np.sign((N * (R - c)).sum(-1).sum()); N = N * sgn; i = np.arange(n * m).reshape(n, m); A, B = i[:-1], i[1:]; A2, B2 = np.roll(A, -1, 1), np.roll(B, -1, 1); F = np.concatenate([np.stack([A, A2, B2], -1).reshape(-1, 3), np.stack([A, B2, B], -1).reshape(-1, 3)]); F = F if sgn > 0 else F[:, ::-1]
            C = lin(col) if colr is None else np.repeat(np.array([lin(q) for q in colr])[:, None], m, 1).reshape(-1, 3); s.add(mat, R.reshape(-1, 3), F, N.reshape(-1, 3), C, node=node)
        else:
            i = np.arange(n * m).reshape(n, m); A, B = i[:-1], i[1:]; A2, B2 = np.roll(A, -1, 1), np.roll(B, -1, 1); F = np.concatenate([np.stack([A, A2, B2], -1).reshape(-1, 3), np.stack([A, B2, B], -1).reshape(-1, 3)]); V = R.reshape(-1, 3); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); q = V[F].mean(1) - np.repeat(np.tile(c[:-1, 0], (1, 1))[None], 2, 0).reshape(-1, 3).repeat(m, 0); 
            if (fn * q).sum() < 0: F = F[:, ::-1]
            s.add(mat, V, F, None, col, node=node, soft=soft)
        for k, on in ((0, caps[0]), (-1, caps[1])):
            if not on: continue
            r = R[k]; o = c[k, 0]; nx = R[1].mean(0) - R[0].mean(0) if k == 0 else R[-1].mean(0) - R[-2].mean(0); nx = unit(nx) * (-1 if k == 0 else 1); f = np.array([(0, j, j + 1) for j in range(1, m - 1)]); q = np.cross(r[f[:, 1]] - r[f[:, 0]], r[f[:, 2]] - r[f[:, 0]]).sum(0)
            if q @ nx < 0: f = f[:, ::-1]
            s.add(mat, r, f, np.broadcast_to(nx, r.shape), col if colr is None else colr[k], node=node)
    def tube(s, mat, pts, r, n=8, col=0xffffff, fil=.06, k=4, caps=(1, 1), flat=None, up=None, node=None, phase=0):
        """a bent pipe: corners rounded by fil. r may be one number or one per point. flat=(wide, deep) for an oval or box section"""
        P = [np.asarray(p, float) for p in pts]; rr = np.broadcast_to(np.asarray(r, float), (len(P),)); Q, R = [P[0]], [rr[0]]
        for i in range(1, len(P) - 1):
            a, b, c = P[i - 1], P[i], P[i + 1]; la, lc = np.linalg.norm(a - b), np.linalg.norm(c - b); f = min(fil, la * .48, lc * .48); u, w = (a - b) / la, (c - b) / lc
            if f < 1e-4 or u @ w < -.9995: Q.append(b); R.append(rr[i]); continue
            for t in np.linspace(0, 1, k + 1): Q.append(b + u * f * (1 - t) ** 2 + w * f * t ** 2); R.append(rr[i])
        Q.append(P[-1]); R.append(rr[-1]); Q = np.array(Q); R = np.array(R); T = unit(np.gradient(Q, axis=0) if len(Q) > 2 else np.repeat((Q[1] - Q[0])[None], 2, 0)); u0 = np.asarray(up, float) if up is not None else (V3(0, 1, 0) if abs(T[0][1]) < .9 else V3(1, 0, 0)); rings, NN = [], []; a = np.arange(n) * 2 * np.pi / n + phase; e = u0
        for q, t, w in zip(Q, T, R):
            e = unit(e - t * (e @ t)); f = np.cross(t, e); x, y = np.cos(a), np.sin(a)
            if flat: sq = flat[2] if len(flat) > 2 else 2; k_ = (np.abs(x) ** sq + np.abs(y) ** sq) ** (-1 / sq); px, py = x * k_ * flat[0], y * k_ * flat[1]; nx, ny = np.sign(x) * np.abs(x) ** (sq - 1) / flat[0], np.sign(y) * np.abs(y) ** (sq - 1) / flat[1]
            else: px, py, nx, ny = x, y, x, y
            rings.append(q + w * (px[:, None] * e + py[:, None] * f)); NN.append(nx[:, None] * e + ny[:, None] * f)
        R_ = np.array(rings); m = len(R_); i = np.arange(m * n).reshape(m, n); A, B = i[:-1], i[1:]; A2, B2 = np.roll(A, -1, 1), np.roll(B, -1, 1); F = np.concatenate([np.stack([A, A2, B2], -1).reshape(-1, 3), np.stack([A, B2, B], -1).reshape(-1, 3)]); s.add(mat, R_.reshape(-1, 3), F, np.array(NN).reshape(-1, 3), col, node=node)
        for q, on in ((0, caps[0]), (-1, caps[1])):
            if on: f = np.array([(0, j, j + 1) for j in range(1, n - 1)]); s.add(mat, R_[q], f[:, ::-1] if q == 0 else f, np.broadcast_to(T[q] * (1 if q else -1), (n, 3)), col, node=node)
    def lathe(s, mat, prof, c, ax, n=16, col=0xffffff, sharp=38, node=None, cols=None, arc=None, up=None, T=None):
        """turn a profile of (radius, along) about the axis ax through c"""
        ax = unit(np.asarray(ax, float)); u = np.asarray(up, float) if up is not None else (V3(0, 1, 0) if abs(ax[1]) < .9 else V3(0, 0, 1)); u = unit(u - ax * (u @ ax)); w = np.cross(ax, u); p = np.asarray(prof, float); d = np.diff(p, axis=0); nn = unit(np.stack([d[:, 1], -d[:, 0]], 1)); K, NK, seg = [], [], []
        for i in range(len(d)):
            a = nn[i] if i == 0 or nn[i] @ nn[i - 1] < np.cos(np.radians(sharp)) else unit(nn[i] + nn[i - 1]); b = nn[i] if i == len(d) - 1 or nn[i] @ nn[i + 1] < np.cos(np.radians(sharp)) else unit(nn[i] + nn[i + 1]); seg.append((len(K), len(K) + 1)); K += [p[i], p[i + 1]]; NK += [a, b]
        K, NK = np.array(K), np.array(NK); a0, a1 = arc or (0, 2 * np.pi); m = n + 1 if arc else n; a = a0 + np.arange(m) * (a1 - a0) / n; D = np.cos(a)[:, None] * u + np.sin(a)[:, None] * w; V = (K[:, None, 0, None] * D[None] + K[:, None, 1, None] * ax + np.asarray(c, float)); N = NK[:, None, 0, None] * D[None] + NK[:, None, 1, None] * ax; i = np.arange(len(K) * m).reshape(len(K), m); F = []
        for q, (x, y) in enumerate(seg):
            A, B = i[x], i[y]; A2, B2 = (np.roll(A, -1), np.roll(B, -1)) if not arc else (A[1:], B[1:]); A, B = (A, B) if not arc else (A[:-1], B[:-1])
            if K[y][0] > 1e-6: F.append(np.stack([A, B, B2], -1))
            if K[x][0] > 1e-6: F.append(np.stack([A, B2, A2], -1))
        C = lin(col) if cols is None else np.repeat(np.array([lin(q) for q in cols for _ in (0, 1)])[:, None], m, 1).reshape(-1, 3); s.add(mat, V.reshape(-1, 3), np.concatenate(F), N.reshape(-1, 3), C, node=node, T=None if T is None else T(V.reshape(-1, 3)))
    def plate(s, mat, poly, o, u, v, d, b=.003, col=0xffffff, node=None, back=False, T=None, side=True):
        """a flat shape (a shapely polygon in the u, v plane at o) d thick toward u x v, its edges eased by b"""
        o, u, v = V3(*o), unit(V3(*u)), unit(V3(*v)); w = np.cross(u, v); poly = poly if isinstance(poly, Polygon) else Polygon(poly); inn = poly.buffer(-b, join_style=2) if b else poly; inn = inn if isinstance(inn, Polygon) else max(inn.geoms, key=lambda g: g.area); X = lambda q, h: o + q[:, :1] * u + q[:, 1:] * v + h * w
        q, f = tri(inn); s.add(mat, X(q, d), f, np.broadcast_to(w, (len(q), 3)), col, node=node, T=None if T is None else T(q))
        if back: q, f = tri(poly); s.add(mat, X(q, 0), f[:, ::-1], np.broadcast_to(-w, (len(q), 3)), col, node=node)
        if not side: return
        for hole, (R, r) in enumerate(zip([poly.exterior, *poly.interiors], [inn.exterior, *inn.interiors])):
            a = np.array(R.coords)[:-1]; a = a if (R.is_ccw) else a[::-1]; 
            if hole: a = a[::-1]
            e = np.roll(a, -1, 0) - a; en = unit(np.stack([e[:, 1], -e[:, 0]], 1)); pn = np.roll(en, 1, 0); cs = (en * pn).sum(1); 
            for i in range(len(a)):
                j = (i + 1) % len(a); n0 = unit(en[i] + pn[i]) if cs[i] > .8 else en[i]; n1 = unit(en[i] + en[j]) if cs[j] > .8 else en[i]; m0 = n0 / max(.5, n0 @ en[i]); m1 = n1 / max(.5, n1 @ en[i]); jn0 = unit(en[i] + pn[i]); jn1 = unit(en[i] + en[j]); a0 = a[i] - jn0 * b / max(.4, jn0 @ en[i]); a1 = a[j] - jn1 * b / max(.4, jn1 @ en[i]); W = lambda t: t[0] * u + t[1] * v
                P = [X(a[i][None], 0)[0], X(a[j][None], 0)[0], X(a[j][None], d - b)[0], X(a[i][None], d - b)[0]]; NN = [W(n0), W(n1), W(n1), W(n0)]; F = [(0, 1, 2), (0, 2, 3)]
                if b: P += [X(a1[None], d)[0], X(a0[None], d)[0]]; NN += [w, w]; F += [(3, 2, 4), (3, 4, 5)]
                s.add(mat, P, F, NN, col, node=node)
    def quad(s, mat, a, b, c, d, col=0xffffff, T=None, node=None, both=False):
        P = np.array([a, b, c, d], float); n = np.cross(P[1] - P[0], P[2] - P[0]); s.add(mat, P, [(0, 1, 2), (0, 2, 3)], np.broadcast_to(n, (4, 3)), col, T, node)
        if both: s.add(mat, P, [(0, 2, 1), (0, 3, 2)], np.broadcast_to(-n, (4, 3)), col, T, node)
def tri(poly):
    rings = [np.array(poly.exterior.coords)[:-1]] + [np.array(r.coords)[:-1] for r in poly.interiors]; rings = [r if (q.is_ccw == (i == 0)) else r[::-1] for i, (r, q) in enumerate(zip(rings, [poly.exterior, *poly.interiors]))]; V = np.concatenate(rings); f = earcut.triangulate_float64(V, np.cumsum([len(r) for r in rings]).astype(np.uint32)).reshape(-1, 3).astype(int); a = V[f]; cr = (a[:, 1, 0] - a[:, 0, 0]) * (a[:, 2, 1] - a[:, 0, 1]) - (a[:, 1, 1] - a[:, 0, 1]) * (a[:, 2, 0] - a[:, 0, 0]); f[cr < 0] = f[cr < 0][:, ::-1]; return V, f
def rot(ax, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a); return {'x': np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[ax]
def curve(P, k=(1, 1), step=.02, closed=False, tol=.0007):
    """a smooth line through the points, with only as many points as it needs. k turns its two numbers into metres"""
    P = np.asarray(P, float); Q = P * k
    if closed: Q = np.vstack([Q, Q[:1]])
    if len(Q) == 2: S = np.linspace(Q[0], Q[1], 2)
    else:
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1) ** .5)]; c = CubicSpline(t, Q, bc_type='periodic' if closed else 'natural'); S = c(np.linspace(0, t[-1], max(8, int(np.linalg.norm(np.diff(Q, axis=0), axis=1).sum() / step * 3))))
    S = np.array(LineString(S).simplify(tol).coords); return S / k
# ---- a sheet to cut panels out of
class Off:
    def __init__(s, base, d): s.b, s.d = base, d
    def at(s, uv): P, N = s.b.at(uv); return P - N * s.d, N
def region(surf, poly, us, vs, node_uv=None):
    """cut a shape out of a sheet along its own grid: corner points (u, v) and faces"""
    V, F, n = [], [], 0; a, b, c, d = poly.bounds; pp = prep(poly); us = np.asarray(us); vs = np.asarray(vs); us = us[(us > a) & (us < c)]; vs = vs[(vs > b) & (vs < d)]; us = np.r_[a, us, c]; vs = np.r_[b, vs, d]
    for x0, x1 in zip(us[:-1], us[1:]):
        for y0, y1 in zip(vs[:-1], vs[1:]):
            c = sbox(x0, y0, x1, y1)
            if pp.contains(c): V.append(np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])); F.append(np.array([(0, 1, 2), (0, 2, 3)]) + n); n += 4; continue
            if not pp.intersects(c): continue
            g = poly.intersection(c)
            for q in getattr(g, 'geoms', [g]):
                if q.geom_type != 'Polygon' or q.area < 1e-9: continue
                v, f = tri(q); V.append(v); F.append(f + n); n += len(v)
    V = np.concatenate(V); F = np.concatenate(F); _, i, inv = np.unique(np.round(V * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True); V = V[i]; F = inv.ravel()[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; return V, F
def rim(F):      # the edges only one face uses
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); own = np.tile(np.arange(len(F)), 3); k = np.sort(E, 1); _, i, c = np.unique(k, axis=0, return_index=True, return_counts=True); i = i[c == 1]; return E[i], own[i]
EDGE = [(.0016, .0006, 42), (.0024, .0026, 90), (.0024, .015, 90)]      # out, down, tip of the normal: a rolled panel edge
def panel(kit, mat, surf, poly, us, vs, edge=None, col=0xffffff, node=None, lift=0, grow=None, T=None):
    """edge(mid uv) says what each bit of the border gets: None for nothing, or a list of (out, down, tip) steps"""
    uv, F = region(surf, poly, us, vs); P, N = surf.at(uv); q = np.abs(P[:, 0]) < 1e-4; N = np.where(q[:, None], unit(N * [0, 1, 1]), N); P = P + N * lift; fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); fl = (fn * N[F].sum(1)).sum(1) < 0; F[fl] = F[fl][:, ::-1]; C = col(P, N, uv) if callable(col) else col; kit.add(mat, P, F, N, C, node=node, T=None if T is None else T(uv, P))
    if edge is None: return P, N, uv, F
    E, own = rim(F); mid = uv[E].mean(1); st = [edge(m) for m in mid]; t = unit(P[E[:, 1]] - P[E[:, 0]]); nn = unit(N[E].sum(1)); o = unit(np.cross(t, nn)); ins = P[F[own]].mean(1) - P[E].mean(1); w3 = uv[F[own]].sum(1) - uv[E].sum(1); a2, b2 = uv[E[:, 0]], uv[E[:, 1]]; sd = np.sign((b2 - a2)[:, 0] * (w3 - a2)[:, 1] - (b2 - a2)[:, 1] * (w3 - a2)[:, 0]); o = o * -(sd * (np.sign(((o * ins).sum(1) * sd).sum()) or 1))[:, None]; acc = {}
    for i, (a, b) in enumerate(E):
        if st[i] is None: continue
        for q in (a, b): acc.setdefault((q, id(st[i])), []).append(o[i])
    out = {}; mid_ = np.abs(P[:, 0]) < 1e-4
    for key, v in acc.items():
        d = unit(np.sum(v, 0)); d = d / max(.6, min(d @ w for w in v)); out[key] = d * [0, 1, 1] if mid_[key[0]] else d
    for i, (a, b) in enumerate(E):
        if st[i] is None: continue
        oa, ob = out[(a, id(st[i]))], out[(b, id(st[i]))]; pa, pb, na, nb = P[a], P[b], N[a], N[b]; S = [(0, 0, 0)] + list(st[i]); VV, NN = [], []
        ga, gb = grow(uv[[a, b]]) if grow else (1, 1)      # some edges swell and shrink along their length
        for x, y, tip in S: c, s = np.cos(np.radians(tip)), np.sin(np.radians(tip)); VV += [pa + oa * x * ga - na * y * ga, pb + ob * x * gb - nb * y * gb]; NN += [na * c + unit(oa) * s, nb * c + unit(ob) * s]
        f = []
        for k in range(len(S) - 1): f += [(2 * k, 2 * k + 2, 2 * k + 3), (2 * k, 2 * k + 3, 2 * k + 1)]
        f = np.array(f); VV = np.array(VV); NN = np.array(NN); q = np.cross(VV[f[:, 1]] - VV[f[:, 0]], VV[f[:, 2]] - VV[f[:, 0]]); w = (q * NN[f].sum(1)).sum(1) < 0; f[w] = f[w][:, ::-1]; cc = C if not (isinstance(C, np.ndarray) and C.ndim == 2) else np.concatenate([[C[a], C[b]]] * len(S)); kit.add(mat, VV, f, NN, cc, node=node, T=None if T is None else np.concatenate([T(uv[[a, b]], P[[a, b]])] * len(S)))
    return P, N, uv, F
def shrink(surf, poly, gap):
    """pull each side of a shape in by gap(mid) metres, measured on the sheet itself"""
    def ring(R, hole):
        q = np.array(R.coords)[:-1]; q = q if R.is_ccw else q[::-1]; keep = np.linalg.norm(q - np.roll(q, 1, 0), axis=1) > 1e-7; q = q[keep]; n = len(q); h = 1e-4; P0, N0 = surf.at(q); Pu = (surf.at(q + [h, 0])[0] - surf.at(q - [h, 0])[0]) / 2 / h; Pv = (surf.at(q + [0, h])[0] - surf.at(q - [0, h])[0]) / 2 / h; E, G, FF = (Pu * Pu).sum(1), (Pv * Pv).sum(1), (Pu * Pv).sum(1); g = [gap((q[i] + q[(i + 1) % n]) / 2) for i in range(n)]; out = []
        for i in range(n):
            a, b, c = q[i - 1], q[i], q[(i + 1) % n]; e1, e2 = unit(Pu[i]), None; e2 = unit(Pv[i] - e1 * (Pv[i] @ e1)); J = np.array([[Pu[i] @ e1, Pv[i] @ e1], [Pu[i] @ e2, Pv[i] @ e2]]); d1, d2 = unit(J @ (b - a)), unit(J @ (c - b)); n1, n2 = np.array([-d1[1], d1[0]]), np.array([-d2[1], d2[0]]); s = 1 if np.linalg.det(J) > 0 else 1; g1, g2 = g[i - 1], g[i]
            if hole: n1, n2 = -n1, -n2
            cr = n1[0] * n2[1] - n1[1] * n2[0]
            if abs(cr) > .25: x = np.linalg.solve(np.array([n1, n2]), [g1, g2]); L = np.linalg.norm(x); x = x * min(1, 3 * max(g1, g2, 1e-9) / max(L, 1e-9))
            else: x = unit(n1 + n2) * (g1 + g2) / 2
            out.append(b + np.linalg.solve(J, x))
        return out
    p = Polygon(ring(poly.exterior, False), [ring(r, True) for r in poly.interiors]); p = p if p.is_valid else p.buffer(0); return p if p.geom_type == 'Polygon' else max(p.geoms, key=lambda g: g.area)
def faces(lines, seeds):
    """draw all the lines, then pick out the shape round each seed"""
    P = list(polygonize(unary_union([LineString(l) for l in lines]))); return {k: next((p for p in P if p.contains(Point(s))), None) for k, s in seeds.items()}
