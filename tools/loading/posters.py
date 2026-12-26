# Paints what take.cjs photographed: python3 posters.py [name...], all of them if none are named (JOBS at a time, three unless you say).
# Each comes out as two sheets in loading/ (or $OUT): <name>-b.webp is everything behind, <name>-f.webp is who or what's in front, cut out. There's a proof of the
# two together in $WORK, next to the photos.
import sys, os, tempfile; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); from ink import *
WORK = os.environ.get('WORK') or os.path.join(tempfile.gettempdir(), 'donga-loading'); OUT = os.environ.get('OUT') or os.path.join(HERE, '..', '..', 'loading')
rs = np.random.RandomState
def pal(base, **k): d = dict(base); d.update({a: (H3(b) if isinstance(b, str) else b) for a, b in k.items()}); return d
def grid(H, W): y, x = np.mgrid[0:H, 0:W].astype(A); return x / H, y / H
def noise(H, W, f, seed=0, oct=4, sx=1., sy=1.):      # soft blotches, 0..1
    r = rs(seed); x, y = grid(H, W); out = 0; t = 0
    for i in range(oct): n = np.pad(r.rand(64, 64).astype(A), 3, mode='wrap'); a = .5 ** i; out = out + a * cv2.remap(n, (x * f * sx * 2 ** i + 7 * i) % 64 + 3, (y * f * sy * 2 ** i + 3 * i) % 64 + 3, cv2.INTER_CUBIC); t += a
    return out / t
def puffs(H, W, P, cols, light=(-.5, -.6, .6), seed=1, wob=.16, edge=None, lw=.0024, alpha=1., cut=(.0, .55)):
    # rolling smoke, dust or fire: a pile of balls, back ones first. P: [x, y, r] (heights of the picture), cols: shade, middle, light (or a function of the ball)
    x, y = grid(H, W); C = np.zeros((H, W, 3), A); M = np.zeros((H, W), A); L = np.array(light, A); L = L / np.linalg.norm(L); n1 = noise(H, W, 9, seed, 4); n2 = noise(H, W, 9, seed + 5, 4); lin = np.zeros((H, W), A)
    for i, (px, py, r) in enumerate(P):
        x0, x1, y0, y1 = int(max(0, (px - r * 1.4) * H)), int(min(W, (px + r * 1.4) * H)), int(max(0, (py - r * 1.4) * H)), int(min(H, (py + r * 1.4) * H));
        if x1 <= x0 or y1 <= y0: continue
        s = np.s_[y0:y1, x0:x1]; dx = (x[s] - px) / r + (n1[s] - .5) * wob * 5; dy = (y[s] - py) / r + (n2[s] - .5) * wob * 5; d2 = dx * dx + dy * dy; d = np.sqrt(d2); aa = 1.2 / (r * H); m = st(1 + aa, 1 - aa, d); z = np.sqrt(np.clip(1 - d2, 0, 1)); l = dx * L[0] + dy * L[1] + z * L[2] + (n1[s] - .5) * .7
        c = cols(i, px, py, r) if callable(cols) else cols; k1, k2 = st(cut[0] - .02, cut[0] + .05, l), st(cut[1] - .03, cut[1] + .04, l); q = mix(mix(np.array(c[0], A), np.array(c[1], A), k1[..., None]), np.array(c[2], A), k2[..., None])
        if edge is not None: w = lw / r; q = mix(q, np.array(edge, A), (st(1 - w * 2.2, 1 - w, d) * st(.25, -.35, l) * .8)[..., None])
        C[s] = mix(C[s], q, m[..., None]); M[s] = np.maximum(M[s], m)
    return C, M * alpha
def pile(cx, cy, w, h, n, r0, r1, seed=1, grow=1.):       # balls heaped up from a spot, the big ones further out
    r = rs(seed); P = []
    for i in range(n): t = r.rand(); a = r.uniform(-1, 1); P.append([cx + a * w * (.3 + .7 * t * grow), cy - h * t, (r0 + (r1 - r0) * t) * r.uniform(.7, 1.25)])
    return sorted(P, key=lambda q: -q[2])
def glow(C, x, y, r, col, k=1., p=1.2): X, Y = grid(*C.shape[:2]); return C + np.array(col, A) * (np.exp(-(np.hypot(X - x, Y - y) / r) ** p) * k)[..., None]
def rays(H, W, cx, cy, n, seed=1): X, Y = grid(H, W); a = np.arctan2(Y - cy, X - cx); r = rs(seed); f = r.rand(720).astype(A); f = nd.gaussian_filter1d(f, 1.6, mode='wrap'); f = (f - f.min()) / (f.max() - f.min()); return np.interp(a, np.linspace(-np.pi, np.pi, 720), f) if n else 0
from scipy import ndimage as nd
def speed(H, W, cx, cy, n, seed=1, inner=.45, thin=.006):      # streaks shooting out from a point, for something going quickly
    X, Y = grid(H, W); a = np.arctan2(Y - cy, X - cx); d = np.hypot(X - cx, Y - cy); r = rs(seed); m = np.zeros((H, W), A)
    for _ in range(n): b, w, s = r.uniform(-np.pi, np.pi), r.uniform(.3, 1) * thin, inner * r.uniform(.8, 1.7); e = np.abs((a - b + np.pi) % (2 * np.pi) - np.pi); m = np.maximum(m, st(w, w * .55, e * (1 + 0 * d)) * st(s, s + .25, d))
    return m
def bits(H, W, n, seed, x0, x1, y0, y1, s0, s1, stretch=1.): r = rs(seed); return [(r.uniform(x0, x1), r.uniform(y0, y1), r.uniform(s0, s1) * r.rand() ** .5, r.uniform(0, 6.28), r.randint(3, 6)) for _ in range(n)]
def shards(C, L, col):      # flying dirt and glass
    H = C.shape[0]; r = rs(9)
    for x, y, s, a, k in L: pts = np.array([[x + np.cos(a + j * 6.283 / k) * s * r.uniform(.5, 1.2), y + np.sin(a + j * 6.283 / k) * s * r.uniform(.5, 1.2)] for j in range(k)]) * H * 16; m = np.zeros(C.shape[:2], np.uint8); cv2.fillPoly(m, [pts.astype(np.int32)], 255, cv2.LINE_AA, 4); C = mix(C, np.array(col, A), (m / 255.).astype(A)[..., None])
    return C
def lay(C, rgb, m): return over(C, rgb, m)
def world(n): return json.load(open(f'{WORK}/{n}.json')).get('marks', {})
def lamp(S, p, col, r, k=1., steps=(.12, .45), wrap=.15, far=2.2):      # p: where it is in the world, r: how far it reaches (metres). Gives what it adds to the drawing
    lin = np.clip(S['albedo'], 0, 1) ** 2.2; D = S['dir']; Q = D * (S['z'] / np.maximum(-D[..., 2], .05))[..., None]; L = (S['V'] @ np.array([*p, 1.]))[:3].astype(A) - Q; d = np.linalg.norm(L, axis=-1); l = (S['n'] * L).sum(-1) / (d + 1e-6); l = blur((l + wrap) / (1 + wrap), 1.5 * S['k']); f = 1 / (1 + (d / r) ** far)
    t = st(steps[0] - .03, steps[0] + .03, l) * .5 + st(steps[1] - .03, steps[1] + .03, l) * .5; return (.25 + .75 * lin) * np.array(col, A) * (t * f * k * S['mask'])[..., None]
def spot(S, p): u, v = where(S, p); return u, v      # (in heights of the picture)
def screen(C, G): return 1 - (1 - np.clip(C, 0, 1)) * (1 - np.clip(G, 0, 1))
def star(H, W, x, y, r, n=8, seed=2):      # a light shining straight at you: how bright it is, all over the picture
    X, Y = grid(H, W); d = np.hypot(X - x, Y - y); a = np.arctan2(Y - y, X - x); q = np.random.RandomState(seed); s = 0
    for i in range(n): b, L = i * np.pi / n + .3, r * q.uniform(1.6, 4.2); u = np.abs((X - x) * np.sin(b) - (Y - y) * np.cos(b)); v = np.abs((X - x) * np.cos(b) + (Y - y) * np.sin(b)); s = np.maximum(s, np.clip(1 - u / (r * .10 * np.clip(1 - v / L, 0, 1) + 1e-5), 0, 1) * (v < L))
    return np.clip(st(r * .62, r * .5, d) + .75 * np.exp(-(d / (r * .95)) ** 1.2) + .85 * s, 0, 1)
def grade(C, tint=None, k=.0, vig=.25):
    H, W = C.shape[:2]; X, Y = grid(H, W); d = np.hypot((X - W / H / 2) / (W / H), Y - .5); C = C * (1 - vig * st(.35, .8, d))[..., None]; return mix(C, C.mean(-1, keepdims=True) * np.array(tint, A) * 2, k) if tint is not None else C

NOON = pal(DUSK, sh=(.13, .17, .38), mid=(.60, .56, .66), lit=(1.18, 1.10, .92), hi=(1, .98, .86), rim=(1., .84, .45), top='#0e7fae', mids='#3cc0c9', low='#f7e9b8', ground='#3a2c2a', haze='#cfe6d4', cloud='#fff6df', cshade='#a9d8d6', under=(.32, .30, .46), ink=(.010, .012, .035))
GOLD = pal(DUSK, sh=(.24, .12, .17), mid=(.70, .45, .32), lit=(1.2, 1.0, .68), hi=(1, .93, .66), rim=(1., .55, .16), top='#b8371f', mids='#f07a24', low='#ffd772', ground='#3b1712', haze='#ffc165', cloud='#ffe3a0', cshade='#e2571f', under=(.36, .2, .2), ink=(.02, .007, .008))
DAWN = pal(DUSK, sh=(.16, .16, .34), mid=(.62, .50, .58), lit=(1.12, 1.02, .90), hi=(1, .95, .82), rim=(1., .58, .42), top='#1f5f7e', mids='#7fb7a8', low='#ffd9a8', ground='#2b2a38', haze='#f3c9a4', cloud='#ffe9cf', cshade='#e79a86', under=(.32, .27, .42), ink=(.010, .012, .032))
FIRE = pal(DUSK, sh=(.17, .055, .075), mid=(.52, .24, .20), lit=(1.05, .74, .52), hi=(1, .82, .5), rim=(1.25, .52, .08), top='#1c0710', mids='#5a0f16', low='#d8431a', ground='#1a0608', haze='#b2331a', cloud='#8a2018', cshade='#3a0c14', under=(.4, .2, .2), ink=(.012, .003, .008))
NITE = pal(DUSK, sh=(.05, .07, .20), mid=(.22, .25, .48), lit=(.86, .88, 1.05), hi=(.9, .95, 1), rim=(1., .16, .22), top='#070b24', mids='#1b2a63', low='#6a4a8c', ground='#070a18', haze='#3b3a78', cloud='#33407e', cshade='#141c48', under=(.3, .3, .4), ink=(.004, .005, .016))
LAWN = pal(NOON, sh=(.15, .20, .30), mid=(.60, .60, .56), lit=(1.16, 1.08, .92), top='#1a6d8c', mids='#59b9a6', low='#fbf0c0', haze='#dcebc4', cloud='#fffbe6', cshade='#b4dcc0', rim=(1., .9, .5))
ROOM = pal(DUSK, sh=(.13, .06, .09), mid=(.55, .33, .24), lit=(1.2, .92, .58), hi=(1, .88, .6), rim=(1., .62, .22), top='#2a0f12', mids='#5a2414', low='#c4672a', ground='#1c0a0a', haze='#c4672a', under=(.5, .36, .34), ink=(.015, .006, .006))

def base(b, P, sk, **o): B = draw(b, P, **{**dict(paint=9, pen=3.4, lines=(.06, .5, .2), rim=.35, rimw=(.55, .8)), **o}); return over(sk, B, blur(b['mask'], 1))
def madman(b, f, H, W):
    P = DUSK; hz = .62; s = sky(P, W, H, seed=5, horizon=hz, sun=(.25, hz - .12, .055, H3('#ffd98a')), cloud=.8); return base(b, P, s, haze=(60, .82, 13), sat=.95, tint=(.50, .29, .42)), draw(f, P, pen=5)
def drift(b, f, H, W):
    P = NOON; s = sky(P, W, H, seed=12, horizon=.66, cloud=.75); B = draw(b, P, paint=9, pen=3.4, lines=(.06, .5, .2), rim=.35, rimw=(.55, .8), haze=(110, .7, 16), sat=1.05, mirror=.6); m = b['cam']['marks']; a = W / H
    for q in 'ab':      # where the back tyres have been
        L = [(m[f'{q}{i}'], m[f'{q}{i}x']) for i in range(24) if f'{q}{i}' in m and m[f'{q}{i}'][2] < 1 and m[f'{q}{i}x'][2] < 1]
        if len(L) > 2: pts = np.array([[p[0] * W, p[1] * H] for p, _ in L] + [[p[0] * W, p[1] * H] for _, p in L[::-1]]) * 16; t = np.zeros((H, W), np.uint8); cv2.fillPoly(t, [pts.astype(np.int32)], 255, cv2.LINE_AA, 4); t = (t / 255.).astype(A) * (.62 + .38 * noise(H, W, 26, 7, 3)); B = mix(B, B * np.array((.16, .15, .2), A), blur(t, 1.2)[..., None])
    C = over(s, B, blur(b['mask'], 1)); x, y = m['rear'][:2]; X = x * a
    q = pile(X + .26, y + .03, .52, .46, 50, .045, .17, 4) + pile(X + .06, y + .05, .24, .12, 18, .03, .07, 8); c, w = puffs(H, W, q, (H3('#7f9fc0'), H3('#c3d3de'), H3('#fffaea')), light=(-.55, -.75, .35), seed=3, edge=H3('#4d6f96'), cut=(.05, .50)); C = lay(C, c, w * .98); return C, draw(f, pal(P, low='#dfeef0', ground='#1d2433'), pen=5, mirror=.85, gain=1.45, sat=1.25)
def monster(b, f, H, W):
    P = GOLD; hz = .74; s = sky(P, W, H, seed=21, horizon=hz, sun=(.16, .40, .10, H3('#fff0b0')), cloud=.7); C = base(b, P, s, haze=(50, .85, 12), sat=.8, tint=(.46, .25, .19)); a = W / H
    q = pile(a * .5, hz + .05, a * .62, .20, 40, .05, .15, 5); c, m = puffs(H, W, q, (H3('#b0592a'), H3('#eda04c'), H3('#ffdf94')), light=(-.7, -.5, .4), seed=7, edge=H3('#7c3417')); C = lay(C, c, m * .92); return C, draw(f, P, pen=5, gain=1.08)
def bike(b, f, H, W):
    P = DAWN; hz = .86; s = sky(P, W, H, seed=33, horizon=hz, sun=(.20, .58, .085, H3('#ffe9b8')), cloud=.85); C = base(b, P, s, haze=(45, .8, 14), sat=.6, tint=(.34, .27, .34)); x, y = b['cam']['marks']['rear'][:2]; X = x * W / H; r = rs(6); gy = hz + .13
    q = pile(X - .62, gy + .02, .40, .20, 40, .035, .10, 5); q += [[X - (.10 + .46 * t) + r.normal(0, .025), y + .10 + (gy - y - .16) * t ** 1.5 + r.normal(0, .02), (.012 + .055 * t) * r.uniform(.6, 1.35)] for t in np.linspace(.02, 1, 26) if r.rand() < .85]
    c, m = puffs(H, W, q, (H3('#a4705c'), H3('#e0a67a'), H3('#ffe0ac')), light=(-.6, -.6, .4), seed=9, edge=H3('#74473f'), cut=(.05, .5)); C = lay(C, c, m * .96); C = shards(C, bits(H, W, 60, 4, X - .62, X - .03, y + .06, gy, .003, .013), H3('#5d352d')); return C, draw(f, P, pen=4.6)
def para(b, f, H, W):
    P = pal(NOON, sh=(.16, .15, .36), lit=(1.2, 1.05, .84), rim=(1., .7, .4), low='#ffe6b0', haze='#f1dcb4'); s = sky(P, W, H, seed=41, horizon=.42, cloud=.75); return base(b, P, s, haze=(260, .75, 30), sat=1.2, paint=7, pen=2.6, gain=1.2, lift=.6), draw(f, P, pen=3.4, gain=1.1)
def bang(b, f, H, W):
    P = FIRE; s = sky(P, W, H, seed=52, horizon=.7, cloud=.9); a = W / H; w = world('bang'); X, Y = .40 * a, .60
    c, m = puffs(H, W, pile(X, Y - .14, 1.05, .74, 54, .10, .27, 6), (H3('#14050a'), H3('#3c1014'), H3('#8a2a16')), light=(.0, .85, .45), seed=2, wob=.2, cut=(.12, .62)); s = glow(lay(s, c, m), X, Y, .7, H3('#ff5a1a'), .5)
    B = draw(b, P, paint=8, pen=3.4, lines=(.06, .5, .2), rim=.5, rimw=(.35, .6), haze=(90, .35, 14), sat=.95); B = B + lamp(b, [w['pump'][0], 1.6, w['pump'][2]], H3('#ff8a2a'), 9, 1.5); C = over(s, B, blur(b['mask'], 1))
    near = (H3('#ff8c12'), H3('#ffcb3d'), H3('#fff7cf')); off = (H3('#5c0f0e'), H3('#c93414'), H3('#ff8f22')); hot = lambda i, x, y, r: (lambda t: tuple(mix(np.array(p), np.array(q), t) for p, q in zip(near, off)))(np.clip(np.hypot((x - X) * .8, y - Y - .04) / .40, 0, 1) ** 1.2)
    C = glow(C, X, Y, .5, H3('#ff5a1a'), .5); c, m = puffs(H, W, pile(X, Y + .14, .54, .40, 74, .04, .135, 11), hot, light=(0, .75, .6), seed=12, wob=.2, edge=H3('#8a1a10'), cut=(.0, .52)); C = lay(C, c, m); C = glow(C, X, Y + .08, .20, H3('#ffb347'), .6); C = shards(C, bits(H, W, 70, 14, X - .75, X + .8, Y - .55, Y + .25, .003, .016), H3('#1c0608')); C = shards(C, bits(H, W, 60, 24, X - .7, X + .8, Y - .55, Y + .3, .0015, .005), H3('#ffd98a')); return C, draw(f, P, pen=5, rim=1.2, gain=1.1)
def cod(b, f, H, W):
    P = pal(DAWN, top='#2c4f8a', mids='#8e86b8', low='#ffcf9a', haze='#f0b99c', cloud='#ffdcb8', cshade='#c98aa0'); hz = .56; s = sky(P, W, H, seed=61, horizon=hz, sun=(.86, hz - .16, .06, H3('#fff0c0')), cloud=.8); B = draw(b, P, paint=9, pen=3.4, lines=(.06, .5, .2), rim=.35, rimw=(.55, .8), haze=(38, .85, 9), sat=.8); X, Y = grid(H, W); z = b['z']
    w = b['flat'] * st(5., 6.2, z + 1.5 * noise(H, W, 5, 3, 3, .6, 3)) * st(70, 45, z); t = st(.80, hz, Y); B = mix(B, mix(H3('#2c3357'), H3('#c98a8c'), t[..., None]), (w * .85)[..., None]); g = noise(H, W, 3.2, 21, 4, .55, 24); lim = .60 - .10 * np.exp(-((X - .86 * W / H) / .30) ** 2) - .03 * t; B = mix(B, np.array(H3('#ffe2b0'), A), (st(lim, lim + .012, g) * w * .9)[..., None])
    return over(s, B, blur(b['mask'], 1)), draw(f, P, pen=4.8, gain=1.08)

def cops(b, f, H, W):
    P = NITE; s = sky(P, W, H, seed=72, horizon=.62, cloud=.8); w = world('cops'); R, U = H3('#ff1a2e'), H3('#1d63ff'); B = draw(b, P, paint=8, pen=3.2, lines=(.06, .5, .2), rim=0, haze=(60, .5, 16), glow=3, mirror=1.0, sat=.95); bar = (np.array(w['red']) + np.array(w['blue'])) / 2; side = b['V'][0, :3]
    B = B + lamp(b, bar - side * 2.6 + [0, .5, 0], R, 4.6, .85, wrap=.3) + lamp(b, bar + side * 2.8 + [0, .5, 0], U, 5.5, 1.0, wrap=.3); C = over(s, B, blur(b['mask'], 1)); X, Y = grid(H, W); x0, y0 = where(b, bar); e = .045
    for sg, c in ((-1, R), (1, U)):      # red one side, blue the other
        x = x0 + sg * e; D = np.hypot(X - x, Y - y0); half = st(-.10, .16, sg * (X - x0)); G = np.exp(-(D / .22) ** 1.0) * .8 * (.25 + .75 * half) + (rays(H, W, x, y0, 1, 3 if sg < 0 else 8) ** 3) * np.exp(-(D / .55) ** 1.5) * .75 * half; C = screen(C, np.array(c, A) * 1.3 * G[..., None]); C = screen(C, np.array((1, 1, 1), A) * (np.exp(-(D / .020) ** 2))[..., None])
    F = draw(f, pal(P, sh=(.11, .13, .30), mid=(.42, .44, .66), lit=(1.05, 1.02, 1.02), rim='#ff2038'), pen=5, rim=1.0); F = F + lamp(f, bar + side * 1.6 + [0, .4, 0], U, 6, 1.5, steps=(.2, .55), wrap=.0) + lamp(f, w['torch'], H3('#fff0c0'), .26, .9, steps=(.1, .5)); return C, F

def boss(b, f, H, W):
    P = LAWN; s = sky(P, W, H, seed=83, horizon=.62, cloud=.75); return base(b, P, s, haze=(120, .7, 20), sat=.92), draw(f, P, pen=5, gain=.96)
def dig(b, f, H, W):
    P = pal(NOON, top='#1b6f9c', mids='#6cc3bd', low='#ffe3a0', haze='#ffe0a8', rim=(1., .74, .3)); hz = .74; s = sky(P, W, H, seed=92, horizon=hz, sun=(.14, .42, .075, H3('#fff3c4')), cloud=.8); return base(b, P, s, haze=(60, .8, 16), sat=1.05, mirror=.5), draw(f, P, pen=5)
def dima(b, f, H, W):
    P = pal(DUSK, top='#142a4c', mids='#3f4c86', low='#d98a86', cloud='#6a6ba6', cshade='#2c356b', haze='#c98f8f'); s = sky(P, W, H, seed=101, horizon=.8, cloud=.7); w = world('dima')['door']; B = draw(b, P, paint=9, pen=3.4, lines=(.06, .5, .2), rim=.6, rimw=(.55, .8), haze=(30, .5, 7), sat=1.05); B = mix(B, B * np.array((.50, .40, .74), A), (b['flat'] * .9)[..., None]); B = B + lamp(b, w, H3('#ff9a3a'), 1.3, 1.3, wrap=.5); C = over(s, B, blur(b['mask'], 1)); x, y = where(b, w); C = glow(C, x, y, .20, H3('#ff9a3a'), .5, 1.3)
    r = rs(4); q = [[x - (.03 + .42 * t ** 1.1) + r.normal(0, .06 + .13 * t), y - (.12 + .62 * t) + r.normal(0, .05 + .05 * t), (.035 + .10 * t) * r.uniform(.55, 1.5)] for t in r.rand(74) ** .8] + [[x + r.normal(-.05, .10), y + r.uniform(.26, .36), r.uniform(.025, .065)] for _ in range(18)]; q.sort(key=lambda p: -p[2] + r.normal(0, .02))
    c, m = puffs(H, W, q, (H3('#8a78a6'), H3('#d8c1ca'), H3('#fff0da')), light=(.45, .35, .6), seed=15, wob=.2, edge=H3('#66557f'), cut=(.05, .5)); C = lay(C, c, m * .93); return C, draw(f, P, pen=5)
def darts(b, f, H, W):
    P = ROOM; w = world('darts'); B = draw(b, P, sat=1.08, lines=(.05, .4, .12), paint=5, pen=3.4, gain=1.0, rim=0); X, Y = grid(H, W); x, y = where(b, w['lamp']); D = np.hypot((X - x) * .8, np.maximum(Y - y, 0) * .72 + np.maximum(y - Y, 0) * 2.4); pool = .34 + .95 * st(.62, .60, D) * .45 + .95 * st(.40, .385, D) * .55; B = B * pool[..., None] * np.array((1.08, 1., .9), A)
    return B, draw(f, P, pen=5, gain=1.08)
DO = dict(madman=madman, drift=drift, monster=monster, bike=bike, para=para, bang=bang, cod=cod, cops=cops, boss=boss, dig=dig, dima=dima, darts=darts)
def one(n):
    b, f = load(f'{WORK}/{n}-b'), load(f'{WORK}/{n}-f'); H, W = f['z'].shape; C, F = DO[n](b, f, H, W); F = cut(f, F); C = grade(C)
    if n == 'cops': x, y = where(f, world('cops')['torch']); g = star(H, W, x, y, .042); F = np.dstack([mix(F[..., :3], np.array(H3('#fff6dc'), A), np.clip(g, 0, 1)[..., None]), np.maximum(F[..., 3], g)])
    L = lambda q: cv2.resize(q, None, fx=1 / 1.5, fy=1 / 1.5, interpolation=cv2.INTER_AREA); C, F = L(out(C, .010)), L(np.dstack([F[..., :3] * F[..., 3:], F[..., 3:]])); al = F[..., 3:]; F = np.dstack([out(np.where(al > .002, F[..., :3] / np.maximum(al, .002), 0), .008, 2), al])
    os.makedirs(OUT, exist_ok=True); save(f'{OUT}/{n}-b.webp', C, 80); save(f'{OUT}/{n}-f.webp', F, 82); save(f'{WORK}/{n}.jpg', C * (1 - F[..., 3:]) + F[..., :3] * F[..., 3:], 90); return n, *(f'{os.path.getsize(f"{OUT}/{n}-{q}.webp") // 1024} KB' for q in 'bf')
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(int(os.environ.get('JOBS', 3))) as ex:
        for r in ex.map(one, sys.argv[1:] or list(DO)): print(*r, flush=True)
