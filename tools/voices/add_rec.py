# Put recorded voices (Matt's from rec_mt/, Angus's from rec_ag/) into an existing voice pack without touching any other voice's clips.
# Usage: python3 add_rec.py ../../voices-v1.bin   (run from tools/voices). Same encoding as pack.py: trimmed, levelled, 32 kbps MP3.
# Each recording is a file named after its row in the lines CSV (mt_001.wav, ag_001.mp3 ...); a line with no recording yet is just a speech bubble.
import json, struct, sys, csv, glob, os, subprocess, tempfile
TRIM = "silenceremove=start_periods=1:start_threshold=-48dB,areverse,silenceremove=start_periods=1:start_threshold=-48dB,areverse"
SETS = [('mt', 'matt-lines.csv', 'rec_mt'), ('ag', 'angus-lines.csv', 'rec_ag')]
def enc(src, dst):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', TRIM + ',loudnorm=I=-17:TP=-1.5:LRA=11', '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '32k', dst], check=True)
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dst]).decode().strip())
path = sys.argv[1]; raw = open(path, 'rb').read(); n = struct.unpack('<I', raw[:4])[0]; head = json.loads(raw[4:4 + n]); base = 4 + n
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
        dst = os.path.join(tmp, row['file'] + '.mp3'); dur = enc(src, dst); b = open(dst, 'rb').read()
        head[who][row['game_key']] = [len(blob), len(b), round(dur, 3), row['line'][-1:] in ',.!?']; blob.extend(b); got += 1
    report.append('%s clips %d' % (who, got))
h = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode()
open(path, 'wb').write(struct.pack('<I', len(h)) + h + bytes(blob))
print(' | '.join(report) or 'no recordings folders', '| pack MB', round((len(h) + len(blob)) / 1e6, 2))
