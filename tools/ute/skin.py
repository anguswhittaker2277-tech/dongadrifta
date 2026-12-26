# the ute's skin, as fitted through the scan, that panels are cut out of. Places on it are (z along the ute, angle round it)
import numpy as np, cv2
from scipy.ndimage import gaussian_filter1d
from scipy.interpolate import CubicSpline, RectBivariateSpline
import os, trace as T
measured = lambda f: {k: v.astype(float) for k, v in np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), f)).items()}
class Skin:
    def __init__(s):
        D = measured('shell.npz'); r, z, a, yc = D['r'], D['z'], D['a'], D['yc']; s.r0, s.z, s.a0, s.yc0 = r, z, a, yc; s.dz = z[1] - z[0]; ar = np.radians(a)
        s.yc = gaussian_filter1d(yc, 14, mode='nearest'); s.a = np.arange(-38, 131, 1.0); s.r = np.full((len(z), len(s.a)), np.nan)      # measured from a line with no kinks in it
        for i in range(len(z)):
            x, y = r[i] * np.cos(ar), yc[i] + r[i] * np.sin(ar) - s.yc[i]; b = np.degrees(np.arctan2(y, x)); q = np.hypot(x, y); b[-1] = 90; o = np.r_[b, 180 - b[-2::-1]]; q = np.r_[q, q[-2::-1]]; k = np.r_[True, np.diff(o) > 1e-6]; c = CubicSpline(o[k], q[k]); ok = (s.a >= o[0]) & (s.a <= o[-1]); s.r[i, ok] = c(s.a[ok])
        m = np.zeros((len(a), len(z)), np.uint8); P = T.SCREEN + [(2.97, 90)]; cv2.fillPoly(m, [np.round(np.array([[(u - z[0]) / s.dz, (v - a[0])] for u, v in P])).astype(np.int32)], 1); m = cv2.dilate(m, np.ones((3, 3), np.uint8)).T > 0; s.ok = np.zeros_like(s.r, bool)
        for i in range(len(z)): f = np.interp(s.a, *[np.r_[s.conv([(z[i], v) for v in a])[:, 1], 180 - s.conv([(z[i], v) for v in a[-2::-1]])[:, 1]], np.r_[m[i], m[i][-2::-1]].astype(float)]); s.ok[i] = (f < .5) & np.isfinite(s.r[i])
        s.r = np.nan_to_num(s.r); B = measured('bonnet.npz'); f = RectBivariateSpline(B['x'], B['z'], B['y']); s.top = lambda x, z: f.ev(np.abs(x), z); t = np.radians(s.a); up = np.minimum(t, np.pi - t); ease = lambda k: np.clip(k, 0, 1) ** 2 * (3 - 2 * np.clip(k, 0, 1))      # the front of the bonnet: its height by how far across and along , eased into the rest
        for i in np.nonzero(s.z > 3.42)[0]:
            w = ease((s.z[i] - 3.42) / .16) * ease((np.degrees(up) - 13) / 3); lo, hi = np.full(len(t), .1), np.full(len(t), 1.2)
            for _ in range(30): m = (lo + hi) / 2; over = s.yc[i] + m * np.sin(up) > s.top(np.minimum(m * np.cos(up), .86), s.z[i]); hi = np.where(over, m, hi); lo = np.where(over, lo, m)
            k = w > 0; s.r[i, k] = (s.r[i] * (1 - w) + m * w)[k]; s.ok[i, w > .5] = True
    def conv(s, P):      # the traced lines were read off the first map
        P = np.asarray(P, float); u = np.clip((P[:, 0] - s.z[0]) / s.dz, 0, len(s.z) - 1.001); v = np.clip(P[:, 1] - s.a0[0], 0, len(s.a0) - 1.001); i, j = u.astype(int), v.astype(int); f, g = u - i, v - j; R = (s.r0[i, j] * (1 - f) + s.r0[i + 1, j] * f) * (1 - g) + (s.r0[i, j + 1] * (1 - f) + s.r0[i + 1, j + 1] * f) * g; t = np.radians(P[:, 1]); y = np.interp(P[:, 0], s.z, s.yc0) + R * np.sin(t) - np.interp(P[:, 0], s.z, s.yc); a = np.degrees(np.arctan2(y, R * np.cos(t))); return np.c_[P[:, 0], np.where(P[:, 1] > 90, P[:, 1], a)]
    def at(s, uv, h=4, sig=1.5):
        uv = np.atleast_2d(np.asarray(uv, float)); out = np.zeros((len(uv), 3))
        for k in range(0, len(uv), 4000):
            q = uv[k:k + 4000]; u = (q[:, 0] - s.z[0]) / s.dz; v = q[:, 1] - s.a[0]; i0 = np.clip(np.round(u).astype(int), h, len(s.z) - 1 - h); j0 = np.clip(np.round(v).astype(int), h, len(s.a) - 1 - h); o = np.arange(-h, h + 1); I = i0[:, None, None] + o[None, :, None]; J = j0[:, None, None] + o[None, None, :]; I, J = np.broadcast_arrays(I, J); I = I.reshape(len(q), -1); J = J.reshape(len(q), -1); x, y = I - u[:, None], J - v[:, None]; w = np.exp(-(x * x + y * y) / 2 / sig ** 2) * s.ok[I, J] + 1e-12; A = np.stack([np.ones_like(x), x, y, x * x, x * y, y * y], -1); M = np.einsum('nki,nk,nkj->nij', A, w, A) + np.eye(6) * 1e-10; b = np.einsum('nki,nk,nk->ni', A, w, s.r[I, J]); out[k:k + 4000] = np.linalg.solve(M, b[..., None])[..., :3, 0]
        r, rz, ra = out[:, 0], out[:, 1] / s.dz, out[:, 2] * 180 / np.pi; t = np.radians(uv[:, 1]); c, n = np.cos(t), np.sin(t); y0 = np.interp(uv[:, 0], s.z, s.yc); yz = np.interp(uv[:, 0], s.z, np.gradient(s.yc, s.dz)); P = np.c_[r * c, y0 + r * n, uv[:, 0]]; Pz = np.c_[rz * c, yz + rz * n, np.ones(len(uv))]; Pa = np.c_[ra * c - r * n, ra * n + r * c, 0 * r]; N = np.cross(Pa, Pz); N /= np.linalg.norm(N, axis=1, keepdims=True); N *= np.sign(N[:, :1] * c[:, None] + N[:, 1:2] * n[:, None]); return P, N
    def ang(s, x, z): return np.degrees(np.arctan2(s.top(x, z) - np.interp(z, s.z, s.yc), x))      # round to where the bonnet is x across
    def th(s, z, y):      # the angle where the side of the ute is at height y
        t = np.arange(-40, 24, .25); Y = s.at(np.c_[np.full_like(t, z), t])[0][:, 1]; return float(np.interp(y, Y, t))
if __name__ == '__main__':
    S = Skin(); np.set_printoptions(precision=3, suppress=True); f = lambda n, P: print(n, '\n', np.c_[P, S.at(S.conv(P))[0]])
    f('screen outline', T.SCREEN); f('glass bottom', T.GLASSLOW); f('bonnet edge', T.BONNET); f('lead', [(3.8, 17), (3.86, 19.5), (3.9, 22.5), (3.93, 28), (3.955, 39), (3.975, 60), (3.985, 90)]); f('door front', T.DOORF); f('arch', T.ARCH); f('dlo', T.DLO[::2])
    P, N = S.at(S.conv([(1.8, 0), (1.8, 30), (2.2, 90), (3.1, 0), (3.1, 60), (2.19, 60)])); print(N); print('sill angle', [round(S.th(z, .53), 2) for z in (.7, 1.5, 2.2, 2.6)], [S.at([(z, S.th(z, .53))])[0][0, 0].round(3) for z in (.7, 1.5, 2.2, 2.6)])
