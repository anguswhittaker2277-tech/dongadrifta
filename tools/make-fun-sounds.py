#!/usr/bin/env python3
"""Cut the sounds for the games on foot (tin cans, cricket, fishing) and pack them into fun-sfx-v1.bin. All CC0 recordings from Freesound:
see "Sound credits" in README.md.

Usage: python3 tools/make-fun-sounds.py folder      (the folder holds the Freesound previews, saved as <id>.mp3)

Same layout as sfx-v1.bin and town-sfx-v1.bin: a little-endian length, that many bytes of JSON [[name, offset, bytes, 0], ...], then the MP3s.
"""
import json, os, struct, subprocess, sys
import numpy as np

SR, OUT = 44100, os.path.join(os.path.dirname(__file__), '..', 'fun-sfx-v1.bin')
CLIPS = {      # name: recording, from and to (seconds), fade in, fade out, kbit/s
    'slug': ('750570', .215, .75, .002, .25, 64),                                                                # a Daisy 880, which is what a slug gun sounds like
    'tin1': ('753529', 8.365, 8.72, .002, .12, 64), 'tin2': ('753529', 12.385, 12.655, .002, .1, 64), 'tin3': ('753529', 25.095, 25.31, .002, .08, 64),      # an empty can hitting concrete
    'bat': ('141249', 31.115, 31.4, .003, .14, 64), 'edge': ('594342', 9.25, 9.42, .003, .08, 64),               # off the middle, in the nets; and a ball tapped on a bat
    'bin': ('648723', 12.31, 12.75, .003, .2, 64),
    'reel': ('716635', .08, 2.2, .02, .35, 56), 'reel2': ('716634', 20.6, 21.36, .05, .14, 56),                  # an old reel: line going out fast, and being wound in
}


def load(i): return np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', os.path.join(sys.argv[1], f'{i}.mp3'), '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-']), np.float32).astype(float)


rec, head, body = {}, [], b''
for name, (i, a, b, up, down, rate) in CLIPS.items():
    if i not in rec: rec[i] = load(i)
    y = rec[i][int(a * SR):int(b * SR)].copy(); n, m = int(up * SR), int(down * SR); y[:n] *= np.linspace(0, 1, n); y[-m:] *= np.linspace(1, 0, m) ** 1.5; y *= .9 / abs(y).max()
    mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{rate}k', '-map_metadata', '-1', '-write_xing', '0', '-f', 'mp3', '-'],
                         input=y.astype(np.float32).tobytes(), stdout=subprocess.PIPE, check=True).stdout
    head.append([name, len(body), len(mp3), 0]); body += mp3; print(f'{name:6s} {len(y) / SR:5.2f} s  {len(mp3) / 1024:5.1f} KB  rms {np.sqrt((y ** 2).mean()):.3f}')
head = json.dumps(head, separators=(',', ':')).encode()
open(OUT, 'wb').write(struct.pack('<I', len(head)) + head + body); print(os.path.getsize(OUT), 'bytes')
