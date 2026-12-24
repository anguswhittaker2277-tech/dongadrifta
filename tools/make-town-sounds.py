#!/usr/bin/env python3
"""Cut the town's sounds and a few others that are only wanted now and then (all CC0 recordings from Freesound: see "Sound credits" in
README.md) and pack them into town-sfx-v1.bin.

Usage: python3 tools/make-town-sounds.py folder      (the folder holds the Freesound previews, saved as <id>.mp3)

Same layout as sfx-v1.bin: a little-endian length, that many bytes of JSON [[name, offset, bytes, loop seconds or 0], ...], then the MP3s.
A loop starts .06 s into its clip and carries on past its end, so the game can cross-fade the join whatever its MP3 decoder does with the padding.
"""
import json, os, struct, subprocess, sys
import numpy as np

SR, OUT = 44100, os.path.join(os.path.dirname(__file__), '..', 'town-sfx-v1.bin')


def load(i, *opts):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', os.path.join(sys.argv[1], f'{i}.mp3'), *opts, '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'])
    return np.frombuffer(raw, np.float32).astype(float)


def cut(y, a, b): return y[int(a * SR):int(b * SR)].copy()


def loop(y, a, secs): return cut(y, a - .06, a + secs + .16)      # (.06 of run-up, .05 to cross-fade, and the rest for the decoder's padding)


def fade(y, i, o):
    n, m = int(i * SR), int(o * SR); y[:n] *= np.linspace(0, 1, n); y[-m:] *= np.linspace(1, 0, m) ** 1.5; return y


def level(y, rms): return np.tanh(y * rms / np.sqrt((y ** 2).mean()))      # as loud as this, with the clicks held down


def note(y, lo, hi):      # how many times a second it's firing: the pitch whose multiples stand out most from the gaps between them
    n = 1 << 17; F = np.log1p(800 * np.abs(np.fft.rfft(y * np.hanning(len(y)), n)) / len(y)); k = np.arange(1, 21); at = lambda f: F[np.round(f * n / SR).astype(int)].sum()
    return max((at(k * f) - at((k - .5) * f), f) for f in np.arange(lo, hi, .05))[1]


def even(y):      # the swell taken out of it (and .35 s off each end)
    k = np.hanning(int(.7 * SR)); swell = np.sqrt(np.convolve(y ** 2, k / k.sum(), 'same')); i = len(k) // 2; return y[i:-i] / swell[i:-i]


def steady(y, lo, hi, to):      # an engine going past, with the slight fall in its note and the swell of it taken out
    w = int(.35 * SR); t = np.arange(0, len(y) / SR - .36, .1); fit = np.polyfit(t + .175, [note(y[int(a * SR):int(a * SR) + w], lo, hi) for a in t], 3)
    turns = np.cumsum(np.polyval(fit, np.arange(len(y)) / SR) / to) / SR; return even(np.interp(np.arange(0, turns[-1], 1 / SR), turns, y))


wail, yelp, toast, phone = load(159753), load(159754), load(235905), load(459065)
bite = np.concatenate([fade(level(cut(toast, .2, .85), .2), .01, .06), fade(level(cut(toast, 3.1, 4.4), .08), .04, .15)])      # a good bite, then the chewing
buzz = np.concatenate([fade(cut(phone, a, a + .5), .01, .06) for a in (6.37, 7.59)])      # two of its buzzes, half a second apart
para = level(steady(cut(load(874504, '-af', 'pan=mono|c0=c0'), 117, 122.2), 97, 105, 101), .24)      # the closest it comes, off the nearer microphone: 101 bangs a second
skid = level(even(cut(load(71739), 10.7, 14.15)), .22)      # a car howling its way round a corner
CLIPS = {      # name: [samples, loop seconds, kbit/s]
    'wail': [loop(wail, 6.55, 4.543946), 4.543946, 64], 'yelp': [loop(yelp, 10.88, 1.588549), 1.588549, 64],
    'cheer': [fade(cut(load(752709), .2, 2.95), .02, .5), 0, 56], 'yay': [fade(cut(load(353923), 0, 3.15), .02, .5), 0, 56],
    'bite': [bite, 0, 56], 'bell': [fade(cut(load(726253), .58, 3.3), .01, .6), 0, 56], 'buzz': [buzz, 0, 56],
    'para': [loop(para, 1.2, 2.603960), 2.603960, 64], 'skid': [loop(skid, .08, 2.466803), 2.466803, 64],      # (263 turns of the engine)
}
head, body = [], b''
for name, (y, secs, rate) in CLIPS.items():
    y = y / abs(y).max() * .9
    mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{rate}k', '-map_metadata', '-1', '-write_xing', '0', '-f', 'mp3', '-'],
                         input=y.astype(np.float32).tobytes(), stdout=subprocess.PIPE, check=True).stdout
    head.append([name, len(body), len(mp3), secs]); body += mp3
    print(f'{name:6s} {len(y) / SR:5.2f} s  {len(mp3) / 1024:5.1f} KB  rms {np.sqrt((y ** 2).mean()):.3f}')
head = json.dumps(head, separators=(',', ':')).encode()
open(OUT, 'wb').write(struct.pack('<I', len(head)) + head + body); print(os.path.getsize(OUT), 'bytes')
