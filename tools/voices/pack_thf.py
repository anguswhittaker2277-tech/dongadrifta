# pack the rendered thieves' and cops' clips, the Warren people's or the story's: [u32 header length][JSON {who: {line: [offset, length, seconds]}}][mp3 bytes...]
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
  # Shaz: down a bit, a nasal edge, squashed hard: she's shouting over the ovens
  'shaz': TRIM + ",asetrate=24000*0.93,aresample=24000,atempo=1.07,equalizer=f=1500:t=q:w=1.1:g=4,equalizer=f=250:t=q:w=1:g=2,acompressor=threshold=0.1:ratio=4:attack=4:release=60,volume=2.6,asoftclip=type=tanh",
  # Merv: eighty-one: thin, with a slow wobble
  'merv': TRIM + ",asetrate=24000*0.98,aresample=24000,atempo=1.0,highpass=f=170,equalizer=f=1000:t=q:w=1:g=3,vibrato=f=5.5:d=0.18,tremolo=f=6:d=0.2,acompressor=threshold=0.14:ratio=3:attack=6:release=90,volume=2",
  # Robbo: a big unit who's never used an inside voice
  'robbo': TRIM + ",asetrate=24000*0.91,aresample=24000,atempo=1.09,equalizer=f=130:t=q:w=0.9:g=4,equalizer=f=1600:t=q:w=1.2:g=3,acompressor=threshold=0.1:ratio=4:attack=4:release=60,volume=2.8,asoftclip=type=tanh",
  # the walkers: only as much as it takes to tell them apart
  'deb': TRIM + ",asetrate=24000*1.02,aresample=24000,atempo=0.98,equalizer=f=2400:t=q:w=1.2:g=2,acompressor=threshold=0.15:ratio=2.5:attack=6:release=90,volume=1.8",
  'col': TRIM + ",asetrate=24000*0.92,aresample=24000,atempo=1.06,equalizer=f=120:t=q:w=0.9:g=4,tremolo=f=22:d=0.08,acompressor=threshold=0.13:ratio=3:attack=5:release=80,volume=2.2",
  'thommo': TRIM + ",asetrate=24000*1.03,aresample=24000,atempo=0.98,equalizer=f=1400:t=q:w=1.1:g=4,acompressor=threshold=0.12:ratio=3:attack=4:release=70,volume=2.2",
  'jodie': TRIM + ",asetrate=24000*1.03,aresample=24000,atempo=0.98,equalizer=f=1700:t=q:w=1.1:g=4,acompressor=threshold=0.12:ratio=3.5:attack=4:release=70,volume=2.2",
  'wayne': TRIM + ",asetrate=24000*0.96,aresample=24000,atempo=1.03,equalizer=f=160:t=q:w=1:g=3,equalizer=f=1200:t=q:w=1.2:g=2,tremolo=f=26:d=0.08,acompressor=threshold=0.13:ratio=3:attack=5:release=80,volume=2.2",
  'ness': TRIM + ",equalizer=f=2700:t=q:w=1.2:g=2,acompressor=threshold=0.15:ratio=2.5:attack=6:release=90,volume=1.8",
  # the urea truckie, as in fx.py
  'nugget': TRIM + ",asetrate=24000*1.03,aresample=24000,atempo=0.97,equalizer=f=1350:t=q:w=1.1:g=5,equalizer=f=220:t=q:w=1:g=2.5,equalizer=f=3800:t=q:w=1.4:g=2,acompressor=threshold=0.1:ratio=4:attack=4:release=60,volume=2.4,asoftclip=type=tanh",
}
FX.update({'Jaxon': FX['th1'], 'Brayden': FX['th2'], 'Sgt Reid': FX['c1'], 'Const. Nguyen': FX['c2'], 'jaxon': FX['th1'], 'brayden': FX['th2'], 'reid': FX['c1'], 'nguyen': FX['c2']})
from fx import FX as FX0
FX.update({
  'madman': FX0['mm'], 'dima': FX0['dm'],
  # the Boss: getting on, all chest, always on the phone (the game puts the phone on)
  'boss': TRIM + ",asetrate=24000*0.93,aresample=24000,atempo=1.05,equalizer=f=150:t=q:w=0.9:g=3,equalizer=f=1500:t=q:w=1.1:g=4,tremolo=f=22:d=0.1,acompressor=threshold=0.12:ratio=3:attack=5:release=80,volume=2.4,asoftclip=type=tanh",
  # Dazza: nothing on it. There's not much of it, either
  'dazza': TRIM + ",asetrate=24000*0.96,aresample=24000,atempo=1.03,equalizer=f=170:t=q:w=1:g=2,acompressor=threshold=0.14:ratio=3:attack=6:release=90,volume=2", 'dazzaf': TRIM + ",asetrate=24000*0.97,aresample=24000,atempo=1.02,equalizer=f=2200:t=q:w=1.2:g=2,acompressor=threshold=0.14:ratio=3:attack=6:release=90,volume=2",
  # Crispin and Mummy: clean, close and expensive
  'crispin': TRIM + ",highpass=f=90,equalizer=f=3000:t=q:w=1.1:g=3,equalizer=f=7000:t=q:w=1:g=2,acompressor=threshold=0.14:ratio=3:attack=5:release=90,volume=2", 'mummy': TRIM + ",asetrate=24000*0.9,aresample=24000,atempo=1.08,equalizer=f=2600:t=q:w=1.1:g=3,acompressor=threshold=0.14:ratio=3:attack=6:release=90,volume=2",
  # Big Steve, who isn't, and Little Steve, who isn't either
  'bigsteve': TRIM + ",asetrate=24000*1.14,aresample=24000,atempo=0.9,highpass=f=150,equalizer=f=1900:t=q:w=1.1:g=4,acompressor=threshold=0.1:ratio=4:attack=4:release=60,volume=2.4,asoftclip=type=tanh", 'lilsteve': TRIM + ",asetrate=24000*0.8,aresample=24000,atempo=1.16,equalizer=f=100:t=q:w=0.9:g=5,equalizer=f=2400:t=q:w=1.2:g=2,acompressor=threshold=0.14:ratio=2.5:attack=6:release=90,volume=1.9,lowpass=f=7000",
  'steve0': TRIM + ",equalizer=f=1600:t=q:w=1.1:g=3,acompressor=threshold=0.12:ratio=3:attack=4:release=70,volume=2.2", 'steve1': TRIM + ",asetrate=24000*0.95,aresample=24000,atempo=1.04,equalizer=f=150:t=q:w=1:g=3,acompressor=threshold=0.12:ratio=3:attack=4:release=70,volume=2.2", 'steve2': TRIM + ",asetrate=24000*1.04,aresample=24000,atempo=0.98,equalizer=f=1300:t=q:w=1.1:g=4,acompressor=threshold=0.12:ratio=3:attack=4:release=70,volume=2.2",
})
# Steve from Grounds: big and cross, and talking into the inside of a welding mask
FX['grounds'] = TRIM + ",asetrate=24000*0.86,aresample=24000,atempo=1.1,equalizer=f=140:t=q:w=0.9:g=4,equalizer=f=750:t=q:w=1.4:g=7,equalizer=f=1500:t=q:w=1.6:g=4,lowpass=f=3400,aecho=0.9:0.6:7|13:0.45|0.3,acompressor=threshold=0.1:ratio=4:attack=4:release=70,volume=2.6,asoftclip=type=tanh"
# Simon: nineteen, up in his nose
FX['prudence'] = TRIM + ",asetrate=24000*0.97,aresample=24000,atempo=1.02,highpass=f=110,equalizer=f=3200:t=q:w=1.1:g=3,acompressor=threshold=0.14:ratio=3:attack=5:release=90,volume=2"
FX['barnaby'] = TRIM + ",asetrate=24000*0.93,aresample=24000,atempo=1.05,equalizer=f=210:t=q:w=1:g=3,equalizer=f=2300:t=q:w=1.1:g=3,acompressor=threshold=0.14:ratio=3:attack=6:release=90,volume=2"
FX['simon'] = TRIM + ",asetrate=24000*1.08,aresample=24000,atempo=0.95,highpass=f=120,equalizer=f=1700:t=q:w=1.1:g=3.5,acompressor=threshold=0.12:ratio=3:attack=4:release=70,volume=2.2"
# what's in the soup: a pig who's Madman all over, the one in charge of the pigs, a moon a long way up, and a very big Steve (the game slows him down)
FX.update({'pig': FX['madman'], 'boar': FX['bigsteve'], 'moon': FX['crispin'] + ',aecho=0.8:0.75:190|410:0.28|0.16', 'giant': FX['steve1']})
src, out = sys.argv[1], sys.argv[2]; idx = json.load(open(os.path.join(src, 'index.json')))
jobs = [(who, text, os.path.join(src, f), os.path.join(src, f[:-4] + '.mp3')) for who, m in idx.items() for text, f in m.items()]
def enc(j):
    who, text, a, b = j
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a, '-af', (FX.get(os.path.basename(a).split('_')[0]) or FX[who]) + ',loudnorm=I=-17:TP=-1.5:LRA=11', '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '32k', b], check=True)
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', b]).decode().strip())
with cf.ThreadPoolExecutor(4) as ex: durs = list(ex.map(enc, jobs))
head = {w: {} for w in idx}; blob = bytearray()
for (who, text, a, b), d in zip(jobs, durs):
    m = open(b, 'rb').read(); head[who][text] = [len(blob), len(m), round(d, 3)]; blob += m
h = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode()
open(out, 'wb').write(struct.pack('<I', len(h)) + h + bytes(blob))
print('clips', len(jobs), 'audio s', round(sum(durs)), 'KB', round((len(h) + len(blob)) / 1e3))
