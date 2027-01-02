#!/usr/bin/env python3
"""Cut the story's own sounds and pack them into story-sfx-v1.bin. All CC0 recordings from Freesound: see "Sound credits" in README.md.

Usage: python3 tools/make-story-sounds.py folder      (the folder holds the Freesound previews, saved as <id>.mp3)

A little-endian header length, a JSON list of [name, offset, bytes], then the MP3s.
"""
import json, os, struct, subprocess, sys
import numpy as np

SR, OUT = 44100, os.path.join(os.path.dirname(__file__), '..', 'story-sfx-v1.bin')
CLIPS = {      # name: recording, from and to (seconds), fade in, fade out, kbit/s (and for one that goes round and round, how much of the end's mixed into the start)
    'pass': ('632723', .12, 3.5, .01, .8, 96),            # a slide guitar, for a job done
    'fail': ('175409', .18, 4.75, .02, .5, 64),           # and a trombone, for one that wasn't
    'drive': ('593483', .672, 1.35, .002, .3, 64),        # a driver and a golf ball
    'snap': ('745483', 12.55, 13.35, .003, .25, 64),      # an old 35 mm camera
    'splat': ('684877', 5.875, 6.3, .002, .12, 64),       # a tomato, playing the part of a cake
    'pop': ('415125', 0, .5, .001, .1, 64), 'rasp': ('326756', .2, 2.15, .01, .2, 64),      # a balloon: stuck with scissors, and let go
    'flop': ('428337', .215, .85, .002, .2, 64),          # a canvas drop sheet, for a golf ball with nothing in it
    'clang': ('235440', 0, 1.7, .001, .6, 64),
    'flap': ('543117', .1, .78, .01, .12, 64),            # wings, close up
    # a man being eaten by an alligator, in 1951: four goes at it (name_1, name_2 … are takes of one sound: the game picks)
    'scream_1': ('675810', 27.25, 28.36, .004, .14, 64), 'scream_2': ('675810', 16.66, 17.5, .004, .1, 64),
    'scream_3': ('675810', 34.52, 35.58, .004, .14, 64), 'scream_4': ('675810', 13.85, 14.8, .004, .12, 64),
    'slurp': ('872130', 0, 1.15, .02, .15, 64),           # hot coffee, playing the part of soup
    'blower': ('594138', 2, 7.3, 0, 0, 64, .6),           # a leaf blower, flat out
    'crowd': ('752711', 0, 3.2, .02, .4, 64),             # a small crowd having a laugh at somebody
    'dream': ('610703', 0, 2.4, .005, .6, 64),            # up a harp: nothing's what it was a second ago
    # blokes copping it: three of them, who each did it to themselves in front of a microphone
    'ugh_1': ('464486', .07, .56, .004, .12, 64), 'ugh_2': ('803168', 5.58, 6.22, .004, .12, 64), 'ugh_3': ('803168', 11.66, 12.12, .004, .12, 64),
    'ugh_4': ('803168', 13.34, 14.2, .004, .15, 64), 'ugh_5': ('745726', 2.92, 3.62, .004, .12, 64), 'ugh_6': ('803168', 4.24, 4.66, .004, .12, 64),
    'jet': ('244230', 1.9, 6.4, 0, 0, 64, .4),            # a big gas weed torch: what Steve from Grounds has got
    # what the Steves brought with them: a .357, a 12 gauge, the last round out of an MP5, and a framing nailer
    'revolver': ('683186', .022, .9, .0005, .35, 64), 'sawn': ('569309', .115, 1.5, .0005, .7, 64), 'smg': ('201671', 1.692, 2.2, .0005, .3, 64), 'nailer': ('131304', .215, .8, .001, .2, 64),
    'douse': ('522882', 0, 3.9, .008, 1.6, 64),          # water on the rocks in a sauna: a lot of fire going out at once
    'crickets': ('210540', 4, 12.5, 0, 0, 56, .6),        # a late summer night
    # lunch, and what lands on it: a bucket emptied in the street for what's coming out of the plane, and for where it lands, mud, a wet face washer and somebody's gumboot
    'gush': ('451939', 2.62, 5.3, 0, 0, 64, .5), 'slop_1': ('445109', 0, .3, .001, .1, 64), 'slop_2': ('495117', .008, .42, .001, .14, 64), 'slop_3': ('361030', 0, .42, .001, .1, 64), 'slop_4': ('447928', .092, .44, .002, .08, 64),
    # little rockets going up, and what's left of them: four that whistled, a mortar, and a bag of crackle
    'whizz_1': ('140723', .07, 1.02, .002, .3, 64), 'whizz_2': ('140726', 0, .9, .002, .3, 64), 'whizz_3': ('140721', .05, .56, .002, .2, 64),
    'burst_1': ('140727', 1.882, 3.2, .0005, .6, 64), 'burst_2': ('774236', .02, 1.5, .0005, .6, 64), 'burst_3': ('325667', 1.45, 2.9, .0005, .6, 64), 'crackle': ('750682', .06, 1.5, .01, .4, 64),
    'flute': ('735046', 2.66, 16.17, 0, 0, 56, .03),      # Minuet in G, the first half of it, over and over
    'sea': ('843074', 71, 82, 0, 0, 56, .8),              # gulls, and the sea going past a cruise ship
    'cart': ('573166', 35.2, 37.9, 0, 0, 64, .5),      # an old golf cart, going past
    'gasp': ('764102', .9, 2.75, .02, .4, 64), 'panic': ('173945', 4.42, 7.72, .02, .5, 64),
    'bins': ('498434', .12, 1.36, .002, .2, 64),          # a wheelie bin going over, playing the part of a dunny
    'ice_1': ('422619', .11, .62, .001, .2, 64), 'ice_2': ('422618', 1.58, 2.05, .001, .15, 64),
}


def load(i): return np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', os.path.join(sys.argv[1], f'{i}.mp3'), '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-']), np.float32).astype(float)


rec, head, body = {}, [], b''
for name, (i, a, b, up, down, rate, *loop) in CLIPS.items():
    if i not in rec: rec[i] = load(i)
    y = rec[i][int(a * SR):int(b * SR)].copy(); n, m = int(up * SR), int(down * SR)
    if loop: k = int(loop[0] * SR); w = np.linspace(0, 1, k); y[:k] = y[:k] * np.sqrt(w) + y[-k:] * np.sqrt(1 - w); y = y[:-k]
    else: y[:n] *= np.linspace(0, 1, n); y[-m:] *= np.linspace(1, 0, m) ** 1.5
    y *= .9 / abs(y).max()
    mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{rate}k', '-map_metadata', '-1', '-write_xing', '0', '-f', 'mp3', '-'],
                         input=y.astype(np.float32).tobytes(), stdout=subprocess.PIPE, check=True).stdout
    head.append([name, len(body), len(mp3)]); body += mp3; print(f'{name:6s} {len(y) / SR:5.2f} s  {len(mp3) / 1024:5.1f} KB  rms {np.sqrt((y ** 2).mean()):.3f}')
head = json.dumps(head, separators=(',', ':')).encode()
open(OUT, 'wb').write(struct.pack('<I', len(head)) + head + body); print(os.path.getsize(OUT), 'bytes')
