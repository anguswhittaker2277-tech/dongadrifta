# the inside: seats, dash, wheel, roof lining tucked up under the roof, door cards
import numpy as np
from lib import *
from body import S, L, ks, C, US, VS, FACE, swaps, near
from cab import uvbox, blob
DG, MG, LG = 0x1c1d20, 0x2c2e32, 0x8c8a84
class In:      # the inside face of the skin, d under it
    def __init__(s, d): s.d = d
    def at(s, uv): P, N = S.at(uv); return P - N * s.d, -N
def build(K, info):
    K.two = True; full, op = info['full'], info['open']; bz = lambda z: S.th(z, 1.225)
    # roof lining and pillar trims: everything between the door openings and over the top
    roofr = Polygon([(.66, 40), (2.19, 40), (2.19, 90), (.66, 90)]).difference(op['F'].buffer(.0)).difference(op['R'].buffer(.0)); roofr = max(roofr.geoms, key=lambda g: g.area) if roofr.geom_type != 'Polygon' else roofr; panel(K, 'trim', In(.036), roofr, np.arange(.8, 2.2, .28), VS[::2], None, LG)
    side = Polygon([(.66, -20), (2.80, -20), (2.80, 21.5), (2.70, 24), (2.6, 27.5), (2.5, 31), (2.4, 34.6), (2.3, 38.7), (2.2, 43), (.66, 43)]).buffer(.004).difference(op['F']).difference(op['R']); 
    for q in getattr(side, 'geoms', [side]):
        if q.area > .02: panel(K, 'trim', In(.034), q, US[::2], VS[::2], None, lambda P, N, uv: np.where(uv[:, 1:] > 13, lin(LG), lin(MG)))
    # door cards
    for k, nd, z0, z1, s0 in (('F', 'door_F*', 1.60, 2.60, 1.62), ('R', 'door_R*', .80, 1.52, 1.0)):
        f = shrink(S, full[k], lambda m: .012); low = f.intersection(sbox(0, -60, 9, 13)); dl = Polygon(L['DLO']); low = low.difference(dl); low = max(low.geoms, key=lambda g: g.area) if low.geom_type != 'Polygon' else low; panel(K, 'trim', In(.050), low, US, VS[::2], None, MG, nd); up = f.difference(sbox(0, -60, 9, 9)).difference(shrink(S, dl, lambda m: .012)) if True else None
        for q in getattr(up, 'geoms', [up]):
            if q.area > .02: panel(K, 'trim', In(.024), q, US[::2], VS[::2], None, DG, nd)
        a, b = z0 + .12, z1 - .16; at = lambda z, y, o: (lambda P, N: P[0] - N[0] * (.050 + o))(*S.at([(z, S.th(z, y))]))
        K.tube('trim', [at(a, .985, .0), at(a + .04, .985, .045), at((a + b) / 2, .985, .05), at(b - .03, .985, .035), at(b, 1.0, 0)], 1, 8, DG, fil=.04, k=2, flat=(.022, .030, 3), up=(0, 1, 0), node=nd); K.tube('trim', [at(b - .05, 1.11, .004), at(b - .15, 1.11, .012)], 1, 6, 0x8a8c8e, flat=(.011, .006, 3), up=(0, 1, 0), node=nd); p = at(z1 - .14, .72, .0); n = S.at([(z1 - .14, S.th(z1 - .14, .72))])[1][0]; K.lathe('trim', [(.075, 0), (.07, .008), (0, .010)], p, -n, 14, 0x101112, node=nd); K.tube('trim', [at(a + .02, .64, .02), at(b - .22, .64, .02)], 1, 6, DG, flat=(.05, .022, 4), up=(0, 1, 0), node=nd)
    K.two = False
    # dash, right-hand drive
    prof = Polygon([(-2.56, 1.252), (-2.44, 1.262), (-2.30, 1.225), (-2.265, 1.15), (-2.30, 1.02), (-2.36, .84), (-2.50, .80), (-2.56, .80)]); K.plate('trim', prof, (-.775, 0, 0), (0, 0, -1), (0, 1, 0), 1.55, .012, DG); xw = -.40
    gl = info['screen']; wide = lambda z, y: S.at([(z, S.th(z, y))])[0][0, 0] - .045; G = []
    for f in np.linspace(-1, 1, 17):
        q = gl.at([(abs(f) * .97, .03)])[0][0]; q = V3(np.sign(f) * abs(q[0]) * .975, q[1] - .020, q[2] - .012); m = V3(f * wide(2.60, 1.24), 1.258, min(2.60, q[2] - .05)); G.append([(f * min(.775, wide(2.40, 1.25)), 1.255, 2.40), (f * min(.77, wide(2.50, 1.25)), 1.266, min(2.50, q[2] - .10)), m * [1, 0, 1] + [0, (1.266 + q[1]) / 2, 0], q])
    G = np.array(G); N = np.cross(np.gradient(G, axis=1), np.gradient(G, axis=0)); N *= np.sign(N[..., 1:2]); K.grid('trim', G, DG, N=N)
    K.loft('trim', [[(xw + np.cos(t) * .175 * s, 1.215 + np.sin(t) * .075 * s, z) for t in np.linspace(0, np.pi, 9)] + [(xw - .175 * s, 1.19, z), (xw + .175 * s, 1.19, z)] for z, s in ((2.50, .9), (2.30, 1.), (2.255, .95))], DG); K.plate('decal', sbox(-.14, -.028, .14, .058).buffer(.004), (xw, 1.205, 2.2535), (-1, 0, 0), (0, 1, .15), .001, 0, 0xffffff, T=lambda q: uvbox('dash', (q[:, 0] + .144) / .288 * .48, (q[:, 1] + .032) / .094)); K.box('trim', (0, 1.155, 2.262), (.30, .185, .02), .008, 0x101113, rot('x', 8)); K.plate('decal', sbox(-.12, -.062, .12, .062), (0, 1.170, 2.2505), (-1, 0, 0), (0, 1, .14), .001, 0, 0xffffff, T=lambda q: uvbox('dash', .53 + (q[:, 0] + .12) / .24 * .455, .06 + (q[:, 1] + .062) / .124 * .88))
    for x in (-.68, -.19, .19, .68): K.box('trim', (x, 1.15, 2.262), (.09, .055, .016), .006, 0x33353a, rot('x', 8))
    # wheel: rim, three spokes, boss; the column
    c = V3(xw, 1.108, 2.115); ax = unit(V3(0, .42, -.91)); u = V3(1, 0, 0); v = np.cross(ax, u); K.node = 'steer'; a = np.arange(25) * 2 * np.pi / 24; K.tube('trim', [c + (u * np.cos(t) + v * np.sin(t)) * .182 for t in a], .0155, 7, 0x141517, fil=0, caps=(0, 0))
    for t in (np.pi / 2 * 0 + .12, np.pi - .12, -np.pi / 2): d = u * np.cos(t) + v * np.sin(t); K.tube('trim', [c - ax * .012 + d * .03, c + d * .178], 1, 6, 0x33353a, flat=(.020, .008, 3), up=np.cross(ax, d))
    K.lathe('trim', [(.05, -.03), (.062, -.004), (.045, .012), (0, .016)], c, ax, 14, 0x1d1e21); K.node = 'body'; info['steer'] = (c, ax); K.tube('trim', [c - ax * .02, c - ax * .26], .038, 8, DG)
    # seats
    SC = 0x4b4a40
    def seat(x, z, w=.50, y0=.60):
        K.box('trim', (x, y0 + .13, z), (w, .20, .52), .05, SC, rot('x', -6)); K.box('trim', (x, y0 + .07, z), (w * .86, .12, .46), .02, DG)
        for s in (1, -1): K.box('trim', (x + s * (w / 2 - .045), y0 + .175, z + .0), (.085, .16, .50), .036, DG, rot('x', -6)); K.box('trim', (x + s * (w / 2 - .055), y0 + .50, z - .275), (.10, .52, .17), .045, DG, rot('x', -12))
        K.box('trim', (x, y0 + .50, z - .295), (w * .82, .60, .14), .05, SC, rot('x', -12)); K.box('trim', (x, y0 + .885, z - .385), (.26, .175, .10), .04, SC, rot('x', -8))
        for s in (1, -1): K.tube('trim', [(x + s * .05, y0 + .74, z - .35), (x + s * .05, y0 + .84, z - .375)], .006, 5, 0x9a9c9e)
    for x in (-.40, .40): seat(x, 1.79)
    K.box('trim', (0, .74, 1.02), (1.42, .20, .48), .05, SC, rot('x', -5)); K.box('trim', (0, .62, 1.02), (1.40, .16, .44), .02, DG); K.box('trim', (0, 1.06, .775), (1.42, .56, .13), .05, SC, rot('x', -9))
    for x in (-.45, 0, .45): K.box('trim', (x, 1.405, .722), (.25, .15, .085), .035, SC, rot('x', -6))
    # console, lever, handbrake, floor mats, back wall
    K.box('trim', (0, .72, 1.98), (.22, .28, .86), .03, DG); K.box('trim', (0, .90, 1.70), (.20, .10, .30), .03, MG); K.tube('trim', [(0, .84, 2.22), (.01, .99, 2.17)], .009, 6, 0x9a9c9e); blob(K, 'trim', (.01, 1.005, 2.165), np.array([.022, .030, .022]), (1, 1), 8, 5, 0x141517); K.tube('trim', [(.055, .87, 1.92), (.055, .93, 1.76)], .012, 6, 0x151618)
    K.box('trim', (0, .507, 1.66), (1.58, .02, 2.08), .004, 0x161719); K.box('trim', (0, .90, .652), (1.50, .80, .02), .004, 0x26282b)
    p = info['screen'].at([(.0, .90)])[0][0]; K.box('trim', p + V3(0, -.035, -.055), (.24, .062, .022), .010, 0x131415, rot('x', 8)); K.tube('trim', [p + V3(0, -.005, -.01), p + V3(0, -.03, -.05)], .008, 5, 0x131415)
    for x in (-.36, .36): q = info['screen'].at([(abs(x) / .75, .955)])[0][0] * [np.sign(x), 1, 1]; K.box('trim', q + V3(0, -.040, -.085), (.40, .012, .13), .005, 0x6f6d68, rot('x', 10))
    # a hi-vis hard hat and a clipboard on the dash
    blob(K, 'trim', (.40, 1.292, 2.395), np.array([.098, .070, .115]), (1, 1), 12, 7, 0xe8d21a, lambda P, N: (np.where(P[..., 1:2] < -.02, P * [1, 0, 1] + [0, -.02, 0], P), N)); K.lathe('trim', [(.095, -.008), (.126, -.006), (.095, 0)], (.40, 1.278, 2.39), (0, 1, 0), 14, 0xe8d21a); K.box('trim', (.12, 1.273, 2.42), (.17, .008, .24), .002, 0x6a4a2c, rot('y', 14)); K.box('trim', (.12, 1.2785, 2.415), (.15, .003, .20), .0005, 0xe9e9e4, rot('y', 14))
