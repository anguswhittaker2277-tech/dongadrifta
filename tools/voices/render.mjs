// offline renderer: Kokoro-82M (q8 ONNX) -> 24 kHz mono WAVs. Usage: node render.mjs mm|fr|dm|tk [limit]
import ort from 'onnxruntime-node'; import fs from 'fs'; import { phonemize } from './phonemize.js'; import { phonemize as espeak } from 'phonemizer'; import { ocker, dmPhon, prep, wav } from './accents.mjs';
const FRPH = fs.existsSync('fr_ph.json') ? JSON.parse(fs.readFileSync('fr_ph.json')) : {};
const which = process.argv[2], limit = +process.argv[3] || 1e9;
const vocab = JSON.parse(fs.readFileSync('kokoro-config.json')).vocab;
const voice = (n) => new Float32Array(fs.readFileSync(n + '.bin').buffer.slice(0));
const mix = (a, b, k) => a.map((x, i) => x * k + b[i] * (1 - k));
const VOX = { mm: mix(voice('bm_lewis'), voice('bm_george'), 0.6), fr: voice('ff_siwis'), dm: mix(voice('am_onyx'), voice('am_fenrir'), 0.7) };
if (which === 'tk') VOX.tk = mix(voice('bm_fable'), voice('bm_daniel'), 0.55);          // the urea truckie: a younger, quicker bogan, broad Australian too
const SPEED = { mm: 0.86, fr: 1.0, dm: 0.9, tk: 1.06 };
const sess = await ort.InferenceSession.create('model_q8.onnx', { intraOpNumThreads: 4 });
async function phon(text, lang) {
  if (lang === 'fr') return FRPH[text];          // French phonemes come from espeak-ng's own French (fr_ph.py)
  if (lang === 'dm') return dmPhon(text);
  return ocker(await phonemize(prep(text), 'b')).replace(/ɪŋ(?=[ ,.!?;:]|$)/g, 'ɪn');      // the dropped g: "takin'"
}
const clips = JSON.parse(fs.readFileSync(process.env.CLIPS || 'clips.json'))[which], keys = Object.keys(clips).slice(0, limit), dir = process.env.OUT || ('out_' + which); fs.mkdirSync(dir, { recursive: true });
const idx = {}; let i = 0, skipped = [];
for (const k of keys) { const text = clips[k], ph = await phon(text, which === 'mm' || which === 'tk' ? 'en' : which);
  const ids = [...ph].map(c => vocab[c]).filter(x => x !== undefined); if (!ids.length) { skipped.push(k); continue; }
  const tok = [0, ...ids.slice(0, 500), 0], V = VOX[which], row = Math.min(ids.length, 509), style = V.slice(row * 256, row * 256 + 256);
  const out = await sess.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from(tok.map(BigInt)), [1, tok.length]), style: new ort.Tensor('float32', style, [1, 256]), speed: new ort.Tensor('float32', new Float32Array([SPEED[which]]), [1]) });
  const f = 'c' + (i++) + '.wav'; fs.writeFileSync(dir + '/' + f, wav(out.waveform.data, 24000)); idx[k] = { f, text, ph };
  if (i % 40 === 0) console.log(i, '/', keys.length, text, '=>', ph); }
fs.writeFileSync(dir + '/index.json', JSON.stringify(idx, null, 0)); console.log('done', i, 'skipped', skipped);
