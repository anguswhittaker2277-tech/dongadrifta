# the panels: roof, bonnet, guards, doors, glass, and what's behind the gaps
import numpy as np
from lib import *
from skin import Skin
import trace as T
S = Skin(); ks = (1, .0157); C = S.conv
WHITE, DARK, SEAL, TRIM, LINER = 0xcacbc9, 0x0b0c0d, 0x121314, 0x232427, 0x8d8b85
L = {}
def ln(n, P, **k): L[n] = curve(P, ks, **k)
ln('DOOR', C([(2.585, -41)] + T.DOORF[::-1] + T.DOORT[::-1][1:] + T.DOORR[1:] + [(.80, -41)])); ln('SPLIT', C([(1.578, 49), (1.58, 40), (1.582, 25)] + T.SPLIT + [(1.565, -41)])); ln('DLO', C(T.DLO), closed=True)
SILLY = .53; ln('SILL', [(z, S.th(z, SILLY)) for z in np.linspace(.60, 2.76, 12)]); ln('BACK', [(.64, -46), (.64, 91)]); ln('CENTRE', [(.5, 90), (4.13, 90)]); ln('DITCH', C(T.DITCH[:1] + [(.8, 50.8)] + T.DITCH[1:-1] + [(2.2, 46.9), (2.245, 45.4)]))
ln('SCREEN', C([(2.196, 91)] + [(2.196, 75), (2.196, 60)] + T.SCREEN[2:-1] + [(2.97, 91)])); LEAD = [(z, S.ang(x, z)) for x, z in [(.787, 3.69), (.757, 3.765), (.711, 3.828), (.65, 3.88), (.58, 3.93), (.49, 3.978), (.42, 4.020), (.36, 4.050), (.27, 4.069), (.14, 4.077), (0, 4.079)]]
ln('BONNET', C([(2.82, 25.6), (2.86, 24.4)] + T.BONNET[:8]).tolist() + LEAD + [(4.079, 91)]); i = np.abs(L['BONNET'][:, 0] - 3.69).argmin(); L['BONNET'], L['LEAD'] = L['BONNET'][:i + 1], L['BONNET'][i:]; ln('SEAM', C([(2.63, 20.2), (2.70, 22.1), (2.78, 23.8), (2.85, 25.4)])); ln('HEAD', C([(3.41, 18.6), (3.445, 16.7), (3.46, 14), (3.5, 10.6), (3.55, 7.6), (3.6, 5.6), (3.68, 4.4)]))
ln('SEAMN', C([(3.625, 8), (3.625, -9)])); ln('ARCH', C([(3.70, -2.9), (3.62, -3.4), (3.57, -5), (3.535, -7), (3.5, -8), (3.47, -6.2), (3.42, -4.4)] + T.ARCH[3:] + [(2.695, -44)]))
seeds = dict(doorF=(2.1, -5), doorR=(1.1, -5), side=(.652, 0), guard=(2.9, 8), bonnet=(3.4, 60), roof=(1.2, 75), glassF=(2.1, 25), glassR=(1.2, 25), screen=(2.5, 70)); FACE = faces(L.values(), {k: tuple(C([v])[0]) for k, v in seeds.items()})
for k, f in FACE.items(): assert f is not None, 'no panel round ' + k
def swaps(steps): return [tuple(x) for x in steps]
ROLL = swaps([(.0020, .0018, 62), (.0024, .015, 90)]); DOORE = swaps([(.0020, .0018, 62), (.0022, .016, 90), (-.012, .05, 105)]); LAMP = swaps([(.0020, .0018, 62), (.0024, .007, 90)]); CUT = swaps([(.0012, .0006, 45), (.0018, .008, 90)]); LIP = swaps([(.003, .003, 70), (.002, .028, 90)]); R = .042; REAR = swaps([(R * np.sin(t), R * (1 - np.cos(t)), np.degrees(t)) for t in np.radians([22, 45, 68, 90])]); NOSE = swaps([(.030 * np.sin(t), .017 * (1 - np.cos(t)), np.degrees(t) * .97) for t in np.radians([25, 50, 72, 90])] + [(.027, .034, 100)]); DIT = swaps([(.003, .0015, 50), (.004, .009, 90)])
style = dict(DOOR=(ROLL, .0058), SPLIT=(ROLL, .0058), SILL=(ROLL, .0058), DLO=(CUT, 0), BACK=(REAR, 0), CENTRE=(None, 0), DITCH=(DIT, .009), SCREEN=(CUT, .004), BONNET=(ROLL, .0055), LEAD=(NOSE, .0), SEAM=(ROLL, .005), HEAD=(LAMP, .0034), SEAMN=(ROLL, .0045), ARCH=(LIP, 0)); lines = {k: LineString(v * ks) for k, v in L.items()}
lip = lambda x: (lambda t: .065 + .935 * t * t * (3 - 2 * t))(np.clip((.50 - np.asarray(x, float)) / .15, 0, 1))      # how much of the bonnet's front lip there is, by how far across
def near(m, names=None): p = Point(m[0] * ks[0], m[1] * ks[1]); return min(names or lines, key=lambda k: lines[k].distance(p))
def styled(over={}, names=None): st = {**style, **over}; return (lambda m: st[near(m, names)][0]), (lambda m: st[near(m, names)][1])
US = np.r_[.72, np.arange(.86, 2.2, .14), [2.24, 2.335, 2.43, 2.52, 2.59, 2.65, 2.71, 2.78], np.arange(2.87, 4.2, .095)]; VS = np.array([-46, -39, -32, -25, -18, -11.5, -6, -1.5, 2.5, 6, 9, 12, 14.5, 17, 20, 24, 29, 34, 38.5, 42, 44.5, 46.6, 48.6, 50.6, 53, 58, 66, 78])
VT = np.r_[VS[VS < 60], [64, 73, 82]]
def grime(P, k=1.):      # red-brown dust thrown up the sides, thickest down low and behind the wheels
    y, z = P[:, 1], P[:, 2]; n = np.sin(z * 7.3 + np.sin(y * 11)) * .5 + np.sin(z * 19 + y * 23) * .3; f = np.clip((.80 + .05 * n - y) / .42, 0, 1) ** 1.6; f = f * (.55 + .45 * np.exp(-((z - 2.62) / .35) ** 2)); return np.clip(f * k, 0, .85)
def paint(P, N, uv): f = grime(P)[:, None] * .62; return lin(WHITE) * (1 - f) + lin(0x9a7657) * f
def build(K):
    K.two = True; e, g = styled(); nm = lambda *a: a
    P = {}
    def cut(face, node, over={}, names=None, col=paint, mat='paint', us=US, vs=VS, grow=None): e, g = styled(over, names); q = shrink(S, FACE[face], g); P[face] = q; panel(K, mat, S, q, us, vs, e, col, node, grow=grow)
    cut('doorF', 'door_F*', dict(DOOR=(DOORE, .0058), SPLIT=(DOORE, .0058), SILL=(DOORE, .0058))); cut('doorR', 'door_R*', dict(DOOR=(DOORE, .0058), SPLIT=(DOORE, .0058), SILL=(DOORE, .0058)))
    cut('side', 'body'); cut('guard', 'body'); cut('bonnet', 'body', dict(BONNET=(NOSE, .0055)), us=np.r_[np.arange(2.95, 3.72, .085), 3.77, 3.83, 3.88, 3.93, 3.975, 4.015, 4.05], grow=lambda uv: lip(S.at(uv)[0][:, 0])); cut('roof', 'body', us=np.arange(.75, 2.2, .16))
    # ---- windows: black surround, then the glass a little way in
    dlo = Polygon(L['DLO'])
    for k, nd, lo, hi in (('glassF', 'door_F*', 1.688, 9), ('glassR', 'door_R*', 0, 1.502)):
        f = FACE[k]; hole = shrink(S, dlo, lambda m: .013).intersection(sbox(lo, -50, hi, 90)); parts = []
        if k == 'glassF': sail = Polygon(C([(2.375, 5), (2.505, 27.5), (2.75, 27), (2.75, 5)])); hole = hole.difference(sail); parts = [hole]
        else: parts = [hole.intersection(sbox(0, -50, .985, 90)), hole.intersection(sbox(1.012, -50, 9, 90))]
        fr = shrink(S, f, lambda m: .0045 if near(m, ('SPLIT', 'DLO')) == 'SPLIT' else .0008)
        for q in parts: fr = fr.difference(q)
        gl = [LineString(np.array(q.exterior.coords) * ks) for q in parts]; ed = lambda m: CUT if min(x.distance(Point(m[0], m[1] * ks[1])) for x in gl) < .002 else DOORE if near(m, ('SPLIT', 'DLO')) == 'SPLIT' else None
        for q in getattr(fr, 'geoms', [fr]): panel(K, 'trim', S, q, US, VS, ed, 0x0d0e10, nd, lift=-.0022)
        for q in parts: q = q.buffer(0); panel(K, 'glass', Off(S, .0085), shrink(S, q, lambda m: -.003), US, VT, None, 0xffffff, nd)
    # ---- behind the gaps: door shuts in body colour, with the openings through to the cab; black under the ditch and the bonnet's edges
    full = faces([L['DOOR'], L['SPLIT'], L['SILL']], dict(F=tuple(C([seeds['doorF']])[0]), R=tuple(C([seeds['doorR']])[0]))); open_ = {k: shrink(S, v, lambda m: .052) for k, v in full.items()}; shut = unary_union([full['F'], full['R'], LineString(L['SPLIT'][5:-5]).buffer(.02)]); shut = shrink(S, shut if shut.geom_type == 'Polygon' else max(shut.geoms, key=lambda q: q.area), lambda m: -.014); jam = shut.difference(open_['F']).difference(open_['R']); ol = [LineString(np.array(q.exterior.coords) * ks) for q in open_.values()]; JAM = swaps([(.004, .003, 45), (.007, .010, 90), (.007, .085, 90)])
    panel(K, 'paint', Off(S, .030), jam, US, VS, lambda m: JAM if min(x.distance(Point(m[0], m[1] * ks[1])) for x in ol) < .003 else None, lambda P, N, uv: lin(0xc9c9c4) * np.ones((len(P), 1)), 'body')
    def strip(n, w, d, col, a=0, b=None, mat='trim'):
        q = LineString(L[n] * ks); m = max(3, int(q.length / .05)); q = np.array([q.interpolate(x).coords[0] for x in np.linspace(a, q.length - (b or 0), m)]) / ks; P_, N_ = S.at(q); t = unit(np.gradient(P_, axis=0)); o = unit(np.cross(t, N_)); K.grid(mat, np.stack([P_ - N_ * d - o * w, P_ - N_ * d + o * w], 1), col, N=np.stack([N_, N_], 1), node='body')
    strip('DOOR', .019, .0175, 0x0b0b0c, .22, .22); strip('SPLIT', .022, .0175, 0x0b0b0c, .05, .22); strip('DITCH', .011, .0045, 0x0a0a0b, 0, .03); strip('BONNET', .016, .013, 0x08080a, .03, 0); strip('SEAM', .011, .013, 0x08080a, .03, .03); strip('SEAMN', .014, .013, 0x08080a, .05, .08)
    K.two = False; return dict(faces=FACE, polys=P, full=full, open=open_, shut=shut)
