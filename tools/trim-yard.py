#!/usr/bin/env python3
"""Second half of making yard-trim.mjs (the first is trim-yard.cjs): python3 tools/trim-yard.py folder [picture.jpg] > yard-trim.mjs

A drone only sees the tops of trees, so in the scan they come out as torn shells: crowns hanging in the air, trunks like mushrooms. This finds every tree and bush in it (anything that
stands up off the ground and has the colour of a plant), works out how the ground goes underneath, and says what to plant there instead. Needs numpy, scipy and Pillow."""
import sys, json, base64
import numpy as np
from scipy import ndimage as nd
from scipy.sparse import lil_matrix, csr_matrix
from scipy.sparse.linalg import spsolve
from PIL import Image, ImageDraw
D = sys.argv[1] + '/'; X0 = Z0 = -140; NX, NZ = 440, 600; ONES = np.ones((3, 3))
P = np.fromfile(D + 'pos.bin', '<f4').reshape(-1, 3).astype(float); I = np.fromfile(D + 'idx.bin', '<u4').reshape(-1, 3).astype(int); LINE = np.array(json.load(open(D + 'info.json'))['boundary'])
# Things people made stay as they are, up to how high they go (a crown hanging over the top of one's still a crown): (top, x, z, x, z, …) right round each, or (top, x, z, r)
box = lambda top, a, b, c, d: (top, a, c, b, c, b, d, a, d)
KEEP = [
    # down the west side: truck, tractor, augers, the green machine, tanks, boxes
    (3.6, -75.9, 9.8, -72.4, 10.2, -73.4, 14, -76.5, 21.6, -80.1, 21, -77.5, 14.4, -76.1, 12.8), box(4, -73.9, -65.3, 14.8, 22.8), (6, -75.5, 2.6, -72.5, 2.6, -72.2, 2, -70.8, 2, -66.5, 3.8, -66.5, 5, -71, 5.5, -75.5, 3.7), (6, -76.6, 6.5, -73.5, 6.4, -72.8, 5.6, -71.5, 5.6, -64.2, 7.9, -64.2, 9.1, -71.5, 9.2, -76.6, 7.6), box(3.1, -76.5, -73.9, -12.5, -10.7),
    box(3, -76.7, -73.1, -15.2, -12.3), box(2.6, -75.2, -73, -18.7, -16.3), box(1.5, -72.6, -71, -19, -16.1), box(1.3, -76, -73.5, -5.8, -4), box(1.3, -73.7, -71.8, -5.8, -4), box(1.2, -75.9, -72, -3.7, -.1), box(1.2, -75.6, -71.5, -24, -20.5),
    # the north-west: concrete pipes, tanks, the big round one
    box(2.6, -87.5, -81, 56, 61.3), box(1.5, -90, -87.8, 53.8, 56), box(1.4, -85.6, -82.5, 49.8, 54), (5.5, -44.5, -62.7, 4.2), (3.5, -52.4, -61.4, 1.9), box(1.6, -57, -53, -73.2, -70.4), box(1.4, -51.4, -49.5, -75.2, -73.3), box(1.5, -64.3, -61, -68.2, -66.3),
    # the north: a long red trough and a green implement
    (1.6, 7.3, -87.9, 9, -88, 18.6, -85, 18, -82.8, 7.6, -85.6), box(2.6, 3.4, 19.2, -82.4, -75.8), box(3.2, -40.6, -35.6, -16.7, -13.3), box(1.6, -45.6, -34.6, -22, -18.4),
    # the south: a burnt-out red thing, three tanks and a pipe
    box(1.9, 20.5, 41, 91.8, 98),
    (3, 60.7, 110.3, 1.7), box(1.2, 58.7, 60.1, 107.1, 109), (3.2, 57, 118.2, 1.6), box(2.4, 55.4, 58.5, 119, 121), (1.3, 62.1, 116.2, 67, 117.2, 67, 119.2, 62.1, 117.8),
    # by the big shed: the van, the silo, pipes
    (4.6, 91.9, 71.7, 93.8, 69.2, 104.8, 66.2, 106.1, 70.7, 95.4, 74), (9, 113.3, 66.2, 3.4), (1.8, 93.9, 77, 106.6, 74.1, 106.8, 77.7, 94.6, 80.8), box(1.6, 106.7, 110.8, 74.1, 78), box(1.5, 92.3, 94.2, 77, 79.7), (1.7, 89.4, 77.9, 93, 82.2, 91.1, 91, 88.4, 93.2, 85.7, 90.2),
    # the dongas' water tanks
    (4, 191.5, 30.4, 2.5), (4, 191.2, 35.5, 2.4), (2.5, 185.8, 25.4, 1.3), (3.5, 183.6, 40.4, 189.9, 34.8, 190.2, 35.5, 184.2, 41),
    # the old house, its water tank and its shed, what's left of the stockyard, the three walls
    (6.5, 176, 222.9, 182.3, 223.7, 188.3, 224.8, 187.8, 228.2, 191.2, 228.9, 190.8, 232, 187, 231.6, 185, 244.5, 172.9, 242.4, 175, 225.4), (2.6, 173.3, 219.6, 1.6), box(3.2, 160.2, 163.9, 246.6, 250.3), (2.2, 186, 176, 187.6, 172.2, 189.9, 172.5, 188.3, 185.4, 186, 185.2),
    (2.2, 179.8, 167, 188.5, 167, 187.6, 180, 179.8, 180.5), (2.2, 183, 305.8, 183.8, 305.6, 185.5, 312.6, 190.2, 311.8, 190.6, 305.6, 191.5, 305.6, 191.4, 312.8, 184.8, 313.8),
    # Angus's: containers, drums, pallets
    box(4, 215, 222.6, 359.6, 368), box(1.9, 214.8, 217.9, 367, 369.2), box(1.9, 218.7, 221.2, 354.6, 358.1), box(1.9, 218.7, 221, 368.6, 372.4), box(1.6, 218.4, 220.8, 374, 377.7), box(1.9, 218.6, 223.4, 379.8, 395)]
# and so do the channels' banks, which can be as dark as a bush
BANKS = [[(190, -24), (232, -24), (230, 105), (222, 118), (206, 134), (190, 150), (166, 176), (140, 202), (126, 192), (150, 164), (175, 137), (195, 110), (198, 80)], [(112, 222), (134, 222), (166, 300), (186, 428), (150, 430), (128, 330)]]
# loose bits that aren't worth keeping, whatever colour they are: x, z, r
LOOSE = [(123.5, 128.5, 3), (114, -27, 3), (187, 53, 3), (-22, -17, 3.5), (185, 272, 3)]
BARE = [(187, 203, 374, 391), (210, 233, 394, 430)]      # cleared for the plane (airstrip.mjs): nothing's planted there

def poly(p):
    s = 4; im = Image.new('L', (NX * s, NZ * s), 0); ImageDraw.Draw(im).polygon([((x - X0) * s, (z - Z0) * s) for x, z in p], fill=255); return np.asarray(im.resize((NX, NZ), Image.BOX)) > 127
def area(a, b, c, d): return poly([(a, c), (b, c), (b, d), (a, d)])
KEEP = [(k[0], *[v for i in range(8) for v in (k[1] + k[3] * 1.05 * np.sin(i * np.pi / 4), k[2] + k[3] * 1.05 * np.cos(i * np.pi / 4))]) if len(k) == 4 else k for k in KEEP]
def shape(k): return poly(list(zip(k[1::2], k[2::2])))
def some(list_): m = np.zeros((NZ, NX), bool); [np.logical_or(m, q, out=m) for q in list_]; return m

# the lowest and the highest of it in every metre, and its colour from above
lo = np.full((NZ, NX), np.inf); hi = np.full((NZ, NX), -np.inf)
for c in (P[I].reshape(-1, 3), P[I].mean(1)):
    x = np.clip((c[:, 0] - X0).astype(int), 0, NX - 1); z = np.clip((c[:, 2] - Z0).astype(int), 0, NZ - 1); np.minimum.at(lo, (z, x), c[:, 1]); np.maximum.at(hi, (z, x), c[:, 1])
have = np.isfinite(lo); col = np.zeros((NZ, NX, 3)); seen = np.zeros((NZ, NX), bool)
for k, (a, b, c, d) in enumerate([(-140, 80, -140, 140), (70, 290, -70, 180), (90, 290, 170, 310), (120, 280, 300, 460)], 1):
    im = np.asarray(Image.open(f'{D}p{k}.jpg').convert('RGB')).astype(float); s = im.shape[1] / (b - a)
    for z in range(max(c, Z0), min(d, Z0 + NZ)):
        row = im[int((z - c) * s):int((z + 1 - c) * s)]
        if len(row):
            for x in range(max(a, X0), min(b, X0 + NX)):
                q = row[:, int((x - a) * s):int((x + 1 - a) * s)].reshape(-1, 3); q = q[~((q[:, 0] > 190) & (q[:, 2] > 190) & (q[:, 1] < 100))]
                if len(q) > 4: col[z - Z0, x - X0] = q.mean(0); seen[z - Z0, x - X0] = True
inside = poly(LINE); near = np.where(inside, nd.distance_transform_edt(inside) - .5, .5 - nd.distance_transform_edt(~inside)); banks = some([poly(b) for b in BANKS]); made = some([shape(k) for k in KEEP]); round_ = nd.binary_dilation(made); keep = made | banks
# roughly the ground: the lowest thing for five metres round
y, x = np.mgrid[-5:6, -5:6]; fill = nd.distance_transform_edt(~have, return_distances=False, return_indices=True); low = np.where(have, lo, lo[tuple(fill)])
rough = nd.gaussian_filter(nd.grey_opening(nd.median_filter(low, 3), footprint=x * x + y * y <= 25.5), 1.5); H = np.where(have, hi - rough, 0)
r, g, b = col[..., 0], col[..., 1], col[..., 2]; plant = nd.uniform_filter((seen & (col.mean(2) < 114) & (r - b < 27) & (g - r > -14)).astype(float), 3) > .42
up = (H > .45) & have & plant & ~keep; lab, n = nd.label(nd.binary_closing(up, structure=ONES) | up, structure=ONES); flat = np.zeros((NZ, NX), bool)
for k in KEEP: q = shape(k); flat |= q & (H > k[0] + .25)      # (a crown over the top of something)
for k in range(1, n + 1):      # every tree and every decent bush; near the edge the little ones as well
    q = lab == k
    if q.sum() >= 2 and H[q].max() >= (.5 if near[q].min() < 13 else .75): flat |= q
yy, xx = np.mgrid[0:NZ, 0:NX]
for a, b, d in LOOSE: flat |= (xx + X0 + .5 - a) ** 2 + (yy + Z0 + .5 - b) ** 2 < d * d
# and the holes near the edge, where all it got to see was the shade under something
hole = nd.binary_opening(have & (low < nd.median_filter(low, 41) - .5) & (near < 14) & (near > -2) & ~keep); flat |= nd.binary_dilation(hole, iterations=2) & ~keep
lab, n = nd.label(hole, structure=ONES); print('holes filled:', ', '.join(f'{c[1] + X0:.0f},{c[0] + Z0:.0f} ({(lab == i + 1).sum()} m2)' for i, c in enumerate(nd.center_of_mass(hole, lab, range(1, n + 1)))), file=sys.stderr)
flat |= nd.binary_dilation(flat, structure=ONES) & (H > .2) & ~keep; flat = nd.binary_fill_holes(nd.binary_closing(flat, structure=ONES, iterations=2)) & ~banks; zone = nd.binary_dilation(flat, iterations=3) & ~banks & (near > -6)
# the ground under it, carried across from what's round it
med = nd.generic_filter(low, np.median, 3); wide = nd.median_filter(low, 21); free = ~zone & have & ~round_ & (near > -4) & (np.abs(med - wide) < .8); G = med[tuple(nd.distance_transform_edt(~free, return_distances=False, return_indices=True))]
idx = -np.ones((NZ, NX), int); idx[zone] = np.arange(zone.sum()); A = lil_matrix((zone.sum(),) * 2); rhs = np.zeros(zone.sum())
for i, (z, x) in enumerate(zip(*np.nonzero(zone))):
    c = 0
    for a, d in ((z + 1, x), (z - 1, x), (z, x + 1), (z, x - 1)):
        if not (0 <= a < NZ and 0 <= d < NX): continue
        if idx[a, d] >= 0: A[i, idx[a, d]] = -1; c += 1
        elif free[a, d]: rhs[i] += med[a, d]; c += 1
    A[i, i] = max(c, 1)
    if not c: rhs[i] = G[z, x]
G[zone] = spsolve(csr_matrix(A), rhs); G = np.where(zone, nd.gaussian_filter(G, 1), G); print(zone.sum(), 'm² laid flat, ground there', np.percentile(G[zone], [0, 2, 50, 98, 100]).round(2), file=sys.stderr)
# what's planted: a tree or a bush wherever it stood highest
top = np.where(flat & have, hi - G, 0); left = np.where(flat & ~some([area(*k) for k in BARE]) & ~nd.binary_dilation(made, iterations=1), nd.gaussian_filter(top, 1), 0); trees = []; bushes = []; zz, xx = np.mgrid[0:NZ, 0:NX]
while left.max() > .42:
    z, x = divmod(int(left.argmax()), NX); h = top[max(0, z - 1):z + 2, max(0, x - 1):x + 2].max(); d = (zz - z) ** 2 + (xx - x) ** 2
    if h >= 3.1 and not nd.binary_dilation(made, iterations=2)[z, x]: w = min(4, max(1.9, np.sqrt(((top > h * .5) & (d < 30)).sum() / np.pi))); trees += [round(x + X0 + .5, 1), round(z + Z0 + .5, 1), round(float(w), 1), round(float(min(11.5, max(5.2, h * 1.15))), 1)]; R = 4.6 if h < 6 else 5.6
    else: s = min(2.4, max(.7, h)); bushes += [round(x + X0 + .5, 1), round(z + Z0 + .5, 1), round(float(s), 1)]; R = 2 + s
    left[d < R * R] = 0
print(len(trees) // 4, 'trees,', len(bushes) // 3, 'bushes', file=sys.stderr)
# what still sticks up when that's done, to look over
x, z = P[:, 0], P[:, 2]; i = np.clip((x - X0).astype(int), 0, NX - 1); j = np.clip((z - Z0).astype(int), 0, NZ - 1); h = P[:, 1] - G[j, i]; stay = np.zeros((NZ, NX)); tops = [(shape(k), k[0]) for k in KEEP]
ok = ~nd.binary_erosion(zone, iterations=1)[j, i]
for q, t in tops: ok |= q[j, i] & (h <= t)
np.maximum.at(stay, (j[ok], i[ok]), h[ok]); lab, n = nd.label((stay > .9) & ~banks & ~round_ & (near > -.5), structure=ONES)
for k in range(1, n + 1):
    q = lab == k
    if stay[q].max() > 1.1: zc, xc = nd.center_of_mass(q); print(f'  still up: {xc + X0:.0f},{zc + Z0:.0f}  {q.sum()} m2, {stay[q].max():.1f} m high, colour {col[q].mean(0).round()}', file=sys.stderr)
# packed two metres to a square: how many rows on, which column, how many, then how high the ground is in each
S = zone.reshape(NZ // 2, 2, NX // 2, 2).any((1, 3)); W = np.where(zone, 1., 1e-3); Y = ((G * W).reshape(NZ // 2, 2, NX // 2, 2).sum((1, 3))) / W.reshape(NZ // 2, 2, NX // 2, 2).sum((1, 3)); out = bytearray(); last = 0
for j in range(NZ // 2):
    i = 0
    while i < NX // 2:
        if not S[j, i]: i += 1; continue
        k = i
        while k < NX // 2 and S[j, k] and k - i < 250: k += 1
        out += bytes([j - last, i, k - i]) + bytes(int(np.clip(round((v + 2.5) * 40), 0, 255)) for v in Y[j, i:k]); last = j; i = k
num = lambda v: str(v)[:-2] if str(v).endswith('.0') else str(v)
print(f'''// Made by tools/trim-yard.py: don't edit it by hand.
// Where the drone scan has a tree or a bush in it, which only ever came out as a torn shell: the ground underneath, and what's planted there instead (see yard-edge.mjs for what's done with it).
export const X0 = {X0}, Z0 = {Z0}, CELL = 2, NX = {NX // 2}, NZ = {NZ // 2};
// the ground, in squares: how many rows further on, which column, how many of them, and then how high each is ((number / 40) - 2.5)
export const GROUND = '{base64.b64encode(bytes(out)).decode()}';
// what's left alone in there, up to how high: wrecks, tanks, containers, the old house (how high it is, then x, z right round it)
export const KEEP = {json.dumps([[round(float(v), 1) for v in k] for k in KEEP], separators=(',', ':')).replace('.0,', ',').replace('.0]', ']')};
// trees: x, z, how wide, how high
export const TREES = [{','.join(num(v) for v in trees)}];
// bushes: x, z, how high
export const BUSHES = [{','.join(num(v) for v in bushes)}];''')
if len(sys.argv) > 2:
    k = 3; im = Image.fromarray(col.astype(np.uint8)).resize((NX * k, NZ * k), Image.BILINEAR).convert('RGBA'); ov = np.zeros((NZ, NX, 4), np.uint8); ov[zone] = (255, 0, 0, 45); ov[flat] = (255, 0, 0, 90); ov[made] = (0, 255, 0, 90); ov[banks & (H > .5)] = (0, 160, 255, 90)
    im = Image.alpha_composite(im, Image.fromarray(ov, 'RGBA').resize((NX * k, NZ * k), Image.NEAREST)); d = ImageDraw.Draw(im); at = lambda x, z: ((x - X0) * k, (z - Z0) * k); d.line([at(*p) for p in LINE] + [at(*LINE[0])], fill='white')
    for i in range(0, len(trees), 4): u, v = at(*trees[i:i + 2]); w = trees[i + 2] * k; d.ellipse([u - w, v - w, u + w, v + w], outline='cyan', width=2)
    for i in range(0, len(bushes), 3): u, v = at(*bushes[i:i + 2]); w = bushes[i + 2] * k / 2; d.ellipse([u - w, v - w, u + w, v + w], outline='yellow')
    im.convert('RGB').save(sys.argv[2], quality=88)
