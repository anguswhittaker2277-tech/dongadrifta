#!/usr/bin/env python3
"""Builds monster-sfx-v1.bin, the monster truck's sounds.

  python3 tools/monster/sound.py [work-dir]        (needs numpy and ffmpeg)

The engine is modelled, not recorded: eight cylinders fired in a cross-plane V8's order, each a blowdown pulse down its own short
open header, with the scatter from one firing to the next that makes a big-cam methanol motor lope and crackle, and the pressure
fronts steepened the way very loud ones are. Every filter is applied round the loop (by FFT), so each loop is exactly periodic and
joins to itself. The thumps, crunches and glass are layered from recordings already in the game's own pack (credits in the README).

Layout is the same as sfx-v1.bin: u32 header length, a JSON list of [name, offset, length], then the MP3 clips. Loops are named
mkl_<what>_<rpm> and hold a little more than one period either end: the game cuts out one period (its length is in the name list).
"""
import json, os, struct, subprocess, sys
import numpy as np
SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
WORK = sys.argv[1] if len(sys.argv) > 1 else '/tmp/monster-sound'; os.makedirs(WORK, exist_ok=True)
rng = np.random.default_rng(71)

def rms(x): return float(np.sqrt(np.mean(x * x)))
def freqs(n): return np.fft.rfftfreq(n, 1 / SR)
def shape(x, H): return np.fft.irfft(np.fft.rfft(x) * H, len(x))
def lp(f, fc, o=2): return 1 / (1 + (f / fc) ** (2 * o)) ** 0.5
def hp(f, fc, o=2): f = np.maximum(f, 1e-3); return 1 / (1 + (fc / f) ** (2 * o)) ** 0.5
def bell(f, fc, q, g): f = np.maximum(f, 1e-3); return 1 + (g - 1) / (1 + (q * (f / fc - fc / f)) ** 2)

# ---------- the engine ----------
ORDER = [1, 8, 4, 3, 6, 5, 7, 2]
CYL = {c: dict(amp=1 + 0.16 * a, pipe=p, lag=l) for c, a, p, l in [(1, .3, .78, 0), (3, -.8, .84, .5), (5, .9, .9, 1.0), (7, -.2, .97, 1.5), (2, -.5, .8, 2.3), (4, 1, .86, 2.8), (6, -.9, .92, 3.3), (8, .5, 1.0, 3.8)]}

def engine(rpm, load, secs):
    cyc = max(8, round(secs * rpm / 120)); n = int(round(cyc * 120 / rpm * SR)); per = n / cyc; f = freqs(n)
    idle = np.clip((1700 - rpm) / 700, 0, 1); hard = load; out = np.zeros(n); t = np.arange(n)
    gas = 460 + 170 * load + 0.012 * rpm                                   # speed of sound in the pipe, hotter under load
    for c in ORDER:
        C = CYL[c]; k = ORDER.index(c); pulse = np.zeros(n); hiss = np.zeros(n); slow = 1 + 0.10 * np.sin(2 * np.pi * (np.arange(cyc) / cyc * rng.integers(1, 4) + rng.random()))
        for j in range(cyc):
            scatter = 0.075 + 0.24 * idle + (0.24 if load < 0.5 else 0)
            a = C['amp'] * slow[j] * max(0.05, 1 + scatter * rng.normal())
            if rng.random() < 0.07 * idle + (0.05 if load < 0.5 else 0): a *= rng.choice([0.25, 1.7])     # a lazy one, or a late one that barks
            at = (j + k / 8 + (0.0022 + 0.009 * idle) * rng.normal()) * per + C['lag'] * SR / 1000
            rise = (0.00020 if load > .5 else 0.00055) * SR; fall = np.clip(0.105 * per, 0.0011 * SR, 0.0046 * SR)
            m = int(fall * 9 + per * 0.3); u = np.arange(m) - 0.0; i0 = int(np.floor(at)); u = u - (at - i0); u = np.maximum(u, 0)
            y = (1 - np.exp(-u / rise)) * np.exp(-u / fall)                       # the valve cracks open and it blows down
            y -= 0.42 * (u / fall / 2.2) * np.exp(1 - u / fall / 2.2) * 0.9        # then it overshoots and draws back
            y += 0.16 * np.exp(-((u - 0.14 * per) / (0.055 * per)) ** 2)            # then the piston pushes the rest out
            idx = (i0 + np.arange(m)) % n; np.add.at(pulse, idx, a * y)
            np.add.at(hiss, idx, a * np.exp(-u / (fall * 1.6)) * (1 - np.exp(-u / rise)))
        noise = shape(rng.normal(size=n), hp(f, 700, 1) * lp(f, 7000, 1)); noise /= rms(noise)
        src = pulse + (0.055 + 0.075 * hard) * hiss * noise
        # its own open pipe: a quarter-wave that rings, losing its top end every time round
        D = 2 * C['pipe'] / gas; loop = 0.52 * lp(f, 1500, 1) * np.exp(-2j * np.pi * f * D)
        out += shape(src, (1 + 0.25 * np.exp(-2j * np.pi * f * D / 2)) / (1 + loop))
    # steepen: the loud parts of the wave run ahead of the quiet ones, so fronts sharpen into cracks
    out -= out.mean(); out /= rms(out); k = (0.9 + 5.5 * hard) * (0.7 + rpm / 9000); y = out.copy()
    for _ in range(12): y = 0.5 * y + 0.5 * np.interp((t + k * np.clip(y, -3, 5)) % n, t, out, period=n)
    y = np.tanh(y * (0.33 + 0.12 * hard)) / (0.33 + 0.12 * hard)
    # off the dirt as well as straight at you, and a little of the sheds coming back
    H = 1 + 0.42 * np.exp(-2j * np.pi * f * 0.0041) * lp(f, 2600, 1) + 0.16 * np.exp(-2j * np.pi * f * 0.031) * lp(f, 1400, 1) + 0.09 * np.exp(-2j * np.pi * f * 0.047) * lp(f, 1000, 1)
    H = H * hp(f, 32, 2) * bell(f, 85, 1.1, 1.75) * bell(f, 520, 0.7, 1.75) * bell(f, 1500, 0.8, 1.3) * bell(f, 3000, 1.0, 1.0 + 0.3 * hard) * lp(f, 9500 if load > .5 else 5200, 1)
    y = shape(y, H); return y / rms(y) * 0.25, n

# ---------- the supercharger: two three-lobe rotors geared above engine speed, a cog belt, and air tearing in ----------
def blower(rpm=5000, secs=1.6):
    shaft = rpm / 60 * 1.25; turns = round(secs * shaft); n = int(round(turns / shaft * SR)); f = freqs(n); t = np.arange(n) / n; w = lambda m: 2 * np.pi * m * turns * t
    wob = 0.10 * np.sin(w(1)) + 0.05 * np.sin(w(2) + 1) + 0.12 * np.sin(2 * np.pi * 3 * t) + 0.08 * np.sin(2 * np.pi * 7 * t + 2); y = np.zeros(n)
    for h, a in [(1, 1), (2, .62), (3, .34), (4, .26), (5, .12), (6, .13), (8, .06)]:
        y += a * (1 + 0.22 * np.sin(w(1) + h) + 0.12 * np.sin(2 * np.pi * 5 * t + h * 2)) * np.sin(6 * h * w(1) + h * wob + h * h * 0.7)
    y += 0.12 * np.sin(31 * w(1) + 0.4 * np.sin(w(1))) + 0.06 * np.sin(44 * w(1) + 0.5 * np.sin(w(2)))                  # drive gears
    air = shape(rng.normal(size=n), hp(f, 900, 1) * lp(f, 5200, 1)); air /= rms(air); y = y / rms(y) + 0.42 * air * (1 + 0.5 * np.sin(6 * w(1)))
    y = shape(y, hp(f, 180, 1) * lp(f, 8500, 1)); return y / rms(y) * 0.2, n

# ---------- big soft tyres: tread blocks slapping, dirt crushing under them (24 blocks a turn, one turn a second at rate 1) ----------
def tyres(secs=2.0):
    n = int(SR * secs); f = freqs(n); y = np.zeros(n); per = n / (2 * 24)
    for j in range(48):
        for side in (0, .37, .5, .81):
            i0 = int((j + side + 0.05 * rng.normal()) * per); m = int(.05 * SR); u = np.arange(m) / SR; a = (0.7 + 0.6 * rng.random()); p = 62 + 20 * rng.random()
            np.add.at(y, (i0 + np.arange(m)) % n, a * (np.sin(2 * np.pi * p * u) * np.exp(-u / .014) + 0.22 * rng.normal(size=m) * np.exp(-u / .009)))
    y = y / rms(y); g = rng.normal(size=n) * (rng.random(n) < 0.02) * 6; g = shape(g, hp(f, 500, 1) * lp(f, 4200, 1)); y = shape(y, lp(f, 1300, 1)) + 0.35 * g / rms(g); y = shape(y, hp(f, 35, 2)); return y / rms(y) * 0.22, n

# ---------- one-shots ----------
def pack():
    b = open(os.path.join(ROOT, 'sfx-v1.bin'), 'rb').read(); n = struct.unpack('<I', b[:4])[0]; return {k: b[4 + n + o:4 + n + o + l] for k, o, l in json.loads(b[4:4 + n])}
P = pack()
def rec(name, rate=1.0):
    p = os.path.join(WORK, 'in.mp3'); open(p, 'wb').write(P[name]); raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).astype(float); i = np.argmax(np.abs(x) > 0.004); x = x[i:]; x = x / max(1e-6, np.abs(x).max()); return np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
def mix(secs, *parts):
    n = int(secs * SR); y = np.zeros(n)
    for x, at, g in parts: i = int(at * SR); m = min(len(x), n - i); y[i:i + m] += g * x[:m]
    return y
def filt(x, H): n = len(x) * 2; return np.fft.irfft(np.fft.rfft(x, n) * H(freqs(n)), n)[:len(x)]
def done(y, peak=0.89, fade=0.12, soft=1.0):
    y = np.tanh(y / np.abs(y).max() * soft * 1.4) if soft else y; m = int(fade * SR); y[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2; k = int(.0015 * SR); y[:k] *= np.linspace(0, 1, k); return y / np.abs(y).max() * peak
def boomy(f0, f1, dec, secs):
    t = np.arange(int(secs * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t / .05); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / dec)
def land(i):       # five tonnes on soft tyres: a deep push, dirt, then the shocks and links taking it up
    a = boomy(88 - 6 * i, 38, .13, .9); slap = filt(rec('r:thud', .62 + .07 * i), lambda f: lp(f, 900, 1)); dirt = filt(rec('r:steps' + ('' if not i else f'v{i}'), .5), lambda f: hp(f, 250, 1) * lp(f, 3800, 1)); rig = filt(rec(f"r:tin2v{i + 1}", .55), lambda f: hp(f, 160, 1) * lp(f, 2600, 1))
    return done(mix(.95, (a, 0, 1), (slap, .004, .8), (dirt, .012, .5), (rig, .05, .26), (boomy(60, 34, .1, .5), .21, .32)), soft=.9, fade=.3)
def crunch(i):     # a roof or a bonnet folding: a real car crash and sheet-metal hits, lowered, broken up
    c = rec('r:crash', .78 + .12 * i); e = np.sqrt(np.convolve(c * c, np.ones(400) / 400, 'same')); off = max(0, int(np.argmax(e > .45 * e.max())) - int((.012 + .02 * i) * SR)); hits = [(rec(f"r:tin{'' if (i + k) % 6 == 0 else 'v' + str((i + k) % 6)}", .55 + .09 * k), .03 + .085 * k + .03 * rng.random(), .55 - .07 * k) for k in range(5)]
    crack = [(rec('r:crack', .7 + .3 * rng.random()), .04 + .5 * rng.random(), .28) for _ in range(4)]
    y = mix(1.0, (c[off:], 0, .85), (boomy(120, 55, .06, .4), 0, .5), *hits, *crack); return done(filt(y, lambda f: hp(f, 60, 1) * bell(f, 380, .8, 1.5) * lp(f, 7000, 1)), fade=.35)
def glass(i):
    return done(mix(.95, (rec('r:g_glass' if i == 0 else 'r:g_glassv1', .82), 0, 1), (rec('r:g_glassv1' if i == 0 else 'r:g_glass', 1.1), .06, .6), (rec('r:crash', 1.2)[int(.3 * SR):], 0, .3)), fade=.3)
def pop(i):        # unburnt methanol going off in the headers
    n = int(.32 * SR); t = np.arange(n) / SR; k = 1 - np.exp(-t / .00012); y = k * np.exp(-t / (.006 + .002 * i)) - .55 * (t / .013) * np.exp(1 - t / .013); f = freqs(n)
    y += .42 * shape(rng.normal(size=n), hp(f, 600, 1) * lp(f, 6500, 1)) * k * np.exp(-t / .02) * 1.5; D = 2 * (.8 + .08 * i) / 620; y = np.fft.irfft(np.fft.rfft(y) / (1 + .55 * lp(f, 1700, 1) * np.exp(-2j * np.pi * f * D)), n)
    y = y / np.abs(y).max() + .35 * np.roll(y, int(.0041 * SR)) / np.abs(y).max() + mix(.32, (boomy(150 - 15 * i, 58, .028, .25), 0, .55)); return done(filt(y, lambda f: hp(f, 45, 1)), fade=.12, soft=1.3)
def start():       # an external starter spinning it over against the blower, two coughs, then all eight
    d = 1.15; t = np.arange(int(d * SR)) / SR; sp = 3.3 + .6 * (1 - np.exp(-t / .25)); ph = 2 * np.pi * np.cumsum(sp) / SR; comp = .5 + .5 * np.maximum(0, np.sin(4 * ph)) ** 2
    whirr = sum(a * np.sin(h * 52 * ph + h) for h, a in [(1, .5), (2, .28), (3, .2), (5, .08)]) * (1.15 - .55 * comp); chuff = filt(rng.normal(size=len(t)), lambda f: hp(f, 120, 1) * lp(f, 1400, 1)); chuff /= rms(chuff)
    c = whirr * .16 + chuff * comp ** 3 * .13; env = np.minimum(1, t / .05) * np.minimum(1, (d - t) / .09); return done(mix(1.45, (c * env, 0, 1), (pop(1), .74, .3), (pop(0), .93, .42), (pop(2), 1.1, .6)), peak=.8, soft=.6, fade=.2)

# ---------- write it ----------
def mp3(x, kbps):
    p = os.path.join(WORK, 'out.mp3'); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-ar', str(SR), p], input=x.astype(np.float32).tobytes(), check=True); return open(p, 'rb').read()
def wav(name, x):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', os.path.join(WORK, name + '.wav')], input=x.astype(np.float32).tobytes(), check=True)
clips = []
def loop(name, y, n, kbps):
    g = min(1, .95 / np.abs(y).max()); e = int(.09 * SR); clips.append([name, mp3(np.concatenate([y[-e:], y, y[:e]]) * g, kbps), n / SR, round(1 / g, 4)]); wav(name, y * g); print(f'{name:16s} {n / SR:.3f} s  rms {rms(y):.3f}  peak {np.abs(y).max():.2f}')
def shot(name, y, kbps=80): clips.append([name, mp3(y, kbps), 0, 1]); wav(name, y); print(f'{name:16s} {len(y) / SR:.3f} s  rms {rms(y):.3f}  peak {np.abs(y).max():.2f}')
if __name__ == '__main__':
    for r, s in [(1150, 2.6), (2300, 1.6), (3800, 1.5), (5400, 1.4), (7200, 1.3)]:
        loop(f'mkl_on_{r}', *engine(r, 1.0, s), 80); loop(f'mkl_off_{r}', *engine(r, 0.12, s), 64)
    loop('mkl_blower_5000', *blower(), 80); loop('mkl_tyre_1', *tyres(), 56)
    for i in range(3): shot('mk_land' + (f'v{i}' if i else ''), land(i))
    for i in range(4): shot('mk_crunch' + (f'v{i}' if i else ''), crunch(i))
    for i in range(2): shot('mk_glass' + (f'v{i}' if i else ''), glass(i))
    for i in range(3): shot('mk_pop' + (f'v{i}' if i else ''), pop(i))
    shot('mk_start', start())
    head, off = [], 0
    for k, b, sec, g in clips: head.append([k, off, len(b), round(sec, 6), g]); off += len(b)
    j = json.dumps(head, separators=(',', ':')).encode(); out = struct.pack('<I', len(j)) + j + b''.join(c[1] for c in clips); open(os.path.join(ROOT, 'monster-sfx-v1.bin'), 'wb').write(out); print('monster-sfx-v1.bin', len(out))
