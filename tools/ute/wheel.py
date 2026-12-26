# one wheel, its face toward +X: an all-terrain tyre with real tread blocks on a black six-twin-spoke alloy
import numpy as np
from lib import *
from cab import blob
R, W, RIM = .3875, .272, .232
def build(K):
    K.node = 'wheel'; h = W / 2; RB = 0x1b1b1c; G = R - .0095
    K.lathe('trim', [(RIM - .004, -h + .022), (RIM + .010, -h + .008), (RIM + .045, -h - .006), (R - .055, -h - .008), (R - .028, -h + .002), (G - .004, -h + .020), (G, -h + .040), (G, h - .040), (G - .004, h - .020), (R - .028, h - .002), (R - .055, h + .008), (RIM + .045, h + .006), (RIM + .010, h - .008), (RIM - .004, h - .022)], (0, 0, 0), (1, 0, 0), 36, RB, sharp=70)
    n = 28
    def block(x, a, w, l, tw=0., drop=None):      # x across, a round; w across, l along the tread
        P = []; ca, sa = np.cos(np.radians(tw)), np.sin(np.radians(tw))
        for rr, k in ((G - .004, 1.06), (R, 1.)):
            for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                px, pt = u * w / 2 * k, v * l / 2 * k; q, t = px * ca - pt * sa, px * sa + pt * ca; e = max(0, abs(x + q) - (h - .035)); r_ = rr - e * .22 - e * e * 4.5; th = a + t / R; P.append((x + q, r_ * np.cos(th), r_ * np.sin(th)))
        P = np.array(P); F = [(4, 5, 6), (4, 6, 7)] + [f for i in range(4) for f in ((i, (i + 1) % 4, 4 + (i + 1) % 4), (i, 4 + (i + 1) % 4, 4 + i))]; F = np.array(F); c = P.mean(0) - V3(0, np.cos(a), np.sin(a)) * .02; T3 = P[F]; fn = np.cross(T3[:, 1] - T3[:, 0], T3[:, 2] - T3[:, 0]); w_ = (fn * (T3.mean(1) - c)).sum(1) < 0; F[w_] = F[w_][:, ::-1]; K.add('trim', P, F, None, 0x202021)
    for i in range(n):
        a = i * 2 * np.pi / n; s = 2 * np.pi * R / n
        for sg in (1, -1): b = a + (np.pi / n if sg < 0 else 0); block(sg * .110, b + .010, .046, s * (.66 if i % 2 else .56), sg * 6); block(sg * .062, b + np.pi / n, .040, s * .62, sg * -16)
        block(.004, a + np.pi / n * .5, .062, s * .58, 24 if i % 2 else 14)
        for sg in (1, -1):      # biters on the shoulder
            b = a + (np.pi / n if sg < 0 else 0) + .010; l = s * (.60 if i % 2 else .42); d = .034 if i % 2 else .024; c = V3(sg * (h - .004), (R - .026) * np.cos(b), (R - .026) * np.sin(b)); u, r_ = V3(0, -np.sin(b), np.cos(b)), V3(0, np.cos(b), np.sin(b)); K.quad('trim', c - u * l / 2 - r_ * d * .6 + V3(sg * .0085, 0, 0), c + u * l / 2 - r_ * d * .6 + V3(sg * .0085, 0, 0), c + u * l / 2 + r_ * d * .52 + V3(-sg * .006, 0, 0), c - u * l / 2 + r_ * d * .52 + V3(-sg * .006, 0, 0), 0x232324)
    # rim: barrel, lip, twin spokes, cap and nuts
    BK, BD = 0x1d1e20, 0x0c0d0e; f = .100; K.lathe('trim', [(RIM - .002, h - .024), (RIM - .009, h - .021), (RIM - .017, h - .028), (RIM - .021, h - .050), (RIM - .040, -.03), (RIM - .040, -h + .03)], (0, 0, 0), (1, 0, 0), 36, BK, sharp=50); K.lathe('trim', [(RIM - .035, -h + .03), (.0, -h + .03)], (0, 0, 0), (1, 0, 0), 20, BD); K.lathe('trim', [(.155, -.030), (.155, -.012), (0, -.012)], (0, 0, 0), (1, 0, 0), 24, 0x4a4a4b)
    K.box('trim', (-.01, .02, -.135), (.07, .16, .055), .012, 0x26272a)
    for i in range(6):
        a = i * np.pi / 3; u, t = V3(0, np.cos(a), np.sin(a)), V3(0, -np.sin(a), np.cos(a)); ax = V3(1, 0, 0)
        for sg in (1, -1):
            rs = []
            for r_, o, w, x, d in ((.045, .012, .010, f - .030, .030), (.090, .0165, .0100, f - .020, .034), (.150, .021, .0095, f - .008, .036), (RIM - .020, .0275, .0105, f + .004, .040)): c = u * r_ + t * sg * o; rs.append([c + t * -w + ax * (x - d), c + t * w + ax * (x - d), c + t * w + ax * (x - .004), c + t * (w - .0035) + ax * x, c - t * (w - .0035) + ax * x, c - t * w + ax * (x - .004)])
            K.loft('trim', rs, BK, caps=(0, 0), soft=38)
        K.add('trim', [u * .05 + t * -.02 + ax * (f - .044), u * .05 + t * .02 + ax * (f - .044), u * (RIM - .02) + t * .022 + ax * (f - .012), u * (RIM - .02) - t * .022 + ax * (f - .012)], [(0, 1, 2), (0, 2, 3)], np.broadcast_to(ax, (4, 3)), 0x121315)
        b = a + np.pi / 6; K.lathe('trim', [(.0095, f - .045), (.0095, f - .012), (.006, f - .008), (0, f - .008)], (0, np.cos(b) * .0565, np.sin(b) * .0565), (1, 0, 0), 6, 0x55565a)
    K.lathe('trim', [(.078, f - .05), (.076, f - .032), (.040, f - .024), (.036, f - .008), (.030, f - .001), (0, f + .001)], (0, 0, 0), (1, 0, 0), 18, 0x222326, sharp=30); K.node = 'body'
