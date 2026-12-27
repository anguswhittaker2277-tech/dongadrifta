#!/usr/bin/env python3
"""Cut the story's own sounds and pack them into story-sfx-v1.bin. All CC0 recordings from Freesound: see "Sound credits" in README.md.

Usage: python3 tools/make-story-sounds.py folder      (the folder holds the Freesound previews, saved as <id>.mp3)

Same layout as sfx-v1.bin and fun-sfx-v1.bin: a little-endian length, that many bytes of JSON [[name, offset, bytes, loop], ...], then the MP3s.
loop: how many seconds of it go round and round (the banjo). It's packed with a second more than that on the end, so the join can be anywhere.
"""
import json, os, struct, subprocess, sys
import numpy as np

SR, OUT = 44100, os.path.join(os.path.dirname(__file__), '..', 'story-sfx-v1.bin')
CLIPS = {      # name: recording, from and to (seconds), fade in, fade out, kbit/s, loop
    'pass': ('632723', .12, 3.5, .01, .8, 96, 0),            # a slide guitar, for a job done
    'fail': ('175409', .18, 4.75, .02, .5, 64, 0),           # and a trombone, for one that wasn't
    'chase': ('671464', 8.6, 33.87, .004, .004, 56, 24.27),  # a banjo going flat out
    'drive': ('593483', .672, 1.35, .002, .3, 64, 0),        # a driver and a golf ball
    'snap': ('745483', 12.55, 13.35, .003, .25, 64, 0),      # an old 35 mm camera
    'splat': ('684877', 5.875, 6.3, .002, .12, 64, 0),       # a tomato, playing the part of a cake
    'pop': ('415125', 0, .5, .001, .1, 64, 0), 'rasp': ('326756', .2, 2.15, .01, .2, 64, 0),      # a balloon: stuck with scissors, and let go
    'flop': ('428337', .215, .85, .002, .2, 64, 0),          # a canvas drop sheet, for a golf ball with nothing in it
    'clang': ('235440', 0, 1.7, .001, .6, 64, 0),
    'flap': ('543117', .1, .78, .01, .12, 64, 0),            # wings, close up
    # a man being eaten by an alligator, in 1951: four goes at it (name_1, name_2 … are takes of one sound: the game picks)
    'scream_1': ('675810', 27.25, 28.36, .004, .14, 64, 0), 'scream_2': ('675810', 16.66, 17.5, .004, .1, 64, 0),
    'scream_3': ('675810', 34.52, 35.58, .004, .14, 64, 0), 'scream_4': ('675810', 13.85, 14.8, .004, .12, 64, 0),
    'slurp': ('872130', 0, 1.15, .02, .15, 64, 0),           # hot coffee, playing the part of soup
    'blower': ('594138', 3, 5.7, .15, .35, 64, 0),           # a leaf blower, flat out
    'crowd': ('752711', 0, 3.2, .02, .4, 64, 0),             # a small crowd having a laugh at somebody
    'dream': ('610703', 0, 2.4, .005, .6, 64, 0),            # up a harp: nothing's what it was a second ago
}


def load(i): return np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', os.path.join(sys.argv[1], f'{i}.mp3'), '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-']), np.float32).astype(float)


rec, head, body = {}, [], b''
for name, (i, a, b, up, down, rate, loop) in CLIPS.items():
    if i not in rec: rec[i] = load(i)
    y = rec[i][int(a * SR):int(b * SR)].copy(); n, m = int(up * SR), int(down * SR); y[:n] *= np.linspace(0, 1, n); y[-m:] *= np.linspace(1, 0, m) ** 1.5; y *= .9 / abs(y).max()
    if loop: y = np.tanh(y * 6) * .62      # (all pluck and no body, as it comes: this fills it in)
    mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{rate}k', '-map_metadata', '-1', '-write_xing', '0', '-f', 'mp3', '-'],
                         input=y.astype(np.float32).tobytes(), stdout=subprocess.PIPE, check=True).stdout
    head.append([name, len(body), len(mp3), loop]); body += mp3; print(f'{name:6s} {len(y) / SR:5.2f} s  {len(mp3) / 1024:5.1f} KB  rms {np.sqrt((y ** 2).mean()):.3f}')
head = json.dumps(head, separators=(',', ':')).encode()
open(OUT, 'wb').write(struct.pack('<I', len(head)) + head + body); print(os.path.getsize(OUT), 'bytes')
