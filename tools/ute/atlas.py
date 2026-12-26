# the one picture sheet: everything that has writing or fine detail on it, drawn here (nothing's copied off a photo)
import io, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W = H = 1024
BOX = dict(floor=(0, 0, 448, 448), sign=(452, 0, 1020, 284), head=(0, 624, 1020, 844), spot=(840, 288, 1020, 468), plate=(452, 428, 708, 500), fog=(712, 428, 836, 552), blink=(452, 504, 548, 540), red=(552, 504, 632, 548), mirror=(840, 472, 968, 560), tail=(0, 452, 256, 516), dash=(0, 520, 256, 620), caution=(260, 452, 420, 532))
UV = {k: ((a + 1.5) / W, (b + 1.5) / H, (c - 1.5) / W, (d - 1.5) / H) for k, (a, b, c, d) in BOX.items()}
F = lambda s, w='Black': ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-%s.otf' % w, s)
def words(size, text, col, w='Black', pad=0):      # letters stretched to fill a box
    f = F(200, w); b = f.getbbox(text); im = Image.new('L', (b[2] - b[0], b[3] - b[1]), 0); ImageDraw.Draw(im).text((-b[0], -b[1]), text, 255, f); m = im.resize((int(size[0] - 2 * pad), int(size[1] - 2 * pad)), Image.LANCZOS); o = Image.new('RGBA', (int(size[0]), int(size[1])), (*col, 0)); o.paste(Image.new('RGBA', m.size, (*col, 255)), (pad, pad), m); return o
def noise(n, cell, r): q = r.random((n // cell + 3, n // cell + 3)); return np.asarray(Image.fromarray((q * 255).astype(np.uint8)).resize((n + cell * 2, n + cell * 2), Image.BICUBIC), float)[cell // 2:cell // 2 + n, cell // 2:cell // 2 + n] / 255
def floor(n=448):      # alloy planks running back to front, with a working life on them
    r = np.random.default_rng(11); x = np.arange(n); y = np.arange(n)[:, None]; a = np.full((n, n, 3), (171, 170, 167), float); a += (np.sin(x * 2 * np.pi / 7) * 5)[None, :, None]; pl = x % 45; a -= np.where(pl < 2, 58, np.where(pl == 2, -16, 0))[None, :, None]; a += (r.normal(0, 1, n) * 3)[None, :, None]; dirt = np.clip(noise(n, 110, r) * .9 + noise(n, 41, r) * .55 + noise(n, 13, r) * .25 - .82, 0, 1)[..., None] * 1.3; dirt = np.clip(dirt + np.clip(1 - x[None, :, None] / 34, 0, 1) * .5 + np.clip(1 - (n - 1 - x)[None, :, None] / 34, 0, 1) * .5 + np.clip(1 - y[:, :, None] / 40, 0, 1) * .5 + np.clip(1 - (n - 1 - y)[:, :, None] / 30, 0, 1) * .4, 0, .85); a = a * (1 - dirt) + np.array([128, 98, 72]) * dirt; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); o = Image.new('L', (n, n), 0); d = ImageDraw.Draw(o)
    for _ in range(44): u, v = r.integers(0, n, 2); q = r.choice([2, 3, 5, 9], p=[.4, .3, .2, .1]); d.ellipse((u - q, v - q * r.uniform(.6, 1), u + q, v + q * r.uniform(.6, 1)), fill=int(r.integers(70, 190)))
    for _ in range(70): u, v = r.integers(0, n, 2); L = r.integers(8, 60); t = r.normal(np.pi / 2, .5); d.line((u, v, u + np.cos(t) * L, v + np.sin(t) * L), fill=int(r.integers(25, 80)), width=1)
    im.paste((44, 38, 34), (0, 0), o.filter(ImageFilter.GaussianBlur(1.1))); s = Image.new('L', (n, n), 0); d = ImageDraw.Draw(s)
    for _ in range(50): u, v = r.integers(0, n, 2); L = r.integers(10, 90); t = r.normal(np.pi / 2, .35); d.line((u, v, u + np.cos(t) * L, v + np.sin(t) * L), fill=int(r.integers(40, 110)), width=1)
    im.paste((226, 226, 224), (0, 0), s); return im
def headlight(g, w, h, k=3):
    """what's behind the lens, worked out the way a mirror would: every bit of the reflectors has a slope, and shows the bit of sky or ground it points at. g: where things are, in metres from the top inner corner"""
    W_, H_ = g['size']; X, Y = np.meshgrid((np.arange(w * k) + .5) / (w * k) * W_, (np.arange(h * k) + .5) / (h * k) * H_); r = np.random.default_rng(3); ss = lambda a, b, t: np.clip((t - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((t - a) / (b - a), 0, 1)); mix = lambda a, b, t: np.asarray(a) * (1 - t[..., None]) + np.asarray(b) * t[..., None]
    def world(nx, ny):      # what a mirror leaning that way shows from in front: sky up top, dark ground, and the black of whatever's standing about
        nz = 1 / np.sqrt(1 + nx * nx + ny * ny); rx, ry = 2 * nz * nz * nx, 2 * nz * nz * ny; az = np.arctan2(rx, 2 * nz * nz - 1); sky = mix((.80, .87, .94), (.10, .17, .29), ss(-.05, .80, ry)); gr = mix((.42, .42, .44), (.075, .088, .115), ss(0, .70, -ry)); t = ss(-.10, .10, ry); c = gr * (1 - t[..., None]) + sky * t[..., None]
        shade = .30 + .70 * ss(-.55, .75, np.cos(az * 2.1 - .9) + .45 * np.cos(az * 5.3 + ry * 2.2)); c = c * shade[..., None]; return c + np.exp(-((rx + .34) ** 2 + (ry - .46) ** 2) / .016)[..., None] * 1.0 + np.exp(-((rx - .52) ** 2 + (ry - .22) ** 2) / .006)[..., None] * .55
    def cup(c, R, kx, ky, pitch, seed):      # a pressed bowl: hollow, with upright flutes in it, cut into bands
        q = np.random.default_rng(seed); dx, dy = X - c[0], Y - c[1]; row = .026; band = np.clip(((dy + .10) / row).astype(int), 0, 11); col = np.clip(((dx + .30) / pitch).astype(int), 0, 200); j = q.normal(0, 1, (12, 201, 2)); f = ((dx + .30) / pitch) % 1 - .5; g_ = ((dy + .10) / row) % 1 - .5; nx = -dx / R * kx + f * .34 + j[band, col, 0] * .055; ny = dy / R * ky + j[band, col, 1] * .07 + g_ * .22; e = np.exp(-((np.abs(f) - .5) / .07) ** 2) * .30 + np.exp(-((np.abs(g_) - .5) / .035) ** 2) * .35; return world(nx, ny) * (1 - e)[..., None], np.hypot(dx, dy * 1.15)
    hi, lo = [np.array(g[n], float) for n in ('high', 'low')]; A, da = cup(hi, .060, 1.15, 1.0, .0072, 4); B, db = cup(lo, .078, 1.25, 1.05, .0086, 8); C = np.where((db < da * 1.25)[..., None], B, A); seam = np.abs(db - da * 1.25); C = C * (1 - .55 * np.exp(-(seam / .0035) ** 2))[..., None]
    for c, d, rad in ((hi, da, .0125), (lo, db, .0145)):      # a cap over each bulb
        t = np.clip(d / rad, 0, 1); cap = mix((.46, .49, .53), (.10, .11, .13), t ** 2) + np.exp(-(((X - c[0] + rad * .3) ** 2 + (Y - c[1] + rad * .4) ** 2) / (rad * .28) ** 2))[..., None] * .8; C = np.where((d < rad)[..., None], cap, C * (1 - .5 * np.exp(-((d - rad) / .004) ** 2))[..., None])
    F_ = g['frame']; fx = np.interp(Y, F_[np.argsort(F_[:, 1]), 1], F_[np.argsort(F_[:, 1]), 0]); end = X - fx; dark = mix((.050, .062, .085), (.012, .015, .021), ss(0, .10, end)); C = np.where((end > 0)[..., None], dark, C)
    b = np.array(g['blink'], float); dx, dy = X - b[0] + (Y - b[1]) * .22, Y - b[1]; box = np.maximum(np.abs(dx) / .040, np.abs(dy) / .028); q = np.hypot(dx, dy * 1.2); an = np.arctan2(dy * 1.2, dx); i, j = (np.floor((an + np.pi) / (2 * np.pi) * 26).astype(int) % 26, np.digitize(q, [.0125, .0205, .0290, .0385])); v = r.uniform(.70, 1.10, (26, 5))[i, j] * (.92 + .16 * ((an + np.pi) / (2 * np.pi) * 26 % 1)); gl = np.exp(-q ** 2 / .00052); bl = mix((.36, .31, .28), (1.0, .84, .64), np.clip(gl * 1.25, 0, 1)) * v[..., None] * (.80 + .25 * ss(-.028, .028, dy))[..., None]; C = np.where(((box < 1) & (end > .004))[..., None], bl, C); C = np.where(((np.abs(box - 1) < .05) & (end > .004))[..., None], np.array([.34, .37, .41]), C)
    m = np.array(g['amber'], float); C = np.where(((np.abs(X - m[0]) < .021) & (np.abs(Y - m[1] - (X - m[0]) * .10) < .0085) & (end > .004))[..., None], np.array([.60, .235, .05]) * (.8 + .5 * (np.floor(X / .0032) % 2))[..., None], C)
    T_ = g['tail']; o = np.argsort(T_[:, 1]); td = np.interp(Y, T_[o, 1], T_[o, 0]) - X; C = np.where(((np.abs(td - .017) < .0115) & (Y > T_[o[0], 1] + .030) & (Y < T_[o[0], 1] + .094))[..., None], mix((.36, .44, .52), (.10, .14, .20), ss(.0, .11, Y)) * (.90 + .20 * (np.floor(Y / .0036) % 2))[..., None], C)
    C = np.where((np.abs(end) < .0034)[..., None], mix((.80, .85, .90), (.30, .34, .39), np.abs(end) / .0034), C); v = np.clip(C, 0, 1); v = np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055); return Image.fromarray((v * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)
def image(info=None):
    im = Image.new('RGB', (W, H), (96, 96, 96)); at = lambda k: BOX[k]; sz = lambda k: (BOX[k][2] - BOX[k][0], BOX[k][3] - BOX[k][1]); im.paste(floor(), at('floor')[:2]); r = np.random.default_rng(5)
    # sign
    w, h = sz('sign'); s = Image.new('RGB', (w, h), (240, 178, 12)); d = ImageDraw.Draw(s); d.rounded_rectangle((7, 7, w - 8, h - 8), 14, outline=(18, 16, 14), width=6); t = words((w - 56, 128), 'OVERSIZE', (18, 16, 14)); s.paste(t, (28, 26), t); t = words((w - 100, 78), 'LOAD AHEAD', (18, 16, 14)); s.paste(t, (50, 176), t); a = np.asarray(s, float); k = np.clip(noise(568, 60, r)[:h, :w] + noise(568, 17, r)[:h, :w] * .4 - .72, 0, 1)[..., None] * .75; a = a * (1 - k) + np.array([150, 112, 70]) * k; im.paste(Image.fromarray(a.astype(np.uint8)), at('sign')[:2])
    if info and 'head' in info: im.paste(headlight(info['head'], *sz('head')), at('head')[:2])
    # spotlight cover: green, with a honeycomb you can see the lamp through
    w, h = sz('spot'); s = Image.new('RGB', (w * 3, h * 3), (38, 104, 44)); d = ImageDraw.Draw(s); c = w * 1.5
    for q, col in ((1, (32, 92, 40)), (.93, (74, 158, 70)), (.86, (48, 122, 52))): d.ellipse((c - c * q, c - c * q, c + c * q, c + c * q), fill=col)
    g = 33
    for i in range(-9, 10):
        for j in range(-10, 11):
            x, y = c + (i + (j % 2) / 2) * g, c + j * g * .866; q = np.hypot(x - c, y - c) / c
            if q < .80: v = 1 - q * .45; v *= r.uniform(.86, 1.08); d.regular_polygon((x, y, 16.5), 6, fill=(int(128 * v), int(172 * v), int(118 * v))); d.regular_polygon((x, y, 11), 6, fill=(int(min(255, 205 * v)), int(min(255, 224 * v)), int(min(255, 196 * v))))
    im.paste(s.resize((w, h), Image.LANCZOS), at('spot')[:2])
    # made-up plate
    w, h = sz('plate'); s = Image.new('RGB', (w, h), (232, 230, 222)); d = ImageDraw.Draw(s); d.rounded_rectangle((2, 2, w - 3, h - 3), 7, outline=(26, 26, 28), width=2); t = words((w - 44, 44), 'MADMAN', (20, 20, 22), 'Bold'); s.paste(t, (22, 14), t); im.paste(s, at('plate')[:2])
    # LED lamp face
    w, h = sz('fog'); s = Image.new('RGB', (w * 2, h * 2), (30, 32, 35)); d = ImageDraw.Draw(s)
    for i in range(4):
        for j in range(4): x, y = 32 + i * 61, 32 + j * 61; d.rounded_rectangle((x - 27, y - 27, x + 27, y + 27), 9, fill=(104, 110, 118)); d.rounded_rectangle((x - 20, y - 20, x + 20, y + 20), 9, fill=(168, 175, 184)); d.ellipse((x - 10, y - 10, x + 10, y + 10), fill=(238, 240, 226))
    im.paste(s.resize((w, h), Image.LANCZOS), at('fog')[:2]); w, h = sz('blink'); s = Image.new('RGB', (w, h), (205, 112, 24)); d = ImageDraw.Draw(s); [d.line((i, 0, i, h), fill=(168, 84, 14)) for i in range(0, w, 5)]; d.rectangle((0, 0, 34, h), fill=(210, 214, 216)); [d.line((i, 0, i, h), fill=(166, 172, 176)) for i in range(0, 34, 5)]; im.paste(s, at('blink')[:2]); w, h = sz('red'); s = Image.new('RGB', (w, h), (150, 18, 16)); d = ImageDraw.Draw(s); [d.line((i, 0, i - 20, h), fill=(196, 44, 36)) for i in range(0, w + 24, 6)]; im.paste(s, at('red')[:2])
    w, h = sz('mirror'); y = np.linspace(0, 1, h)[:, None]; g = np.where(y < .52, np.array([[92, 142, 190]]) * (1 - y / .52) + np.array([[206, 214, 214]]) * (y / .52), np.array([[150, 122, 92]]) * (1 - (y - .52) / .48 * .3)); im.paste(Image.fromarray(np.broadcast_to(g[:, None], (h, w, 3)).astype(np.uint8)), at('mirror')[:2])
    # tail light: reverse, blinker, then red to the outside
    w, h = sz('tail'); s = Image.new('RGB', (w, h), (20, 20, 21)); d = ImageDraw.Draw(s)
    for a, b, c1, c2 in ((6, 66, (206, 208, 206), (170, 173, 172)), (72, 142, (206, 112, 22), (166, 82, 12)), (148, 250, (178, 22, 18), (128, 10, 10))): 
        d.rounded_rectangle((a, 6, b, h - 7), 5, fill=c1); [d.line((i, 8, i, h - 9), fill=c2) for i in range(a + 4, b - 2, 6)]; [d.line((a + 2, i, b - 2, i), fill=c2) for i in range(14, h - 9, 9)]
    im.paste(s, at('tail')[:2])
    # dash: two dials, and a screen with the paddock map up
    w, h = sz('dash'); s = Image.new('RGB', (w * 3, h * 3), (10, 11, 13)); d = ImageDraw.Draw(s)
    for cx in (95, 270):
        d.ellipse((cx - 82, 150 - 82 - 10, cx + 82, 150 + 82 - 10), outline=(96, 104, 112), width=5)
        for i in range(11): a = np.radians(135 + i * 27); d.line((cx + np.cos(a) * 62, 140 + np.sin(a) * 62, cx + np.cos(a) * 75, 140 + np.sin(a) * 75), fill=(224, 230, 234), width=4)
        a = np.radians(160 if cx < 150 else 148); d.line((cx, 140, cx + np.cos(a) * 62, 140 + np.sin(a) * 62), fill=(226, 60, 32), width=6); d.ellipse((cx - 10, 130, cx + 10, 150), fill=(40, 42, 46))
    d.rounded_rectangle((404, 16, 756, 284), 14, fill=(22, 30, 34)); d.polygon([(410, 210), (520, 150), (600, 190), (750, 110), (750, 276), (410, 276)], fill=(46, 62, 44)); d.line([(414, 270), (500, 190), (590, 170), (640, 90), (740, 40)], fill=(236, 196, 70), width=9); d.ellipse((575, 156, 603, 184), fill=(70, 150, 236)); im.paste(s.resize((w, h), Image.LANCZOS), at('dash')[:2])
    w, h = sz('caution'); s = Image.new('RGB', (w, h), (238, 186, 24)); d = ImageDraw.Draw(s); [d.polygon([(i, 0), (i + 12, 0), (i, 14), (i - 12, 14)], fill=(20, 18, 16)) for i in range(0, w + 24, 24)]; [d.polygon([(i, h - 14), (i + 12, h - 14), (i, h), (i - 12, h)], fill=(20, 18, 16)) for i in range(0, w + 24, 24)]; t = words((w - 24, 24), 'HANDS OFF', (20, 18, 16)); s.paste(t, (12, 28), t); im.paste(s, at('caution')[:2])
    im = im.crop((0, 0, 1024, 1024)); b = io.BytesIO(); im.save(b, 'PNG'); im.save('../atlas.png'); return b.getvalue(), 'image/png'
