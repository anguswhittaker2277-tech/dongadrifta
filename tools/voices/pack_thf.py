# pack the rendered thieves' and cops' clips: [u32 header length][JSON {who: {line: [offset, length, seconds]}}][mp3 bytes...]
import json, struct, sys, os, subprocess, concurrent.futures as cf
TRIM = "silenceremove=start_periods=1:start_threshold=-48dB,areverse,silenceremove=start_periods=1:start_threshold=-48dB,areverse"
FX = {
  # Jaxon: a wiry young townie: up a touch, nasal, squashed hard like he's always yelling
  'th1': TRIM + ",asetrate=24000*1.05,aresample=24000,atempo=0.96,equalizer=f=1400:t=q:w=1.1:g=6,equalizer=f=250:t=q:w=1:g=1.5,acompressor=threshold=0.1:ratio=4:attack=4:release=60,volume=2.6,asoftclip=type=tanh",
  # Brayden: bigger, slower, a bit of gravel from the durries
  'th2': TRIM + ",asetrate=24000*0.93,aresample=24000,atempo=1.06,equalizer=f=130:t=q:w=0.9:g=4,equalizer=f=1200:t=q:w=1.2:g=3,tremolo=f=24:d=0.1,acompressor=threshold=0.12:ratio=3:attack=5:release=80,volume=2.8,asoftclip=type=tanh",
  # the cops: clean, steady, a touch of radio-ready presence
  'c1': TRIM + ",asetrate=24000*0.96,aresample=24000,atempo=1.04,equalizer=f=160:t=q:w=1:g=2,equalizer=f=2500:t=q:w=1.2:g=2,acompressor=threshold=0.15:ratio=2.5:attack=6:release=90,volume=1.8",
  'c2': TRIM + ",equalizer=f=2600:t=q:w=1.2:g=2,acompressor=threshold=0.15:ratio=2.5:attack=6:release=90,volume=1.8",
}
src, out = sys.argv[1], sys.argv[2]; idx = json.load(open(os.path.join(src, 'index.json')))
jobs = [(who, text, os.path.join(src, f), os.path.join(src, f[:-4] + '.mp3')) for who, m in idx.items() for text, f in m.items()]
def enc(j):
    who, text, a, b = j
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a, '-af', FX[who] + ',loudnorm=I=-17:TP=-1.5:LRA=11', '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '32k', b], check=True)
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', b]).decode().strip())
with cf.ThreadPoolExecutor(4) as ex: durs = list(ex.map(enc, jobs))
head = {w: {} for w in idx}; blob = bytearray()
for (who, text, a, b), d in zip(jobs, durs):
    m = open(b, 'rb').read(); head[who][text] = [len(blob), len(m), round(d, 3)]; blob += m
h = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode()
open(out, 'wb').write(struct.pack('<I', len(h)) + h + bytes(blob))
print('clips', len(jobs), 'audio s', round(sum(durs)), 'KB', round((len(h) + len(blob)) / 1e3))
