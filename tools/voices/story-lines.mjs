// everything anybody says in the story, for render_thf.mjs, less what's in voices-v1.bin already. Matt's and Angus's are recordings:
// any that are missing are printed, to be recorded. Usage: node story-lines.mjs > story-lines.json
import { registerHooks } from 'node:module'; import fs from 'node:fs';
registerHooks({ resolve: (s, c, next) => next(s === 'three' ? new URL('../../vendor/three.module.min.js', import.meta.url).href : s, c) });      // (it only wants to know what things look like)
const at = p => new URL('../../' + p, import.meta.url), same = fs.readFileSync(at('story-acts.mjs'), 'utf8').match(/'\.\/(story\.mjs[^']*)'/)[1];      // (the very same copy of story.mjs the missions use: any other one hasn't heard any of them)
const { ACTS } = await import(at('story-acts.mjs')), { LINES } = await import(at(same)); if (!ACTS || !Object.keys(LINES).length) throw new Error('no story');
const b = fs.readFileSync(new URL('../../voices-v1.bin', import.meta.url)), H = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))), norm = t => t.replace(/[’‘]/g, "'").toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/'/g, '');
const got = {}; for (const [who, k] of [['matt', 'mt'], ['angus', 'ag'], ['madman', 'mm'], ['dima', 'dm']]) got[who] = new Set(Object.keys(H[k] || {}).map(norm));
const out = {}; for (const [who, L] of Object.entries(LINES)) { const left = [...L].filter(t => !got[who]?.has(norm(t))); if (who === 'matt' || who === 'angus') { for (const t of left) console.error('to record, ' + who + ': ' + t); continue; } if (left.length) out[who] = left; }
out.dazzaf = out.dazza;      // (Dazza sounds like whoever you look like)
process.stdout.write(JSON.stringify(out, null, 1));
