// Who says what. Everybody who still has a computer voice has a file in cast/: who they are, what they sound like, and every line they've got in the game,
// so a voice can be made for them and their lines recorded. A line's number never changes, so a recording always fits its line.
//   node cast.mjs          puts anything new on the end of their files
//   node cast.mjs check    only says what's missing (tools/check-story.mjs runs it)
import { registerHooks } from 'node:module'; import fs from 'node:fs';
registerHooks({ resolve: (s, c, next) => next(s === 'three' ? new URL('../../vendor/three.module.min.js', import.meta.url).href : s, c) });
const at = p => new URL('../../' + p, import.meta.url), page = fs.readFileSync(at('index.html'), 'utf8'), same = fs.readFileSync(at('story-acts.mjs'), 'utf8').match(/'\.\/(story\.mjs[^']*)'/)[1];
await import(at('story-acts.mjs')); const { LINES: STORY } = await import(at(same)), { LINES: TOWN } = await import(at('townsfolk.mjs'));
const table = name => { const i = page.indexOf('const ' + name + ' = {'), j = page.indexOf('\n};', i); return Function('return (' + page.slice(page.indexOf('{', i), j + 2) + ')')(); }, flat = o => [...new Set(Object.values(o).flat())];
const THF = table('THF_L'), COP = ['cop', 'copShot', 'copLead'], chase = flat(Object.fromEntries(Object.entries(THF).filter(([k]) => !COP.includes(k)))), cops = [...new Set(COP.flatMap(k => THF[k]))], no = table('THF_NOT');
const FR = table('NPC_L'), french = who => [...new Set([...Object.entries(FR).filter(([k]) => who === 'alexandre' || !['hunt', 'oops'].includes(k)).flatMap(([, v]) => v.map(r => r[0])), 'À plus !'])].map(t => who === 'chloe' ? t.replace('tout seul', 'toute seule') : t);
const st = (...who) => who.flatMap(w => [...STORY[w]]), tw = who => flat(TOWN[who]);
// file: [what its recordings are called, what it has to have in it]
export const CAST = {
  crispin: ['cr', st('crispin', 'moon')], 'steve-1': ['s1', []], 'steve-2': ['s2', []], 'steve-3': ['s3', []], 'big-steve': ['bs', st('bigsteve', 'boar')], 'little-steve': ['ls', st('lilsteve')], 'steve-from-grounds': ['gr', st('grounds')],
  boss: ['bo', st('boss')], mummy: ['mu', st('mummy')], prudence: ['pr', st('prudence')], barnaby: ['ba', st('barnaby')], dima: ['di', [...st('dima'), ...flat(table('DIMA_L'))]],
  jaxon: ['jx', [...st('jaxon'), ...tw('Jaxon'), ...chase.filter(t => !no.Jaxon.includes(t))]], brayden: ['br', [...st('brayden'), ...tw('Brayden'), ...chase.filter(t => !no.Brayden.includes(t))]],
  'sgt-reid': ['re', [...st('reid'), ...tw('Sgt Reid'), ...cops]], 'const-nguyen': ['ng', [...st('nguyen'), ...tw('Const. Nguyen'), ...cops]], shaz: ['sh', [...st('shaz'), ...tw('shaz')]], merv: ['me', [...st('merv'), ...tw('merv')]], robbo: ['ro', [...st('robbo'), ...tw('robbo')]], nugget: ['nu', [...flat(table('TK_L')), ...tw('nugget')]],
  ...Object.fromEntries([['deb', 'de'], ['col', 'co'], ['thommo', 'th'], ['jodie', 'jo'], ['wayne', 'wa'], ['ness', 'ne']].map(([w, k]) => [w, [k, tw(w)]])), ...Object.fromEntries([['mathieu', 'ma'], ['alexandre', 'al'], ['chloe', 'ch']].map(([w, k]) => [w, [k, french(w)]])),
  'dazza-as-a-woman': ['df', st('dazza')],
};
const STEVES = st('steve', 'giant'), file = w => new URL('cast/' + w + '.txt', import.meta.url), key = t => t.replace(/\.$/, '');      // (a full stop more or less is the same word)
// what's in somebody's file: [name of the recording, line]
export const lines = w => fs.readFileSync(file(w), 'utf8').split('\n').map(l => l.match(/^([a-z0-9]{2}_\d{3}) \| (.+)$/)).filter(Boolean).map(m => [m[1], m[2]]);
{ const mine = new Set(['dazza', 'simon', 'matt', 'angus', 'madman', 'pig', 'steve', 'giant', 'moon', 'boar', 'crispin', 'bigsteve', 'lilsteve', 'grounds', 'boss', 'mummy', 'prudence', 'barnaby', 'dima', 'jaxon', 'brayden', 'reid', 'nguyen', 'shaz', 'merv', 'robbo']); for (const w in STORY) if (STORY[w].size && !mine.has(w)) console.log('somebody new, with no file: ' + w); }      // (the first five have been recorded, or aren't going to be; the pig's Madman)
const check = process.argv[2] === 'check', put = (w, t) => { console.log(w + ': ' + t); if (check) return; const k = CAST[w][0], n = Math.max(0, ...lines(w).map(r => +r[0].slice(3))) + 1; fs.appendFileSync(file(w), k + '_' + String(n).padStart(3, '0') + ' | ' + t + '\n'); };
for (const [w, [, L]] of Object.entries(CAST)) { const got = new Set(lines(w).map(r => key(r[1]))); for (const t of L) if (!got.has(key(t))) { got.add(key(t)); put(w, t); } }
// the other blokes called Steve have three voices between them: a new line goes to whoever has the fewest
{ const S = ['steve-1', 'steve-2', 'steve-3'], got = new Set(S.flatMap(w => lines(w).map(r => key(r[1])))); for (const t of STEVES) if (!got.has(key(t))) { got.add(key(t)); put(S.sort((a, b) => lines(a).length - lines(b).length)[0], t); } }
