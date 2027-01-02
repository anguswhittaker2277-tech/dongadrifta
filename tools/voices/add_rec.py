# Put recorded voices into an existing voice pack without touching any other voice's clips. Run from tools/voices:
#   python3 add_rec.py ../../voices-v1.bin         Matt's (rec_mt/) and Angus's (rec_ag/)
#   python3 add_rec.py ../../voices-story-v1.bin   Dazza's (rec_dz/) and what Simon says in the story (rec_si/)
#   python3 add_rec.py ../../voices-simon.bin      what Simon says when he brings you something (rec_si/)
# Same encoding as pack.py: trimmed, levelled, 32 kbps MP3. Then change the pack's ?v= in index.html.
# Each recording is a file named after its row in the lines CSV (mt_001.wav, ag_001.mp3 ...); a line with no recording yet is just a speech bubble.
import json, struct, sys, csv, glob, os, subprocess, tempfile, wave, array, math
TRIM = "silenceremove=start_periods=1:start_threshold=-48dB,areverse,silenceremove=start_periods=1:start_threshold=-48dB,areverse"
SETS = [('mt', 'matt-lines.csv', 'rec_mt'), ('ag', 'angus-lines.csv', 'rec_ag')]
# Bits taken out of a recording before it goes in (the take itself stays as it was recorded): [(from, to), ...] in seconds.
# The plane used to stand on the road, and these say so. Cut on the quiet spot before and after the words.
CUTS = {'ag_045': [(3.69, 4.5)], 'ag_046': [(3.62, 4.145)], 'ag_047': [(2.53, 3.122)], 'ag_051': [(1.122, 99)]}
# And some of Simon's start with a tenth of a second of somebody going "ee", left over from the clip his voice was made from: they start where the word does.
CUTS.update({k: [(0, t)] for k, t in {'si_002': .19, 'si_004': .2, 'si_009': .16, 'si_015': .165, 'si_016': .15, 'si_017': .165, 'si_019': .262, 'si_023': .19, 'si_032': .19, 'si_043': .19, 'si_047': .195, 'si_056': .175, 'si_064': .18}.items()})
EVEN = {'ag_123'}      # (Matt's and Angus's that came out too quiet or too loud. Dazza's and Simon's all get it)
def snip(src, cuts, tmp):
    w = wave.open(src); sr = w.getframerate(); assert w.getnchannels() == 1 and w.getsampwidth() == 2, src; x = array.array('h', w.readframes(w.getnframes())); w.close(); out, t, n = array.array('h'), 0, int(.008 * sr)
    for a, b in cuts + [(len(x) / sr, None)]:
        p = x[int(t * sr):int(a * sr)]; k = min(n, len(p) // 2)
        for i in range(k):      # (each side of a cut fades over eight thousandths of a second, so it doesn't click)
            if t: p[i] = int(p[i] * i / k)
            if b: p[-1 - i] = int(p[-1 - i] * i / k)
        out.extend(p); t = b or t
        if t >= len(x) / sr: break
    dst = os.path.join(tmp, 'cut.wav'); o = wave.open(dst, 'w'); o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr); o.writeframes(out.tobytes()); o.close(); return dst
def enc(src, dst):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', TRIM + ',loudnorm=I=-17:TP=-1.5:LRA=11', '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '32k', dst], check=True)
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dst]).decode().strip())
def even(src, dst, want=-16.5):
    # loudnorm can't tell how loud one word is: measure the talking itself, and put it where everybody else is
    x = array.array('h', subprocess.check_output(['ffmpeg', '-v', 'error', '-i', dst, '-ar', '24000', '-ac', '1', '-f', 's16le', '-'])); w = 480
    p = [sum(v * v for v in x[i:i + w]) / w for i in range(0, len(x) - w + 1, w)]; p = [v for v in p if v > max(p) * .01]; by = want - 10 * math.log10(sum(p) / len(p) / 32768 ** 2)
    if abs(by) > .4: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', TRIM + ',loudnorm=I=-17:TP=-1.5:LRA=11,volume=%.2fdB,alimiter=limit=0.84:level=false' % by, '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '32k', dst], check=True)
path = sys.argv[1]; raw = open(path, 'rb').read(); n = struct.unpack('<I', raw[:4])[0]; head = json.loads(raw[4:4 + n]); base = 4 + n
# The other packs have everybody down by exactly what they say, in the computer's voice until there's a recording of it. Yeah, with or without the full stop, is the same recording
TAKES = {'voices-story-v1.bin': [('dazza', 'dazza-lines.csv', 'rec_dz'), ('simon', 'simon-lines.csv', 'rec_si')], 'voices-simon.bin': [('simon', 'simon-lines.csv', 'rec_si')]}.get(os.path.basename(path))
if TAKES:
    blob, tmp, same = bytearray(), tempfile.mkdtemp(), lambda t: t[:-1] if t.endswith('.') else t
    clips = {who: {t: (raw[base + o:base + o + l], d) for t, (o, l, d) in m.items()} for who, m in head.items()}
    for who, lines, d in TAKES:
        for row in csv.DictReader(open(lines, encoding='utf-8')) if os.path.exists(lines) else []:
            src = next(iter(sorted(glob.glob(os.path.join(d, row['file'] + '.*')))), None); mine = [t for t in clips.get(who, {}) if same(t) == same(row['line'])]
            if not src or not mine: continue
            dst = os.path.join(tmp, row['file'] + '.mp3'); src = snip(src, CUTS[row['file']], tmp) if row['file'] in CUTS else src; dur = enc(src, dst); even(src, dst)
            for t in mine: clips[who][t] = (open(dst, 'rb').read(), round(dur, 3))
            print(row['file'], mine, round(dur, 2), 's')
    at = {}; head = {who: {} for who in clips}
    for who, m in clips.items():
        for t, (b, d) in m.items():
            if (who, b) not in at: at[who, b] = len(blob); blob.extend(b)
            head[who][t] = [at[who, b], len(b), d]
    h = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode(); open(path, 'wb').write(struct.pack('<I', len(h)) + h + bytes(blob)); print('pack MB', round((len(h) + len(blob)) / 1e6, 2)); sys.exit()
redo = {w for w, lines, d in SETS if os.path.isdir(d) and os.path.exists(lines)}      # (a voice with no recordings folder keeps what the pack has)
blob = bytearray()
def keep(ent):           # copy one existing clip into the new blob
    b = raw[base + ent[0]: base + ent[0] + ent[1]]; ent[0] = len(blob); blob.extend(b)
for who, ents in head.items():
    if who == 'fr':
        for v in ents.values():
            for e in v.values(): keep(e)
    elif who not in redo:
        for e in ents.values(): keep(e)
tmp = tempfile.mkdtemp(); report = []
for who, lines, d in SETS:
    if who not in redo: continue
    head[who] = {}; got = 0
    for row in csv.DictReader(open(lines, encoding='utf-8')):
        src = next(iter(sorted(glob.glob(os.path.join(d, row['file'] + '.*')))), None)
        if not src: continue
        dst = os.path.join(tmp, row['file'] + '.mp3'); src = snip(src, CUTS[row['file']], tmp) if row['file'] in CUTS else src; dur = enc(src, dst); row['file'] in EVEN and even(src, dst); b = open(dst, 'rb').read()
        head[who][row['game_key']] = [len(blob), len(b), round(dur, 3), row['line'][-1:] in ',.!?']; blob.extend(b); got += 1
    report.append('%s clips %d' % (who, got))
h = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode()
open(path, 'wb').write(struct.pack('<I', len(h)) + h + bytes(blob))
print(' | '.join(report) or 'no recordings folders', '| pack MB', round((len(h) + len(blob)) / 1e6, 2))
