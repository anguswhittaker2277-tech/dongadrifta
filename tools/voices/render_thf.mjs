// render the diesel thieves' and the cops' lines, or the Warren people's, with Kokoro (q8). Usage: node render_thf.mjs lines.json outdir [who,who... [soft.json]]
import ort from 'onnxruntime-node'; import fs from 'fs'; import { phonemize } from './phonemize.js';
const vocab = JSON.parse(fs.readFileSync('kokoro-config.json')).vocab;
const voice = (n) => new Float32Array(fs.readFileSync(n + '.bin').buffer.slice(0));
const mix = (a, b, k) => a.map((x, i) => x * k + b[i] * (1 - k));
// who: [voice, voice blended in, how much of the first, speed]
const WHO = {
  th1: ['bm_fable', 'am_puck', 0.6, 1.08], th2: ['bm_lewis', 'am_fenrir', 0.5, 0.97], c1: ['bm_george', 'bm_daniel', 0.6, 0.95], c2: ['bf_emma', 'bf_isabella', 0.6, 1.0], nugget: ['bm_fable', 'bm_daniel', 0.55, 1.06],
  shaz: ['bf_alice', 'af_river', 0.6, 1.04], merv: ['bm_george', 'am_santa', 0.6, 0.9], robbo: ['am_adam', 'bm_lewis', 0.5, 1.06], deb: ['bf_lily', 'bf_emma', 0.6, 1.0], col: ['bm_daniel', 'am_onyx', 0.55, 0.93],
  thommo: ['am_eric', 'bm_fable', 0.5, 1.07], jodie: ['af_sarah', 'bf_alice', 0.5, 1.08], wayne: ['am_michael', 'bm_lewis', 0.5, 0.95], ness: ['bf_isabella', 'af_sky', 0.5, 1.04],
};
Object.assign(WHO, { Jaxon: WHO.th1, Brayden: WHO.th2, 'Sgt Reid': WHO.c1, 'Const. Nguyen': WHO.c2 });
const sess = await ort.InferenceSession.create('model_q8.onnx', { intraOpNumThreads: +process.env.THREADS || 4 });
const VW = 'aeiouyæɐɑɒɔəɛɜɪʊʌøœ';
const ocker = (p) => p
  .replace(/eɪ/g, 'aɪ@').replace(/aɪ(?!@)/g, 'ɔɪ').replace(/aɪ@/g, 'aɪ')          // FACE -> "mite", PRICE -> "roit"
  .replace(/əʊ/g, 'æʊ').replace(/aʊ/g, 'ɛʊ')                                     // GOAT -> "naow", MOUTH -> "neow"
  .replace(/iː/g, 'əɪ').replace(/uː/g, 'ɪu')                                     // FLEECE -> "sə-ee", GOOSE fronted
  .replace(/ɑː/g, 'aː').replace(/ɜː/g, 'øː')                                     // START "caah", NURSE rounded
  .replace(/a(?![ɪʊː])/g, 'ɛ')                                                   // TRAP raised: "ket"
  .replace(new RegExp(`([${VW}]ː?)t(?=[${VW}])`, 'g'), '$1ɾ')                    // flapped t between vowels: "budder"
  .replace(/ə(?=[ ,.!?;:]|$)/g, 'ɐ');                                            // final schwa opens: "mate-ah"
// the same, but not laid on so thick: for whoever isn't as broad, and for lines nobody could follow the other way (town-soft.json)
const mild = (p) => p.replace(/eɪ/g, 'æɪ').replace(/aɪ/g, 'ɑɪ').replace(/əʊ/g, 'ʌʊ').replace(/aʊ/g, 'æʊ').replace(/ɑː/g, 'aː').replace(/a(?![ɪʊː])/g, 'æ')
  .replace(new RegExp(`([${VW}]ː?)t(?=[${VW}])`, 'g'), '$1ɾ').replace(/ə(?=[ ,.!?;:]|$)/g, 'ɐ');
const MILD = ['shaz', 'merv', 'robbo', 'deb', 'col', 'thommo', 'jodie', 'wayne', 'ness'], soft = new Set(process.argv[5] ? JSON.parse(fs.readFileSync(process.argv[5])) : []);
const prep = (t) => t.replace(/[’‘]/g, "'").replace(/\bG'day\b/gi, 'Gidday').replace(/\bHooroo\b/gi, 'hoo roo').replace(/XXXX/g, 'four ex').replace(/'(em|ere)\b/g, '$1').replace(/\.\.\./g, ', ').replace(/\bfucken\b/gi, "fuckin'").replace(/\bJD\b/g, 'Jay Dee')
  .replace(/(\w)in'(?=\W|$)/g, '$1ing').replace(/\b(?!JD\b)[A-Z]{2,}\b/g, (w) => w.toLowerCase());     // shouted words in capitals are words, not letters
function wav(f32, sr) { const n = f32.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(f32[i] * 32767))), 44 + i * 2); return b; }

const L = JSON.parse(fs.readFileSync(process.argv[2])), dir = process.argv[3]; fs.mkdirSync(dir, { recursive: true });
const idx = {}, only = process.argv[4] && process.argv[4] !== 'all' ? process.argv[4].split(',') : null; let i = 0;
for (const who of Object.keys(L)) { if (only && !only.includes(who)) continue; idx[who] = {}; const [a, b, k, speed] = WHO[who], V = mix(voice(a), voice(b), k);
  for (const text of L[who]) { let ph = (soft.has(text) || MILD.includes(who) ? mild : ocker)(await phonemize(prep(text), 'b')).replace(/ɪŋ(?=[ ,.!?;:]|$)/g, 'ɪn');
    const ids = [...ph].map(c => vocab[c]).filter(x => x !== undefined); if (!ids.length) continue;
    const tok = [0, ...ids.slice(0, 500), 0], row = Math.min(ids.length, 509), style = V.slice(row * 256, row * 256 + 256);
    const out = await sess.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from(tok.map(BigInt)), [1, tok.length]), style: new ort.Tensor('float32', style, [1, 256]), speed: new ort.Tensor('float32', new Float32Array([speed]), [1]) });
    const f = who.replace(/\W+/g, '') + '_' + (i++) + '.wav'; fs.writeFileSync(dir + '/' + f, wav(out.waveform.data, 24000)); idx[who][text] = f; if (i % 20 === 0) console.log(i, who, text, '=>', ph); } }
const list = dir + '/index.json'; fs.writeFileSync(list, JSON.stringify(only && fs.existsSync(list) ? { ...JSON.parse(fs.readFileSync(list)), ...idx } : idx)); console.log('done', i);
