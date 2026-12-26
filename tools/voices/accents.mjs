// the accents everybody's voices get, what's said put the way it's spoken, and a WAV writer (shared by render.mjs and render_thf.mjs)
import { phonemize } from './phonemize.js';
// broad Australian on top of British English (the vowels that give it away, a raised TRAP, flapped t, open final schwa)
const VW = 'aeiouyæɐɑɒɔəɛɜɪʊʌøœ';
// ("cake" said that broadly is a slur, and nobody can tell what "kale" is: those keep the vowel they came with)
const keep = (f) => (p) => f(p.replace(/(k[ˈˌ]?)eɪ(?=[kl])/g, '$1e@ɪ')).replace(/e@ɪ/g, 'eɪ');
export const ocker = keep((p) => p
  .replace(/eɪ/g, 'aɪ@').replace(/aɪ(?!@)/g, 'ɔɪ').replace(/aɪ@/g, 'aɪ')          // FACE -> "mite", PRICE -> "roit"
  .replace(/əʊ/g, 'æʊ').replace(/aʊ/g, 'ɛʊ')                                     // GOAT -> "naow", MOUTH -> "neow"
  .replace(/iː/g, 'əɪ').replace(/uː/g, 'ɪu')                                     // FLEECE -> "sə-ee", GOOSE fronted
  .replace(/ɑː/g, 'aː').replace(/ɜː/g, 'øː')                                     // START "caah", NURSE rounded
  .replace(/a(?![ɪʊː])/g, 'ɛ')                                                   // TRAP raised: "ket"
  .replace(new RegExp(`([${VW}]ː?)t(?=[${VW}])`, 'g'), '$1ɾ')                    // flapped t between vowels: "budder"
  .replace(/ə(?=[ ,.!?;:]|$)/g, 'ɐ'));                                           // final schwa opens: "mate-ah"
// the same, but not laid on so thick: for whoever isn't as broad, and for lines nobody could follow the other way (town-soft.json, story-soft.json)
export const mild = keep((p) => p.replace(/eɪ/g, 'æɪ').replace(/aɪ/g, 'ɑɪ').replace(/əʊ/g, 'ʌʊ').replace(/aʊ/g, 'æʊ').replace(/ɑː/g, 'aː').replace(/a(?![ɪʊː])/g, 'æ')
  .replace(new RegExp(`([${VW}]ː?)t(?=[${VW}])`, 'g'), '$1ɾ').replace(/ə(?=[ ,.!?;:]|$)/g, 'ɐ'));
// Dima: a heavy Russian accent on top of American English: "ees" for is, rolled r, v for w, z for th, kh for h,
// "liftink", no flaps, and the voiced consonants at the ends of words devoiced ("gut day")
const RU_WORD = { 'do svidaniya': 'dəsvʲidˈanʲijə', 'da': 'dˈa', 'dima': 'dʲˈima', 'vodka': 'vˈotkə', 'pfft': 'pfː', 'leilx': 'lˈɛil' };
const russki = (p) => p
  .replace(/ɚ/g, 'ɛr').replace(/ɜː?ɹ?/g, 'ɛr').replace(/ɹ/g, 'r').replace(/ɾ/g, 't')
  .replace(/w/g, 'v').replace(/θ/g, 's').replace(/ð/g, 'z').replace(/h/g, 'x')
  .replace(/ɪ/g, 'i').replace(/ᵻ/g, 'i').replace(/æ/g, 'ɛ').replace(/ʌ/g, 'a').replace(/oʊ/g, 'o').replace(/ɑː/g, 'a')
  .replace(/ŋ(?=[ ,.!?;:]|$)/g, 'ŋk')
  .replace(/([dzvɡb])(?=[ ,.!?;:]|$)/g, (m, c) => ({ d: 't', z: 's', v: 'f', ɡ: 'k', b: 'p' })[c]);
export const dmPhon = async (text) => { let t = text.replace(/[’‘]/g, "'").replace(/\.\.\./g, ', ').replace(/push-ups/gi, 'push ups');
  t = t.replace(/\bleil\b/gi, 'LEILX');                                                  // (the Estonian for sauna steam, said properly)
  const parts = []; for (const seg of t.split(/(\bDo svidaniya\b|\bDima\b|\bvodka\b|\bPfft\b|\bda\b|\bLEILX\b)/i)) { if (!seg) continue; const w = RU_WORD[seg.toLowerCase()];
    parts.push(w || russki(await phonemize(seg, 'a'))); }
  return parts.join(' ').replace(/ +/g, ' ').replace(/ ([,.!?])/g, '$1').trim(); };
export const prep = (t) => t.replace(/[’‘]/g, "'").replace(/\bG'day\b/gi, 'Gidday').replace(/\bHooroo\b/gi, 'hoo roo').replace(/XXXX/g, 'four ex').replace(/'(em|ere)\b/g, '$1').replace(/\.\.\./g, ', ').replace(/\bfucken\b/gi, "fuckin'").replace(/\bJD\b/g, 'Jay Dee')
  .replace(/(\w)in'(?=\W|$)/g, '$1ing').replace(/\b(?!JD\b)[A-Z]{2,}\b/g, (w) => w.toLowerCase());     // shouted words in capitals are words, not letters
export function wav(f32, sr) { const n = f32.length, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(f32[i] * 32767))), 44 + i * 2); return b; }
