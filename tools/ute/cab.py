# the rest of the cab: windscreen, wipers, back wall, sills, handles, mirrors, wheel arches and what's underneath
import numpy as np
from lib import *
from body import S, L, ks, C, US, VS, WHITE, CUT, ROLL, swaps, near, paint, grime, style
class Patch:      # a sheet through a grid of points
    def __init__(s, u, v, P): s.f = [RectBivariateSpline(u, v, P[..., i], kx=min(3, len(u) - 1), ky=min(3, len(v) - 1), s=0) for i in range(3)]; s.sg = 1; m = (u[0] + u[-1]) / 2, (v[0] + v[-1]) / 2; s.u, s.v = u, v
    def at(s, uv):
        uv = np.atleast_2d(uv); P = np.stack([f.ev(uv[:, 0], uv[:, 1]) for f in s.f], 1); a = np.stack([f.ev(uv[:, 0], uv[:, 1], dx=1) for f in s.f], 1); b = np.stack([f.ev(uv[:, 0], uv[:, 1], dy=1) for f in s.f], 1); return P, unit(np.cross(a, b)) * s.sg
    def find(s, want, n=160):      # the (u, v) nearest a place given by some of x, y, z
        if not hasattr(s, 'g'): U, W = np.meshgrid(np.linspace(s.u[0], s.u[-1], n * 2), np.linspace(s.v[0], s.v[-1], n), indexing='ij'); s.g = np.c_[U.ravel(), W.ravel()]; s.gp = s.at(s.g)[0]
        d = sum((s.gp[:, 'xyz'.index(k)] - v) ** 2 for k, v in want.items()); q = s.g[d.argmin()].copy(); h = 1e-4
        for _ in range(6):
            P = s.at(q[None])[0][0]; e = np.array([want[k] - P['xyz'.index(k)] for k in want]); J = np.array([[(s.at((q + o)[None])[0][0] - P)['xyz'.index(k)] / h for o in ([h, 0], [0, h])] for k in want]); q = np.clip(q + np.linalg.lstsq(J, e, rcond=None)[0], (s.u[0], s.v[0]), (s.u[-1], s.v[-1]))
        return q
def spl(P, n): P = np.asarray(P, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1) ** .7)]; return CubicSpline(t, P)(np.linspace(0, t[-1], n))
def screen():      # stretched between the roof, the pillars and the scuttle
    q = C([(2.215, 45.2), (2.3, 40.7), (2.4, 36.6), (2.5, 33), (2.6, 29.5), (2.7, 26), (2.752, 24.75)]); P, N = S.at(q); t = unit(np.gradient(P, axis=0)); o = np.cross(t, N); o *= -np.sign(o[:, :1]); side = spl(P + o * .005 - N * .0015, 21)
    top = [side[0]] + [S.at([(2.2, a)])[0][0] + [0, -.004, .004] for a in (50, 60, 75, 90)]; top[-1][0] = 0; bot = [side[-1], (.705, 1.322, 2.774), (.6, 1.307, 2.789), (.35, 1.302, 2.807), (0, 1.302, 2.815)]; n = 25; m = 21; T = spl(top[::-1], n); B = spl(bot[::-1], n)
    t = np.linspace(0, 1, m); Le = side[::-1]; Ce = B[0] * (1 - t)[:, None] + T[0] * t[:, None] + np.array([0, .8, .6]) * .02 * (4 * t * (1 - t))[:, None]; s_ = np.linspace(0, 1, n); G = np.zeros((n, m, 3))
    for i in range(n): G[i] = (1 - t)[:, None] * B[i] + t[:, None] * T[i] + (1 - s_[i]) * Ce + s_[i] * Le - ((1 - s_[i]) * (1 - t)[:, None] * B[0] + s_[i] * (1 - t)[:, None] * B[-1] + (1 - s_[i]) * t[:, None] * T[0] + s_[i] * t[:, None] * T[-1])
    p = Patch(s_, t, G); p.sg = np.sign(p.at([(.5, .5)])[1][0, 2]); return p, B
def blob(K, mat, c, d, e=(.5, .5), n=14, m=9, col=0, clip=None, node=None):      # a rounded lump
    a = np.arange(n) * 2 * np.pi / n; b = np.linspace(-np.pi / 2, np.pi / 2, m); f = lambda w, k: np.sign(w) * np.abs(w) ** k; A, B = np.meshgrid(a, b, indexing='ij'); X = np.stack([f(np.cos(B), e[0]) * f(np.cos(A), e[1]), f(np.cos(B), e[0]) * f(np.sin(A), e[1]), f(np.sin(B), e[0])], -1); q = np.stack([f(np.cos(B), 2 - e[0]) * f(np.cos(A), 2 - e[1]), f(np.cos(B), 2 - e[0]) * f(np.sin(A), 2 - e[1]), f(np.sin(B), 2 - e[0])], -1); P = X * d; N = unit(q / d)
    if clip: P, N = clip(P, N)
    K.grid(mat, P + np.asarray(c), col, wrap=True, N=N, node=node)
def build(K, info):
    p, B = screen(); W = sbox(0, 0, 1, 1); us, vs = np.linspace(0, 1, 9), np.linspace(0, 1, 8); K.two = True; inn = Polygon(np.r_[[(0, .085)], [(.80, .085), (.90, .10), (.945, .15), (.952, .25), (.945, .80), (.92, .89), (.86, .925)], [(0, .925)]])
    edge = lambda m: None if m[0] < .002 else swaps([(.001, .0006, 45), (.0015, .006, 90)]); panel(K, 'glass', p, W, us, vs, edge, 0xffffff); panel(K, 'trim', Off(p, .0035), W.difference(inn), us, vs, None, 0x08090a)
    info['screen'] = p
    # scuttle: from under the glass to under the bonnet's back edge
    n = 13; x = np.linspace(0, .752, n); back = LineString(np.array([p.at([(s, .02)])[0][0] for s in np.linspace(0, 1, 40)])[:, [0, 1]]); g = np.array([p.at([(s, .015)])[0][0] for s in np.linspace(0, 1, 60)]); q = C([(2.976, 90), (2.973, 70), (2.966, 55), (2.955, 45), (2.94, 38), (2.92, 33), (2.895, 29), (2.87, 26.2), (2.84, 24.6), (2.80, 24.0)]); e = np.array([S.at(q)[0]])[0]; gx = lambda A, i: np.interp(x, A[:, 0], A[:, i]); e = e[np.argsort(e[:, 0])]
    A0 = np.c_[x, gx(g, 1) - .010, gx(g, 2) - .02]; A1 = np.c_[x, gx(g, 1) - .014, gx(g, 2) + .025]; A2 = np.c_[x, (gx(g, 1) + gx(e, 1)) / 2 - .026, (gx(g, 2) + gx(e, 2)) / 2 + .01]; A3 = np.c_[x, gx(e, 1) - .017, gx(e, 2) + .012]; A4 = np.c_[x, gx(e, 1) - .05, gx(e, 2) + .05]
    G = np.stack([A0, A1, A2, A3, A4], 1); N = np.cross(np.gradient(G, axis=1), np.gradient(G, axis=0)); N *= np.sign(N[..., 1:2]); K.grid('trim', G, 0x131415, N=N)
    K.two = False
    # wipers: right-hand drive, so both park toward the left
    for (px, ax, r0) in ((-.44, .06, .56), (.13, .58, .48)):
        s0, s1 = [p.at([(abs(q) / .755, .052)]) for q in (px, ax)]; f = lambda q, v, h: (lambda P, N: P[0] * [np.sign(q) or 1, 1, 1] + N[0] * [np.sign(q) or 1, 1, 1] * h)(*p.at([(min(1, abs(q) / .755), v)])); piv = f(px, .0, .004) + [0, -.01, .03]; mid = (px * .62 + ax * .38); K.tube('trim', [piv, f(px * .8 + ax * .2, .02, .03), f(mid, .06, .022)], [.009, .007, .005], 6, 0x141517, fil=.05); K.lathe('trim', [(.019, -.02), (.016, .014), (0, .018)], piv, (0, .8, .6), 10, 0x141517)
        a, b = mid - r0 * .52, mid + r0 * .52; bl = [f(q, .058 + .012 * (i / 6), .010) for i, q in enumerate(np.linspace(a, b, 7))]; K.tube('trim', bl, .0065, 5, 0x101112, fil=0)
    # ---- back wall of the cab
    zb = .64 - .042; t = np.r_[np.arange(-34, 40, 6), np.arange(40, 60, 2.5), 65, 75, 90.]; P, N = S.at(np.c_[np.full_like(t, .64), t]); o = unit(N * [1, 1, 0]); q = (P - o * .0415)[:, :2]; q[-1, 0] = 0; lo = [(q[0, 0], .455), (0, .455)]; half = [tuple(v) for v in q] + [(0, .455), (q[0, 0], .455)]; hull = unary_union([Polygon(half).buffer(1e-6), Polygon([(-a, b) for a, b in half]).buffer(1e-6)]).simplify(.0004); win = sbox(-.53, 1.36, .53, 1.62).buffer(.045); K.plate('paint', hull.difference(win), (0, 0, zb + .001), (-1, 0, 0), (0, 1, 0), .001, 0, 0xd8d8d4, side=False); K.plate('trim', win.buffer(.004).difference(win.buffer(-.02)), (0, 0, zb + .001), (-1, 0, 0), (0, 1, 0), .006, .002, 0x0c0d0e); K.plate('glass', win.buffer(-.012), (0, 0, zb + .003), (-1, 0, 0), (0, 1, 0), .001, 0, 0xffffff, side=False)
    K.two = True
    # ---- sills
    z = np.r_[np.linspace(.60, 2.62, 9), 2.70]; xs = np.array([S.at([(a, S.th(a, .53))])[0][0, 0] for a in z]); R = np.stack([np.c_[xs - .004, np.full(10, .524), z], np.c_[xs - .004, np.full(10, .500), z], np.c_[xs - .014, np.full(10, .470), z], np.c_[xs - .05, np.full(10, .452), z], np.c_[xs - .20, np.full(10, .449), z]], 1); N = np.cross(np.gradient(R, axis=0), np.gradient(R, axis=1)); N *= np.sign((N * [1, -.4, 0]).sum(-1, keepdims=True)); f = grime(R.reshape(-1, 3))[:, None] * .6; K.grid('paint', R, lin(WHITE) * (1 - f) + lin(0x9a7657) * f, N=N)
    # ---- door handles, body colour, each over a dished dark cup
    for nd, z0, z1, a in (('door_R*', .765, .985, 2.6), ('door_F*', 1.665, 1.885, 1.4)):
        c = C([((z0 + z1) / 2, a)])[0]; zc, th = c; e = Point(0, 0).buffer(1, 12); from shapely.affinity import scale, translate; cup = translate(scale(e, .052, 1.45), zc - .012, th - .05); panel(K, 'trim', S, cup, [zc], [th], None, 0x3c3d3d, nd, lift=.0008); at = lambda z, h, dy=0: (lambda P, N: P[0] + N[0] * h + [0, dy, 0])(*S.at([(z, th)])); z0, z1 = zc - .11, zc + .11
        K.tube('paint', [at(z0 - .004, -.004), at(z0 + .014, .018), at(z0 + .05, .027), at(zc, .030), at(z1 - .05, .027), at(z1 - .014, .018), at(z1 + .004, -.004)], 1, 8, 0xe2e2de, fil=.02, k=2, flat=(.0145, .009, 2.6), up=(0, 1, 0), node=nd)
        K.lathe('trim', [(.0075, -.002), (.0075, .003), (0, .004)], at(z1 - .012, .026), S.at([(zc, th)])[1][0], 8, 0x77797a, node=nd) if nd[5] == 'F' else None
    # ---- mirrors
    def clip(P, N):      # domed over the top and swept up underneath toward its outer end, with a flat back for the glass
        k = P[..., 2] < -.045; P = P.copy(); N = N.copy(); P[k, 2] = -.045; N[k] = [0, 0, -1]; x = P[..., 0] / .128; o = np.clip((x + .25) / 1.25, 0, 1) ** 1.7; i = np.clip((-.35 - x) / .65, 0, 1) ** 2; P[..., 1] *= np.where(P[..., 1] > 0, 1 - .42 * o - .30 * i, 1 - .50 * o); P[..., 1] += .012 * (1 - x * x); P[..., 2] += .030 * (x + .1) * -1 - .010 * o; N[..., 0] += .35 * o * np.sign(P[..., 1]) * np.abs(N[..., 1]); return P, unit(N)
    blob(K, 'trim', (.955, 1.340, 2.485), np.array([.128, .090, .085]), (.62, .55), 22, 13, 0x141517, clip, 'door_F*'); a = np.radians(np.linspace(-24, 74, 9)); q = np.stack([np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .55 * .128, 0 * a + .001, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .55 * .085], 1); q = clip(q, np.zeros_like(q) + [0., 1, 0])[0]; K.tube('trim', q + [.955, 1.340, 2.485], .0085, 6, 0xc3c8cc, fil=0, up=(0, 1, 0), node='door_F*'); K.tube('trim', [(.80, 1.288, 2.515), (.87, 1.287, 2.51), (.93, 1.292, 2.50)], [1, .9, .9], 8, 0x17181a, flat=(.022, .045, 3), up=(0, 1, 0), node='door_F*'); K.plate('decal', Polygon([(-.092, -.038), (-.092, .036), (-.045, .058), (.045, .070), (.088, .062), (.098, .030), (.094, -.056), (.02, -.062)]).buffer(.010), (.955, 1.341, 2.430), (-1, 0, .27), (0, 1, 0), .001, 0, 0xffffff, 'door_F*', side=False, T=lambda q: uvbox('mirror', (q[:, 0] + .11) / .22, (q[:, 1] + .076) / .152))
    # ---- wheel arches: black liners, and the inside of the guards
    w = (.9, .3875, 3.1672); K.lathe('trim', [(.525, -.02), (.525, -.36)], w, (1, 0, 0), 18, 0x0d0d0e, arc=(np.radians(-104), np.radians(66)), up=(0, 1, 0)); K.two = False
    ca = [(.54 * np.cos(a), .54 * np.sin(a)) for a in np.linspace(-.1, np.pi + .1, 18)]
    # ---- floor and running gear
    K.box('trim', (0, .475, 1.66), (1.62, .05, 2.14), .008, 0x101011); K.box('trim', (0, .74, 2.78), (1.50, .56, .04), .008, 0x0f0f10); K.box('trim', (0, .60, 3.42), (1.02, .42, 1.22), .02, 0x0c0c0d)
    for sg in (1, -1): K.box('trim', (sg * .44, .565, .79), (.085, .13, 3.90), .008, 0x17171a); K.box('trim', (sg * .44, .60, 3.35), (.085, .14, 1.45), .008, 0x17171a); K.tube('trim', [(sg * .44, .50, .66), (sg * .44, .33, .16), (sg * .44, .315, -.1), (sg * .44, .50, -.66)], 1, 6, 0x1b1b1d, fil=.2, k=3, flat=(.028, .035, 5)); K.tube('trim', [(sg * .40, .66, -.30), (sg * .50, .34, -.06)], .024, 7, 0x3a3b3d); K.box('trim', (sg * .44, .375, .02), (.10, .10, .12), .01, 0x141415); K.tube('trim', [(sg * .30, .44, 3.05), (sg * .66, .35, 3.17)], .035, 7, 0x19191a); K.tube('trim', [(sg * .30, .44, 3.32), (sg * .66, .35, 3.18)], .03, 7, 0x19191a); K.tube('trim', [(sg * .52, .74, 3.17), (sg * .62, .42, 3.17)], .05, 8, 0x2a2b2d)
    K.tube('trim', [(-.66, .3875, 0), (.66, .3875, 0)], .042, 8, 0x161617); blob(K, 'trim', (.04, .385, .015), np.array([.15, .145, .165]), (.8, .8), 10, 7, 0x19191b); K.tube('trim', [(.04, .40, .15), (.02, .52, 1.9)], .035, 7, 0x1d1d1f); K.tube('trim', [(-.24, .46, 2.6), (-.27, .43, 1.2), (-.25, .44, .5), (-.29, .56, .12), (-.29, .54, -.5), (-.62, .47, -.98)], .029, 8, 0x4a4038, fil=.12)
UV = {}
def uvbox(n, a, b):      # a place in the picture sheet, 0..1 across and up a named part of it
    x0, y0, x1, y1 = UV[n]; return np.c_[x0 + (x1 - x0) * np.clip(a, 0, 1), y1 + (y0 - y1) * np.clip(b, 0, 1)]
