// render the diesel thieves' and the cops' lines, the Warren people's or the story's, with Kokoro (q8). Usage: node render_thf.mjs lines.json outdir [who,who... [soft.json]]
import ort from 'onnxruntime-node'; import fs from 'fs'; import { phonemize } from './phonemize.js'; import { ocker, mild, dmPhon, dePhon, prep, wav } from './accents.mjs';
const vocab = JSON.parse(fs.readFileSync('kokoro-config.json')).vocab;
const voice = (n) => new Float32Array(fs.readFileSync(n + '.bin').buffer.slice(0));
const mix = (a, b, k) => a.map((x, i) => x * k + b[i] * (1 - k));
// who: [voice, voice blended in, how much of the first, speed]
const WHO = {
  th1: ['bm_fable', 'am_puck', 0.6, 1.08], th2: ['bm_lewis', 'am_fenrir', 0.5, 0.97], c1: ['bm_george', 'bm_daniel', 0.6, 0.95], c2: ['bf_emma', 'bf_isabella', 0.6, 1.0], nugget: ['bm_fable', 'bm_daniel', 0.55, 1.06],
  shaz: ['bf_alice', 'af_river', 0.6, 1.04], merv: ['bm_george', 'am_santa', 0.6, 0.9], robbo: ['am_adam', 'bm_lewis', 0.5, 1.06], deb: ['bf_lily', 'bf_emma', 0.6, 1.0], col: ['bm_daniel', 'am_onyx', 0.55, 0.93],
  thommo: ['am_eric', 'bm_fable', 0.5, 1.07], jodie: ['af_sarah', 'bf_alice', 0.5, 1.08], wayne: ['am_michael', 'bm_lewis', 0.5, 0.95], ness: ['bf_isabella', 'af_sky', 0.5, 1.04],
};
Object.assign(WHO, { Jaxon: WHO.th1, Brayden: WHO.th2, 'Sgt Reid': WHO.c1, 'Const. Nguyen': WHO.c2, jaxon: WHO.th1, brayden: WHO.th2, reid: WHO.c1, nguyen: WHO.c2 });
// the story's: Madman and Dima as in render.mjs, and everybody who's only in it. Crispin's other blokes take turns at three voices
Object.assign(WHO, {
  madman: ['bm_lewis', 'bm_george', 0.6, 0.86], dima: ['am_onyx', 'am_fenrir', 0.7, 0.9], boss: ['bm_lewis', 'am_santa', 0.55, 0.96], dazza: ['am_liam', 'bm_daniel', 0.5, 0.94], dazzaf: ['af_river', 'bf_lily', 0.5, 0.96],
  crispin: ['bm_fable', 'bm_george', 0.65, 0.98], mummy: ['bf_isabella', 'bf_alice', 0.5, 0.86], prudence: ['bf_emma', 'bf_isabella', 0.7, 0.98], barnaby: ['bm_lewis', 'bm_george', 0.6, 0.94], bigsteve: ['am_echo', 'am_puck', 0.5, 1.1], lilsteve: ['am_onyx', 'am_michael', 0.6, 0.86],
  steve0: ['am_eric', 'bm_daniel', 0.5, 1], steve1: ['am_adam', 'am_liam', 0.5, 1.05], steve2: ['bm_lewis', 'am_puck', 0.45, 1.02],
});
// (whoever's in the soup: a pig who's Madman, the one who's in charge of the pigs, a moon who's Crispin, and a very big Steve)
Object.assign(WHO, { pig: WHO.madman, boar: WHO.bigsteve, moon: WHO.crispin, giant: WHO.steve1 });
WHO.grounds = ['am_fenrir', 'bm_george', 0.55, 0.92];      // (Steve from Grounds: big, and in a welding mask, which pack_thf.py puts on him)
WHO.simon = ['am_liam', 'bm_fable', 0.55, 0.95];      // (Simon, who brings you whatever you've rung up for, and he's from Germany: see delivery.mjs)
const sess = await ort.InferenceSession.create('model_q8.onnx', { intraOpNumThreads: +process.env.THREADS || 4 });
const MILD = ['shaz', 'merv', 'robbo', 'deb', 'col', 'thommo', 'jodie', 'wayne', 'ness', 'boss', 'dazzaf', 'bigsteve', 'lilsteve', 'steve', 'grounds', 'boar', 'giant'], POSH = ['crispin', 'mummy', 'moon', 'prudence', 'barnaby'], soft = new Set(process.argv[5] ? JSON.parse(fs.readFileSync(process.argv[5])) : []);

// one word on its own is over before anybody's caught it: how it's said, and how slowly
const SAID = { 'Nah.': ['nˈæə.', .85], '…Nah.': ['nˈæə.', .85], '…Yeah, nah.': ['jˈɛː, nˈæə.', .85], '…Golf.': ['ɡˈɒlf.', .8], 'My clipboard!': ['mˈɑɪ klˈɪpbˌoːd!', .85], 'Par.': ['pˈɑː.', .72], 'Fore!': ['fˈɔː!', .75], 'Dirt.': ['dˈɜːt.', .74] };
// and a few that go past too quickly
const SLOW = { 'Go left! Your other left!': .93, 'Who parked there?': .92, 'Right. Send in Grounds!': .93, 'Cheers, mate!': .84, 'Reloading!': .9, 'They’ve shot Steve!': .92, 'Not the face! It’s for modelling!': .92, 'It’s arson, Steve. It’s a flat rate.': .98,
  '…Angus.': .72, 'A swan?': .74, 'Your mother.': .84, 'Drive, you imbecile!': .84, 'And the farmers?': .88, 'Crispin. The roof.': .9, 'Close! Bring it round!': .78, 'Who needs a shed with no windows?': .79, 'They’re for the CHEESE, Steve!': .9 };
const L = JSON.parse(fs.readFileSync(process.argv[2])), dir = process.argv[3]; fs.mkdirSync(dir, { recursive: true });
const idx = {}, only = process.argv[4] && process.argv[4] !== 'all' ? process.argv[4].split(',') : null; let i = 0;
for (const who of Object.keys(L)) { if (only && !only.includes(who)) continue; idx[who] = {}; let j = 0;
  for (const text of L[who]) { const as = WHO[who] ? who : who + j++ % 3, [a, b, k, speed] = WHO[as], V = mix(voice(a), voice(b), k);
    const ph = SAID[text] ? SAID[text][0] : who === 'dima' ? await dmPhon(text) : who === 'simon' ? await dePhon(text) : POSH.includes(who) ? await phonemize(prep(text), 'b') : (soft.has(text) || MILD.includes(who) ? mild : ocker)(await phonemize(prep(text), 'b')).replace(/ɪŋ(?=[ ,.!?;:]|$)/g, 'ɪn');
    const ids = [...ph].map(c => vocab[c]).filter(x => x !== undefined); if (!ids.length) continue;
    const tok = [0, ...ids.slice(0, 500), 0], row = Math.min(ids.length, 509), style = V.slice(row * 256, row * 256 + 256);
    const out = await sess.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from(tok.map(BigInt)), [1, tok.length]), style: new ort.Tensor('float32', style, [1, 256]), speed: new ort.Tensor('float32', new Float32Array([SAID[text]?.[1] || SLOW[text] || speed]), [1]) });
    const f = as.replace(/\W+/g, '') + '_' + (i++) + '.wav'; fs.writeFileSync(dir + '/' + f, wav(out.waveform.data, 24000)); idx[who][text] = f; if (i % 20 === 0) console.log(i, who, text, '=>', ph); } }
const list = dir + '/index.json'; fs.writeFileSync(list, JSON.stringify(only && fs.existsSync(list) ? { ...JSON.parse(fs.readFileSync(list)), ...idx } : idx)); console.log('done', i);
