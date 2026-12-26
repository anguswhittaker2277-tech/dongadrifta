# the alloy tray and everything on it, the lights at the back, the flaps and the tow bar
import numpy as np
from lib import *
from body import WHITE, swaps, grime
from cab import uvbox, blob
AL, AL2, AL3 = 0xb9b7b3, 0xa3a19d, 0x8b8985; RAKE = .022; FLOOR = 1.045
def rake(V): V = np.array(V, float); V[:, 1] += RAKE * (-.6 - V[:, 2]); return V
def dusty(c, P, k=.5, top=1.02):      # the same dust as on the doors
    f = np.clip((top - P[:, 1]) / .5, 0, 1)[:, None] * k; return lin(c) * (1 - f) + lin(0x9a7657) * f
def build(K, info):
    K.warp = rake; side = [(.985, 1.319), (.988, 1.264), (.979, 1.254), (.979, 1.230), (.988, 1.219), (.991, 1.152), (.982, 1.138), (.982, 1.064), (.977, 1.056), (.977, 1.036), (.984, 1.027), (.984, .952), (.974, .934), (.957, .934), (.957, 1.319)]
    K.two = True
    # drop sides: a ribbed extrusion, cut in lengths so the light can change along it
    for a, b in zip(np.linspace(.485, -1.385, 9)[:-1], np.linspace(.485, -1.385, 9)[1:]):
        p = np.array(side); n = len(p); V = np.r_[np.c_[p, np.full(n, a)], np.c_[p, np.full(n, b)]]; F = []
        for i in range(n): j = (i + 1) % n; F += [(i, j, n + j), (i, n + j, n + i)]
        c = p.mean(0); V3_ = V[np.array(F)]; fn = np.cross(V3_[:, 1] - V3_[:, 0], V3_[:, 2] - V3_[:, 0]); e = np.repeat(np.roll(p, -1, 0) - p, 2, 0); out = np.c_[-e[:, 1], e[:, 0], 0 * e[:, 0]]; F = np.array(F); w = (fn * out).sum(1) < 0; F[w] = F[w][:, ::-1]; K.add('alloy', V, F, None, dusty(AL, V, .35), soft=35)
    K.plate('alloy', side, (0, 0, .485), (1, 0, 0), (0, 1, 0), .003, 0, AL2); K.box('alloy', (.966, 1.137, -1.402), (.046, .415, .040), .004, AL2)
    for z in (.0, -.955): K.box('alloy', (.990, 1.018, z), (.016, .052, .075), .004, 0xc9c8c4); K.tube('trim', [(.997, 1.034, z), (1.012, 1.010, z), (1.010, .960, z)], .0065, 6, 0x50504e); K.box('alloy', (.970, .925, z), (.03, .05, .05), .004, AL3)
    K.tube('alloy', [(.945, .885, .46), (.945, .885, -1.38)], 1, 4, dusty(AL2, np.array([[0, .885, 0]]), .3)[0], flat=(.018, .016, 8), up=(0, 1, 0), phase=np.pi / 4)
    for z in (.36, .05, -.27, -.42, -.9, -1.2): K.box('alloy', (.945, .912, z), (.022, .05, .045), .003, AL3)
    K.two = False
    # tailgate
    gate = [(z + .985 * 0, y) for z, y in side]; p = np.array([(-(x - .985) - 1.430 + .0, y) for x, y in side]) * [1, 1]; p[:, 0] = -1.424 - (np.array(side)[:, 0] - .985)
    for a, b in zip(np.linspace(-.943, .943, 8)[:-1], np.linspace(-.943, .943, 8)[1:]):
        n = len(p); V = np.r_[np.c_[np.full(n, a), p[:, 1], p[:, 0]], np.c_[np.full(n, b), p[:, 1], p[:, 0]]]; F = []
        for i in range(n): j = (i + 1) % n; F += [(i, j, n + j), (i, n + j, n + i)]
        F = np.array(F); T3 = V[F]; fn = np.cross(T3[:, 1] - T3[:, 0], T3[:, 2] - T3[:, 0]); e = np.repeat(np.roll(p, -1, 0) - p, 2, 0); out = np.c_[0 * e[:, 0], e[:, 0], -e[:, 1]]; out = out * -1; w = (fn * out).sum(1) < 0; F[w] = F[w][:, ::-1]; K.add('alloy', V, F, None, dusty(AL, V, .35), soft=35)
    for x in (-.55, .55): K.box('alloy', (x, 1.02, -1.432), (.075, .052, .016), .004, 0xc9c8c4); K.tube('trim', [(x, 1.036, -1.439), (x, 1.012, -1.454), (x, .962, -1.452)], .0065, 6, 0x50504e)
    # floor (on the picture sheet), front board, bearers
    n = 13; x = np.linspace(-.957, .957, n); z = np.linspace(.485, -1.396, n); G = np.stack(np.meshgrid(x, z, indexing='ij'), -1); P = np.stack([G[..., 0], np.full((n, n), FLOOR), G[..., 1]], -1); K.grid('decal', P, N=np.broadcast_to(V3(0, 1, 0), P.shape), T=uvbox('floor', (P[..., 0].ravel() + .957) / 1.914, (P[..., 2].ravel() + 1.396) / 1.881)); K.box('alloy', (0, FLOOR - .022, -.455), (1.91, .036, 1.88), .003, AL3)
    K.box('alloy', (0, 1.17, .472), (1.91, .27, .022), .003, AL2)
    for z in (.40, .02, -.36, -.74, -1.12): K.box('alloy', (0, .962, z), (1.86, .085, .05), .004, 0x6e6c69)
    for sg in (1, -1): K.box('trim', (sg * .44, .885, -.46), (.07, .10, 1.78), .004, 0x232426)
    # headboard: posts leaning in with the cab, a top rail, steel mesh
    for sg in (1, -1): K.loft('alloy', [[(sg * (c + a * .041), y, .462 + b * .038) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for c, y in ((.940, 1.0), (.930, 1.33), (.752, 1.962))], AL, soft=30)
    K.box('alloy', (0, 1.945, .462), (1.60, .05, .07), .005, AL); K.box('alloy', (0, 1.330, .462), (1.80, .045, .05), .004, AL2)
    xe = lambda y: np.interp(y, [1.33, 1.962], [.895, .715])
    for y in np.arange(1.385, 1.92, .0565): K.box('trim', (0, y, .4635), (2 * xe(y), .0065, .004), 0, 0x1a1b1c)
    for q in np.arange(-.868, .87, .062): y1 = 1.925 if abs(q) < .722 else 1.33 + (.895 - abs(q)) / (.895 - .715) * .632; K.box('trim', (q, (1.345 + y1) / 2, .4595), (.0065, y1 - 1.345, .004), 0, 0x1a1b1c)
    # work lights either side of the roof
    for sg in (1, -1): K.tube('trim', [(sg * .775, 1.765, .50), (sg * .75, 1.765, .575)], .012, 6, 0x151617); K.box('trim', (sg * .745, 1.818, .598), (.135, .105, .055), .008, 0x131415); K.plate('decal', sbox(-.058, -.043, .058, .043), (sg * .745, 1.818, .626), (1, 0, 0), (0, 1, 0), .003, .001, 0xffffff, T=lambda q: uvbox('fog', (q[:, 0] + .058) / .116, (q[:, 1] + .043) / .086))
    info['work'] = [V3(.745, 1.818, .64), V3(-.745, 1.818, .64)]
    # OVERSIZE sign folded flat on top, read from the front, on two stays
    y = 1.990; K.box('trim', (0, y, .205), (1.262, .028, .652), .004, 0xb98a12); K.quad('decal', (-.618, y + .0145, .52), (.618, y + .0145, .52), (.618, y + .0145, -.11), (-.618, y + .0145, -.11), T=uvbox('sign', np.array([0, 1, 1, 0.]), np.array([0, 0, 1, 1.])))
    for sg in (1, -1): K.tube('trim', [(sg * .56, 1.62, .435), (sg * .56, 1.976, -.04)], .010, 6, 0x2a2b2d); K.box('trim', (sg * .56, 1.970, .20), (.03, .012, .60), .002, 0x3a3b3d); K.box('alloy', (sg * .48, 1.965, .50), (.07, .035, .02), .003, AL3)
    # toolbox: white, its outside face leaning in with the headboard. A part of its own: he leaves it home when there's a cake to carry
    K.node = 'box'
    tb = Polygon([(-.372, FLOOR + .006), (-.938, FLOOR + .006), (-.941, 1.325), (-.778, 1.748), (-.372, 1.748)]); lid = tb.intersection(sbox(-2, 1.632, 2, 2)); base = tb.intersection(sbox(-2, 0, 2, 1.624)); TW = 0xe3e6e8
    K.plate('paint', base, (0, 0, -.858), (1, 0, 0), (0, 1, 0), .930, .006, TW)
    K.plate('paint', lid.buffer(.006, join_style=2), (0, 0, -.866), (1, 0, 0), (0, 1, 0), .946, .009, TW); q = lambda h, o=0: V3(-.941 + (h - 1.325) / (1.748 - 1.325) * .163, h, 0) + V3(-.933, .359, 0) * o
    for Q, z0, s_ in ((base, -.858, -1), (lid.buffer(.006, join_style=2), -.866, -1)): v, f = tri(Q); K.add('paint', np.c_[v, np.full(len(v), z0)], f, np.broadcast_to(V3(0, 0, -1), (len(v), 3)), TW)
    nx = unit(V3(-.933, .359, 0)); K.lathe('trim', [(.040, -.002), (.034, .005), (.017, .005), (.016, .013), (0, .013)], q(1.50) + [0, 0, -.39], nx, 14, 0x0e0f10); K.box('trim', (-.372, 1.40, -.62), (.004, .10, .16), .0005, 0xc9cccd); K.plate('decal', sbox(-.10, -.05, .10, .05), (-.3715, 1.42, -.16), (0, 0, -1), (0, 1, 0), .0015, 0, 0xffffff, T=lambda v: uvbox('caution', (v[:, 0] + .1) / .2, (v[:, 1] + .05) / .1))
    for z in (-.66, -.12): K.box('trim', (-.366, 1.628, z), (.014, .05, .07), .002, 0x9a9c9d)
    K.node = 'body'
    # petrol compressor: tank across the tray, pump, belt guard, engine with its white fuel tank
    BL = 0x1f6fa8; c = V3(.10, 1.205, .215); K.lathe('trim', [(0, -.055), (.055, -.045), (.10, -.018), (.123, .02), (.126, .06), (.126, .715), (.123, .755), (.10, .793), (.055, .820), (0, .830)], c, (1, 0, 0), 18, BL, sharp=60)
    for x in (.18, .80): K.box('trim', (x, 1.085, .215), (.05, .085, .22), .005, 0x174f79)
    K.box('trim', (.54, 1.338, .215), (.74, .014, .23), .003, 0x174f79)
    K.box('trim', (.79, 1.44, .20), (.25, .185, .23), .03, 0x7c1d20); K.box('trim', (.785, 1.585, .195), (.285, .105, .245), .032, 0xd9d9d4); K.lathe('trim', [(.022, 0), (.024, .014), (0, .018)], (.81, 1.637, .20), (0, 1, 0), 10, 0x17181a); K.lathe('trim', [(.092, -.01), (.10, .03), (.082, .058), (0, .062)], (.905, 1.455, .195), (1, 0, 0), 14, 0x7c1d20); K.lathe('trim', [(.05, .058), (.045, .066), (0, .066)], (.905, 1.455, .195), (1, 0, 0), 10, 0x111213); K.box('trim', (.93, 1.585, .245), (.10, .13, .13), .02, 0x141516); K.box('trim', (.70, 1.60, .345), (.13, .11, .06), .014, 0x2b2c2d); K.tube('trim', [(.62, 1.55, .32), (.60, 1.66, .33)], .016, 6, 0x4b4238)
    for i in range(5): K.lathe('trim', [(.05, 0), (.082, .001), (.082, .012), (.05, .013)], (.38, 1.395 + i * .036, .225), (0, 1, 0), 12, 0x3a3c33)
    K.lathe('trim', [(.052, -.05), (.052, .20), (.066, .20), (.066, .245), (.03, .262), (0, .262)], (.38, 1.395, .225), (0, 1, 0), 12, 0x33352d); K.tube('trim', [(.31, 1.60, .225), (.22, 1.56, .225), (.18, 1.33, .225)], .011, 7, 0x8f6a38, fil=.05); K.lathe('trim', [(.135, 0), (.135, .045), (0, .046)], (.505, 1.485, .215), (1, 0, 0), 16, 0x17181a); K.box('trim', (.53, 1.45, .215), (.05, .13, .20), .01, 0x17181a); K.lathe('trim', [(.024, 0), (.024, .018), (0, .02)], (.16, 1.40, .10), (0, .3, -1), 10, 0xd8d8d2); K.tube('trim', [(.16, 1.34, .16), (.16, 1.40, .12)], .010, 6, 0x9b7b3c)
    # blue water drum behind the cab
    K.lathe('trim', [(0, 0), (.150, 0), (.156, .012), (.156, .15), (.150, .16), (.156, .17), (.156, .32), (.150, .33), (.156, .34), (.156, .47), (.140, .495), (0, .50)], (-.56, FLOOR, .285), (0, 1, 0), 16, 0x1d5f98); K.lathe('trim', [(.030, .49), (.030, .52), (0, .524)], (-.50, FLOOR, .24), (0, 1, 0), 9, 0xe5e5df)
    # a coil of rope, a chain and a shackle down the back
    for r, h, o in ((.165, .012, 0), (.150, .030, .02), (.158, .047, -.012), (.13, .013, .01)): a = np.arange(17) * 2 * np.pi / 16; K.tube('trim', np.c_[-.56 + o + np.cos(a) * r, FLOOR + h + 0 * a, -1.13 + np.sin(a) * r * .92 + o], .0115, 5, 0x2e2c29, fil=0, caps=(0, 0))
    r = np.random.default_rng(4); p = V3(-.30, FLOOR + .010, -1.03); d = 0.
    for i in range(16):
        d += r.normal(0, .55); q = V3(np.cos(d), 0, np.sin(d)); a = np.arange(9) * 2 * np.pi / 8; u, w = q, (V3(0, 1, 0) if i % 2 else np.cross(q, [0, 1, 0])); K.tube('trim', [p + u * np.cos(t) * .021 + w * np.sin(t) * .012 + [0, .006 * (i % 2), 0] for t in a], .0042, 4, 0x6b665e, fil=0, caps=(0, 0)); p = p + q * .031
    # rear bar: alloy light boxes, lamps, plate and a step channel between
    for sg in (1, -1):
        bx = sbox(.505, .785, .952, .942); hole = sbox(.632, .802, .898, .890)
        Q = [(-sg * x, y) for x, y in np.array(bx.exterior.coords)[:-1]]; Ho = [(-sg * x, y) for x, y in np.array(hole.exterior.coords)[:-1]]; K.plate('alloy', Polygon(Q, [Ho]), (0, 0, -1.395), (-1, 0, 0), (0, 1, 0), .028, .003, AL2); K.plate('decal', sbox(-.133, -.044, .133, .044), (sg * .765, .846, -1.401), (-1, 0, 0), (0, 1, 0), .014, .004, 0xffffff, T=lambda q, s=sg: uvbox('tail', .5 + s * q[:, 0] / .266 * -1, (q[:, 1] + .044) / .088)); K.box('alloy', (sg * .728, .9405, -1.36), (.45, .006, .07), .001, AL3)
        for x in (.60, .92): K.lathe('trim', [(.010, 0), (.010, .003), (0, .003)], (sg * x, .915, -1.423), (0, 0, -1), 8, 0x1c1d1e)
    info['tail'] = [V3(.765, .846 + RAKE * .8, -1.42), V3(-.765, .846 + RAKE * .8, -1.42)]
    K.box('alloy', (0, .915, -1.392), (1.01, .052, .05), .004, AL2); K.box('trim', (0, .838, -1.400), (.40, .118, .008), .002, 0x121314); K.plate('decal', sbox(-.186, -.052, .186, .052), (0, .838, -1.404), (-1, 0, 0), (0, 1, 0), .003, .0015, 0xffffff, T=lambda q: uvbox('plate', (q[:, 0] + .186) / .372, (q[:, 1] + .052) / .104)); K.box('trim', (0, .905, -1.418), (.09, .022, .024), .004, 0x151617)
    K.warp = None
    # flaps and their stays
    for sg in (1, -1):
        V = [(sg * .665, .862, -.335), (sg * .925, .862, -.335), (sg * .925, .53, -.42), (sg * .925, .235, -.50), (sg * .665, .235, -.50), (sg * .665, .53, -.42)]; P = np.array([[V[0], V[5], V[4]], [V[1], V[2], V[3]]]); 
        for o, fl in ((0, 1), (.006, -1)): G = P + [0, 0, o]; N = np.broadcast_to(V3(0, .24, -1) * fl, G.shape); f = np.clip((.62 - G[..., 1]) / .5, 0, 1)[..., None] * .5; K.grid('trim', G, lin(0x17181a) * (1 - f) + lin(0x84664a) * f, N=N)
        K.tube('alloy', [(sg * .930, .885, -.268), (sg * .930, .47, -.462)], 1, 4, AL2, flat=(.018, .007, 8), up=(1, 0, 0), phase=np.pi / 4); K.tube('alloy', [(sg * .930, .875, .37), (sg * .925, .52, .50)], 1, 4, AL2, flat=(.018, .007, 8), up=(1, 0, 0), phase=np.pi / 4); K.box('trim', (sg * .80, .68, .455), (.26, .36, .006), .001, 0x141516, rot('x', 20))
    # guards over the back wheels
    for sg in (1, -1): K.lathe('trim', [(.455, -.135), (.455, .135)], (sg * .795, .40, 0), (1, 0, 0), 14, 0x111213, arc=(np.radians(-58), np.radians(58)), up=(0, 1, 0)); K.lathe('trim', [(.4552, .135), (.4552, -.135)], (sg * .795, .40, 0), (1, 0, 0), 14, 0x111213, arc=(np.radians(-58), np.radians(58)), up=(0, 1, 0))
    # tow bar, spare underneath
    K.box('trim', (0, .60, -1.165), (.95, .06, .06), .005, 0x131415); K.box('trim', (0, .545, -1.24), (.06, .06, .24), .005, 0x131415); K.box('trim', (0, .507, -1.365), (.065, .018, .14), .004, 0x1b1c1d); K.lathe('alloy', [(.017, 0), (.015, .03), (.0245, .042), (.025, .055), (.016, .072), (0, .076)], (0, .516, -1.395), (0, 1, 0), 10, 0xc8c8c6)
    K.lathe('trim', [(.20, -.10), (.33, -.115), (.372, -.07), (.378, 0), (.372, .07), (.33, .115), (.20, .10)], (0, .655, -.78), (0, 1, 0), 18, 0x121213); K.lathe('trim', [(0, -.03), (.10, -.03), (.20, -.09)], (0, .655, -.78), (0, 1, 0), 12, 0x202123)
