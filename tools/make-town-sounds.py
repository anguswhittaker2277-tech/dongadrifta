#!/usr/bin/env python3
"""Cut the town's sounds (all CC0 recordings from Freesound: see "Sound credits" in README.md) and pack them into town-sfx-v1.bin.

Usage: python3 tools/make-town-sounds.py folder      (the folder holds the Freesound previews, saved as <id>.mp3)

Same layout as sfx-v1.bin: a little-endian length, that many bytes of JSON [[name, offset, bytes, loop seconds or 0], ...], then the MP3s.
A loop starts .06 s into its clip and carries on past its end, so the game can cross-fade the join whatever its MP3 decoder does with the padding.
"""
import json, os, struct, subprocess, sys
import numpy as np

SR, OUT = 44100, os.path.join(os.path.dirname(__file__), '..', 'town-sfx-v1.bin')


def load(i):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', os.path.join(sys.argv[1], f'{i}.mp3'), '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'])
    return np.frombuffer(raw, np.float32).astype(float)


def cut(y, a, b): return y[int(a * SR):int(b * SR)].copy()


def loop(y, a, secs): return cut(y, a - .06, a + secs + .16)      # (.06 of run-up, .05 to cross-fade, and the rest for the decoder's padding)


def fade(y, i, o):
    n, m = int(i * SR), int(o * SR); y[:n] *= np.linspace(0, 1, n); y[-m:] *= np.linspace(1, 0, m) ** 1.5; return y


def level(y, rms): return np.tanh(y * rms / np.sqrt((y ** 2).mean()))      # as loud as this, with the clicks held down


wail, yelp, toast, phone = load(159753), load(159754), load(235905), load(459065)
bite = np.concatenate([fade(level(cut(toast, .2, .85), .2), .01, .06), fade(level(cut(toast, 3.1, 4.4), .08), .04, .15)])      # a good bite, then the chewing
buzz = np.concatenate([fade(cut(phone, a, a + .5), .01, .06) for a in (6.37, 7.59)])      # two of its buzzes, half a second apart
CLIPS = {      # name: [samples, loop seconds, kbit/s]
    'wail': [loop(wail, 6.55, 4.543946), 4.543946, 64], 'yelp': [loop(yelp, 10.88, 1.588549), 1.588549, 64],
    'cheer': [fade(cut(load(752709), .2, 2.95), .02, .5), 0, 56], 'yay': [fade(cut(load(353923), 0, 3.15), .02, .5), 0, 56],
    'bite': [bite, 0, 56], 'bell': [fade(cut(load(726253), .58, 3.3), .01, .6), 0, 56], 'buzz': [buzz, 0, 56],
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
