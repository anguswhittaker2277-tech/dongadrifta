"""Make the Chapter 1 loops and pub radio masters. Source links in README.md.

Usage: python3 tools/cut-chapter-music.py "Musopen DVD" rock-montage
Give the unpacked 2012 MP3 edition and a directory of the four original
HoliznaCC0 tracks saved by title in lowercase. Requires ffmpeg and numpy.
"""
from pathlib import Path
import subprocess
import sys

import numpy as np

OUT = Path(__file__).resolve().parents[1] / 'music'
SR = 44100
# Cue, album directory, track selector, start in seconds, loop length in whole seconds.
CUES = [
    ('diesel', 'Beethoven - Egmont Overture Op. 84', 'Egmont', 455.84, 76),
    ('pig', 'Mendelssohn - Italian Symphony', 'IV. Saltarello', 281.02, 49),
    ('giants', 'Beethoven - Coriolan Overture', 'Coriolan', 128.06, 47),
    ('crispin', 'Grieg - Peer Gynt', 'IV. In the Hall', 91.21, 54),
    ('buggies', 'Brahms - Symphony No 4 in E minor', 'III. Allegro', 315.4, 58),
    ('convoy', 'Brahms - Symphony No 4 in E minor', 'IV. Allegro', 585.32, 73),
    ('pursuit', 'Tchaikovsky - Symphony Pathetique', 'III. Allegro', 465.76, 84),
]


def ffmpeg(*args, data=None):
    return subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', *args],
                          input=data, stdout=subprocess.PIPE, check=True).stdout


def cut(source, cue, start, seconds):
    # Keep the dynamics within earshot of a running engine. Blend the tail
    # into the lead-in to the downbeat, rather than fading to silence.
    raw = ffmpeg('-ss', str(start - 1), '-t', str(seconds + 1), '-i', source,
                 '-af', 'loudnorm=I=-16:TP=-2:LRA=6', '-ar', str(SR), '-ac', '2', '-f', 'f32le', '-')
    samples = np.frombuffer(raw, '<f4').reshape(-1, 2)
    if len(samples) < seconds * SR + SR // 2:
        raise ValueError(f'Short source for {cue}')
    loop = samples[-seconds * SR:].copy()
    n = SR // 2
    a = np.linspace(0, np.pi / 2, n, endpoint=False)[:, None]
    loop[-n:] = loop[-n:] * np.cos(a) + samples[-len(loop)-n:-len(loop)] * np.sin(a)
    loop *= min(1, .84 / np.abs(loop).max())
    # Quarter-second handles keep the Web Audio loop clear of MP3 padding.
    edge = SR // 4
    padded = np.concatenate((loop[-edge:], loop, loop[:edge]))
    ffmpeg('-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame',
           '-b:a', '128k', '-metadata', 'artist=Czech National Symphony Orchestra',
           OUT / 'story' / (cue + '.mp3'), data=padded.tobytes())


if __name__ == '__main__':
    orchestra, rock = map(Path, sys.argv[1:])
    (OUT / 'story').mkdir(exist_ok=True)
    (OUT / 'radio').mkdir(exist_ok=True)
    for cue, album, match, start, length in CUES:
        source, = (orchestra / album).glob(f'*{match}*.mp3')
        cut(source, cue, start, length)
    for name in ('punk', 'grunge', 'classic', 'americana'):
        ffmpeg('-i', rock / (name + '.mp3'), '-map', '0:a:0', '-map_metadata', '-1',
               '-af', 'loudnorm=I=-16:TP=-2:LRA=8', '-ar', str(SR), '-c:a', 'libmp3lame',
               '-b:a', '128k', '-metadata', 'artist=HoliznaCC0', '-metadata', 'title=' + name.title(),
               OUT / 'radio' / (name + '.mp3'))
