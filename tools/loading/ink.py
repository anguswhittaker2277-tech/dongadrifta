# Draws a picture from the studio's sheets: flat colour + where the light falls -> hard-edged light and shadow, a rim light, reflections and ink.
import json, sys, numpy as np, cv2
cv2.setNumThreads(2); A = np.float32
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
blur = lambda x, s: cv2.GaussianBlur(np.asarray(x, A), (0, 0), max(s, .3))
mix = lambda a, b, k: a + (b - a) * k
H3 = lambda c: (np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], A) / 255) ** 2.2      # '#rrggbb' as light
def load(d):
    g = lambda k: cv2.cvtColor(cv2.imread(f'{d}/{k}.png'), cv2.COLOR_BGR2RGB).astype(A) / 255
    import os; S = {k: g(k) for k in ('albedo', 'normal', 'depth', 'key', 'shine')}; S['rim'] = g('rim') if os.path.exists(f'{d}/rim.png') else S['key'] * 0; S['top'] = g('top')[..., 0] if os.path.exists(f'{d}/top.png') else None; C = S['cam'] = json.load(open(f'{d}/cam.json'))
    q = S.pop('depth'); z = q[..., 0] + q[..., 1] / 255 + q[..., 2] / 65025; S['mask'] = z < .99999; n, f = C['near'], C['far']; S['z'] = np.where(S['mask'], 2 * n * f / (f + n - (np.minimum(z, .99999) * 2 - 1) * (f - n)), f).astype(A)
    N = S['normal']; flat = N.sum(-1) < .02; N = N * 2 - 1; H, W = z.shape; t = np.tan(np.radians(C['fov'] / 2)); y, x = np.mgrid[0:H, 0:W].astype(A); D = np.dstack([(x / W * 2 - 1) * t * W / H, -(y / H * 2 - 1) * t, -np.ones((H, W), A)])
    P = cv2.GaussianBlur(D * S['z'][..., None], (0, 0), 1.5); M = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)); M /= np.linalg.norm(M, axis=-1, keepdims=True) + 1e-9; M *= np.where((M * -P).sum(-1, keepdims=True) < 0, -1, 1)
    N[flat] = M[flat]; S['n'] = (N / (np.linalg.norm(N, axis=-1, keepdims=True) + 1e-6)).astype(A); S['flat'] = flat & S['mask']; S['key'] = S['key'][..., 0]; S['rim'] = S['rim'][..., 0]; S['dir'] = (D / np.linalg.norm(D, axis=-1, keepdims=True)).astype(A); S['R'] = np.array(C['view'], A).reshape(4, 4)[:3, :3]; S['V'] = np.array(C['view'], A).reshape(4, 4).T; S['k'] = (H * W) ** .5 / 2400; return S
def kuwahara(im, r):      # paints out fine texture but keeps the edges of things
    im = im.astype(A); best = out = None; lum = im.mean(-1); s = 2 * r + 1; y, x = np.mgrid[-r:r + 1, -r:r + 1].astype(A); d = np.hypot(x, y); g = np.exp(-d * d / (r * r))
    for k in range(8):
        K = ((d <= r) & ((np.abs((np.arctan2(y, x) - k * np.pi / 4 + np.pi) % (2 * np.pi) - np.pi) < np.pi / 6) | (d < 1))) * g; K = (K / K.sum()).astype(A); m = cv2.filter2D(im, -1, K); l = cv2.filter2D(lum, -1, K); v = cv2.filter2D(lum * lum, -1, K) - l * l
        if best is None: best, out = v, m
        else: b = v < best; best = np.where(b, v, best); out = np.where(b[..., None], m, out)
    return out
def edges(S, sil, crease, col):
    z, N, a = S['z'], S['n'], S['albedo']; o = [0, 0, 0]; sh = lambda q, x, y: np.roll(np.roll(q, y, 0), x, 1)
    for dx, dy in ((1, 0), (0, 1), (1, 1), (1, -1)):
        zz, zb = sh(z, dx, dy), sh(z, -dx, -dy); o[0] = np.maximum(o[0], np.abs(zz + zb - 2 * z) / np.minimum(z, np.minimum(zz, zb))); o[1] = np.maximum(o[1], 1 - (sh(N, dx, dy) * N).sum(-1)); o[2] = np.maximum(o[2], np.abs(sh(a, dx, dy) - a).max(-1))
    for q in o: q[:2] = q[-2:] = 0; q[:, :2] = q[:, -2:] = 0
    return st(sil * .6, sil, o[0]), st(crease * .6, crease, o[1]) * ~S['flat'], st(col * .6, col, o[2]) * ~S['flat']
def where(S, p):      # where a spot in the world is in the picture: across and down, both in heights of it
    C = S['cam']; q = S['V'] @ np.array([*p, 1.]); t = np.tan(np.radians(C['fov'] / 2)); return (q[0] / -q[2] / t + C['W'] / C['H']) / 2, (1 - q[1] / -q[2] / t) / 2
def fat(e, r):
    if r <= .5: return np.asarray(e, A)
    n = int(np.ceil(r)) * 2 + 1; y, x = np.mgrid[:n, :n] - n // 2; return cv2.dilate(np.asarray(e, A), (np.hypot(x, y) <= r).astype(np.uint8))
def env(P, R):      # what a shiny thing's got in it: the sky down to a hard, wobbly horizon, and dark ground
    a = np.arctan2(R[..., 0], R[..., 2]); h = R[..., 1] + .035 * np.sin(a * 7) + .02 * np.sin(a * 17 + 1); t = np.clip(h, 0, 1)[..., None] ** .55; sky = mix(np.array(P['low']) * 1.25, np.array(P['top']) * 1.1, t); return mix(np.array(P['ground']) * (.6 + .5 * np.clip(-h, 0, 1)[..., None]), sky, st(-.012, .012, h)[..., None])
def draw(S, P, **o):
    # P: sh, mid, lit, hi = what the light does to a colour in shade, half light, full light and a highlight; rim = the light from behind; ink; low, top, ground = the sky and what's under it
    g = lambda k, d: o.get(k, d); k = S['k']; lin = S['albedo'] ** 2.2; sat = g('sat', 1.0); lin = np.clip(mix(lin.mean(-1, keepdims=True), lin, sat), 0, 1) * g('gain', 1); lin = kuwahara(lin, max(1, int(round(g('paint', 0) * k)))) if g('paint', 0) else lin
    L = np.clip(S['key'], 0, 1); L = np.where(S['flat'], np.maximum(L, g('lift', 0)), L).astype(A); cav = 0
    for r, w in ((5, 1.2), (16, .9), (50, .6)):      # (tucked in behind something: but not if that's a long way in front)
        dz = S['z'] - blur(S['z'], r * k); by = S['z'] - cv2.erode(S['z'], np.ones((int(r * k * 4.4) | 1,) * 2, np.uint8)); cav = cav + np.clip(dz / np.maximum(S['z'], .1) * w * 22, -.5, 1) * st(.9, .45, by) * np.where(S['flat'], 0 if r > 5 else 1, 1) / 3
    L = blur(L * (1 - np.clip(cav, 0, 1) * g('ao', .8)), 2.2 * k); a, b, c = g('steps', (.14, .44, .86)); w = g('soft', .03); s1, s2, s3 = (st(q - w, q + w, L) for q in (a, b, c))
    Nw = np.einsum('ij,hwj->hwi', S['R'], S['n']); up = np.clip(Nw[..., 1] * .5 + .5, 0, 1)[..., None]; sh = np.array(P['sh'], A) * (.72 + .55 * up); ro = S['shine'][..., 0]; me = S['shine'][..., 1]; gl = st(.62, .25, ro)
    m = mix(mix(sh, np.array(P['mid'], A), s1[..., None]), np.array(P['lit'], A), s2[..., None]); C = lin * m; C = mix(C, np.array(P['hi'], A), (s3 * (.05 + .3 * gl) * g('gloss', 1) * (ro < .8))[..., None])
    if g('mirror', 1): nv = np.clip(-(S['n'] * S['dir']).sum(-1), 0, 1); R = S['dir'] - 2 * (S['dir'] * S['n']).sum(-1, keepdims=True) * S['n']; R = np.einsum('ij,hwj->hwi', S['R'], R); F = (.10 + .75 * me + (.9 - .75 * me) * (1 - nv) ** 3) * gl * g('mirror', 1); C = mix(C, env(P, R) * mix(1, lin * 1.4 + .1, me[..., None] * .8), np.clip(F, 0, .9)[..., None])
    C = C + lin * S['shine'][..., 2:3] * g('glow', 1.5)
    if S['top'] is not None:      # (floors, not the tops of people's hands)
        gr = cv2.morphologyEx(np.maximum(S['flat'], st(.75, .92, Nw[..., 1])).astype(A), cv2.MORPH_OPEN, np.ones((int(26 * k) | 1,) * 2, np.uint8))
        q = g('contact', 10) * k; tp = blur(st(.05, .8, S['top']) * gr, q) / np.maximum(blur(gr, q), 1e-3); C = C * mix(1, mix(np.array(P['under'], A), np.ones(3, A), tp[..., None]), (gr * g('under', 1))[..., None])
    fr = 1 - np.clip(S['n'][..., 2], 0, 1); Rm = blur(st(.10, .2, S['rim']) * st(*g('rimw', (.30, .48)), fr), 1.5 * k) * g('rim', 1); C = C * (1 - Rm[..., None] * .75) + np.array(P['rim'], A) * Rm[..., None] * (.35 + .65 * np.sqrt(np.clip(lin, 0, 1)))
    if g('lines', (.05, .35, .10)):
        s, c, q = edges(S, *g('lines', (.05, .35, .10))); dark = 1 - s2; r = g('pen', 4.6) * k; ink = blur(np.maximum.reduce([fat(s, r), fat(s, r * 1.8) * dark, fat(c, r * .45), fat(q, r * .35) * .9, fat(q, r * .75) * dark * .9]), 1.1 * k) * g('ink', 1)
        C = mix(C, np.array(P['ink'], A), ink[..., None])
    if g('tint', 0): C = C * mix(np.ones(3, A), np.array(g('tint', 0), A), blur(S['flat'], k)[..., None])      # what colour the light on the bare ground is
    if g('haze', 0): d, mx, p0 = g('haze', 0); hz = (1 - np.exp(-np.maximum(S['z'] - p0, 0) / d)) * mx; C = mix(C, np.array(P['haze'], A), hz[..., None])
    return np.clip(C, 0, None)
def cut(S, C, grow=1.2):      # the drawing with everything that isn't it see-through (its outline goes just outside)
    k = S['k']; m = blur(fat(S['mask'].astype(A), grow * 4.6 * k * .55), .9 * k); return np.dstack([C, np.clip(m * 1.15 - .05, 0, 1)])
def sky(P, W, H, seed=3, horizon=.62, sun=None, cloud=.5, scale=1., streak=3.2):
    r = np.random.RandomState(seed); y, x = np.mgrid[0:H, 0:W].astype(A); y /= H; x /= H; t = np.clip(y / horizon, 0, 1)[..., None]; C = mix(np.array(P['top'], A), np.array(P['mids'], A), st(0, .62, t)); C = mix(C, np.array(P['low'], A), st(.45, 1, t))
    def noise(fx, fy, ph): n = r.rand(64, 64).astype(A); n = np.pad(n, 3, mode='wrap'); return cv2.remap(n, (x * fx + ph) % 64 + 3, (y * fy + ph) % 64 + 3, cv2.INTER_CUBIC)
    n = sum(noise(f * 2.2 * scale, f * 2.2 * scale * streak, i * 7) * a for i, (f, a) in enumerate(((1, .5), (2.1, .26), (4.3, .14), (9, .07), (19, .03))))
    if sun: sx, sy, sr, sc = sun; d = np.hypot(x - sx * W / H, y - sy); C = C + np.array(sc, A) * (np.exp(-(d / (sr * 3.2)) ** 1.1) * .9)[..., None]; C = mix(C, np.array(sc, A) * 1.7, st(sr + .002, sr - .002, d)[..., None])
    e = .56 - .12 * cloud; b = (1 - .5 * t[..., 0]) if cloud else 0
    for lv, k in ((e, .55), (e + .045, .6), (e + .09, .65)): C = mix(C, np.array(P['cloud'], A) * (1.25 - .25 * t) if lv != e else np.array(P['cshade'], A), (st(lv - .004, lv + .004, n) * k * (cloud > 0))[..., None])
    return C
def over(bg, C, m): return bg * (1 - m[..., None]) + C * m[..., None]
def out(C, grain=.012, seed=1):
    C = np.clip(C, 0, 1) ** (1 / 2.2); a = C[..., 3:] ** 2.2 if C.shape[-1] == 4 else None; C = C[..., :3]; C = C * C * (3 - 2 * C) * .35 + C * .65; C = C + np.random.RandomState(seed).normal(0, grain, C.shape[:2]).astype(A)[..., None] if grain else C; return np.clip(np.dstack([C, a]) if a is not None else C, 0, 1)
def save(p, im, q=92):
    im = (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8); cv2.imwrite(p, cv2.cvtColor(im, cv2.COLOR_RGBA2BGRA if im.shape[-1] == 4 else cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY if p.endswith('webp') else cv2.IMWRITE_JPEG_QUALITY, q])
# late sun, deep violet shadows
DUSK = dict(under=(.30, .20, .36), sh=(.17, .11, .29), mid=(.60, .40, .47), lit=(1.15, .97, .76), hi=(1, .90, .66), rim=(1.0, .40, .10), ink=(.012, .008, .022), top=H3('#3a1c5a'), mids=H3('#c2436a'), low=H3('#ffb25a'), ground=H3('#2a1630'), haze=H3('#f08a5c'), cloud=H3('#ff9d6b'), cshade=H3('#a8396d'))
