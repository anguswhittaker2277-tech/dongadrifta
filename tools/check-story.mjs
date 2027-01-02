// The story's missions, what's kept, how a mission runs, and whether everything anybody says has a voice and every sound's a recording.
// (The missions themselves, played in the yard: check-story.cjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { execFileSync } from 'node:child_process';
registerHooks({ resolve: (s, c, next) => next(s === 'three' ? new URL('../vendor/three.module.min.js', import.meta.url).href : s, c) });      // (it only wants to know what things look like)
const { ACTS } = await import('../story-acts.mjs?v=16'), { CHAPTER, MISSIONS, MISSION, CAST, LINES, Book, Thread, Run, Quips, say, shot, must, play, chat, readSecs, money } = await import('../story.mjs?v=9');
const { PLACE, AT, spot, local, facing, inside, drivable } = await import('../story-place.mjs?v=6'), { tally, FunBook } = await import('../fun.mjs'), { LINES: SIMON_SAYS } = await import('../delivery.mjs');
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url)), head = f => { const b = read(f); return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))); };
const norm = t => t.replace(/[’‘]/g, "'").toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/'/g, '');      // (voxNorm, in index.html)
const csv = f => { const [top, ...rows] = read(f).toString().trim().split(/\r?\n/).map(l => [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(m => m[1].replace(/^"|"$/g, '').replace(/""/g, '"'))); return rows.map(r => Object.fromEntries(top.map((k, i) => [k, r[i]]))); };

// a pretend game: enough to play a scene in
const stage = () => { const G = { log: [], left: 0, skip: false, sceneOn() { G.log.push('on'); }, sceneOff() { G.log.push('off'); }, skipped: () => G.skip, talking: () => G.left > 0, shot: k => G.log.push('shot ' + k), line(who, text) { G.log.push(who + ': ' + text); G.left = readSecs(text); } }; return G; };
const roll = (G, gen, max = 60) => { const t = new Thread(gen); let s = 0; while (!t.step(1 / 60) && s < max) { s += 1 / 60; G.left = Math.max(0, G.left - 1 / 60); } return t.done ? s : -1; };

test('every mission has somebody to do it for, two more stars to go for, and all its stages', () => {
  assert.ok(CHAPTER.n >= 1 && CHAPTER.name); assert.equal(new Set(MISSIONS.map(m => m.id)).size, MISSIONS.length); assert.deepEqual(Object.keys(ACTS).sort(), MISSIONS.map(m => m.id).sort());
  for (const m of MISSIONS) {
    assert.equal(MISSION[m.id], m); assert.equal(m.extra.length, 2); assert.equal(m.letter.length, 1); assert.ok(['yard', 'town'].includes(m.at[0]) && m.at.length === 3 && m.at.slice(1).every(Number.isFinite), m.id + ' is somewhere');
    for (const t of [m.name, m.who, m.line, ...m.extra, m.ring[1]]) assert.ok(t && !/undefined|—|'/.test(t), m.id + ': ' + t); assert.ok(CAST[m.ring[0]], m.id + ' rings you'); assert.ok(m.extra.every(t => t.length < 48), m.id + '’s stars fit on the card');
    assert.ok(ACTS[m.id].length >= 3 && ACTS[m.id].every(f => f.constructor.name === 'GeneratorFunction'), m.id + '’s stages');
  }
});

test('what’s kept: stars, the bill, and which one’s next', () => {
  let kept = null; const B = new Book(() => kept, m => { kept = JSON.parse(JSON.stringify(m)); }), [a, b] = MISSIONS; assert.equal(B.next, a); assert.ok(B.open(a.id) && !B.open(b.id) && !B.open('nonsense')); assert.equal(B.all, 0);
  assert.equal(B.pass(a.id, [false, true], 1200), true); assert.equal(B.stars(a.id), 2); assert.equal(B.next, b); assert.ok(B.open(b.id));
  assert.equal(B.pass(a.id, [true, false], -50), false, 'not the first time'); assert.equal(B.stars(a.id), 3, 'one star this time and the other one last time still counts'); assert.equal(B.m.owe, 1200, 'he never owes you');
  assert.deepEqual([B.stars(a.id), B.m.owe], [new Book(() => kept, () => {}).stars(a.id), new Book(() => kept, () => {}).m.owe], 'it’s still there next time'); for (const m of MISSIONS) B.pass(m.id, [true, true], 10); assert.equal(B.next, null); assert.equal(B.all, MISSIONS.length * 3);
  for (const junk of [null, {}, { done: 4, owe: 'lots', rung: 9 }, { done: { piece: 1, nonsense: { n: 1, x: 3 } } }, { done: { piece: { n: 'x', x: 99 } } }]) { const J = new Book(() => junk, () => {}); assert.ok(J.all >= 0 && J.all <= 3 && J.m.owe === 0 && J.m.rung === '', JSON.stringify(junk)); }
  assert.equal(money(1234567.4), '$1,234,567'); assert.equal(money(0), '$0'); const F = new FunBook(() => null, () => {}); assert.equal(tally({}, F, 7).all - tally({}, F).all, 7, 'the story’s stars count towards your rank');
});

test('a mission: waiting, things going on alongside, failing, and picking it up again', () => {
  const log = [], G = {}; let go = false, n = 0; const A = [
    function* (G, fresh) { log.push('a' + (fresh ? '!' : '')); yield .5; R.also((function* () { try { for (;;) { n++; yield; } } finally { log.push('put away'); } })()); const v = yield () => go && 'yes'; log.push(v); },
    function* (G, fresh) { log.push('b' + (fresh ? '!' : '')); yield; R.fail('hit a tree'); yield 5; log.push('never'); }];
  let R = new Run(G, A); for (let i = 0; i < 29; i++) R.step(1 / 60); assert.equal(n, 0, 'half a second’s half a second'); for (let i = 0; i < 5; i++) R.step(1 / 60); assert.ok(n > 0); go = true; const was = n; for (let i = 0; i < 9; i++) R.step(1 / 60);
  assert.deepEqual(log, ['a!', 'yes', 'put away', 'b']); assert.equal(R.state, 'failed'); assert.equal(R.why, 'hit a tree'); assert.equal(R.i, 1); assert.ok(n - was <= 1, 'what was going on alongside stopped with its stage'); R.fail('again'); assert.equal(R.why, 'hit a tree');
  log.length = 0; R = new Run(G, A, 1); R.step(1 / 60); assert.deepEqual(log, ['b!'], 'back to where you were, set up from scratch'); R = new Run(G, [A[0]]); for (let i = 0; i < 60; i++) R.step(1 / 60); assert.equal(R.state, 'passed'); assert.equal(R.i, 0);
  R = new Run(G, [A[0]], 7); assert.equal(R.i, 0, 'nowhere that isn’t there'); log.length = 0; go = false; for (let i = 0; i < 40; i++) R.step(1 / 60); R.stop(); assert.equal(R.state, 'off'); assert.deepEqual(log, ['a!', 'put away'], 'given up: all put away'); assert.throws(() => new Thread((function* () { for (;;) yield 0; })()).step(1 / 60), /never waits/);
});

test('a scene, watched and skipped', () => {
  const bits = G => [shot('close', 'boss'), say('boss', 'G’day.'), G => { G.log.push('a wave'); }, must(G => { G.log.push('the keys'); }), .5, function* (G) { yield () => true; G.log.push('a walk'); }, say('dazza', 'Yeah.', { gap: .3 })];
  let G = stage(); const t = roll(G, play(G, bits(G))); assert.deepEqual(G.log, ['on', 'shot close', 'boss: G’day.', 'a wave', 'the keys', 'a walk', 'dazza: Yeah.', 'off']); assert.ok(t > 3.5 && t < 4.2, 'it takes ' + t.toFixed(1));
  G = stage(); G.skip = true; assert.ok(roll(G, play(G, bits(G))) < .05); assert.deepEqual(G.log, ['on', 'the keys', 'off'], 'skipping it still gives you the keys');
  G = stage(); assert.ok(roll(G, chat(G, [say('boss', 'One.'), say('boss', 'Two.')], 1, 1)) > 4); assert.deepEqual(G.log, ['boss: One.', 'boss: Two.']); G = stage(); const Q = new Quips([say('boss', 'One.'), say('boss', 'Two.')], 6); assert.ok(Q.say(G, 0)); G.left = 0; assert.ok(!Q.say(G, 3), 'not every time'); assert.ok(Q.say(G, 7)); G.left = 1; assert.ok(!Q.say(G, 20), 'not over the top of anybody'); assert.deepEqual(G.log, ['boss: One.', 'boss: Two.']);
  assert.throws(() => say('somebody', 'Hello')); LINES.boss.delete('G’day.'); LINES.boss.delete('One.'); LINES.boss.delete('Two.');
});

test('everything they say has a voice', () => {
  const S = head('voices-story-v1.bin'), V = head('voices-v1.bin'), rest = { matt: 'mt', angus: 'ag', madman: 'mm', dima: 'dm' }, has = (H, t) => H && Object.keys(H).some(k => norm(k) === norm(t)), left = []; let n = 0;
  for (const [who, L] of Object.entries(LINES)) for (const t of L) { n++; assert.ok(CAST[who]); assert.ok(t.trim() && t.length < 130 && !/undefined|—(?!$)|'/.test(t), who + ': ' + t); if (!has(S[who], t) && !has(V[rest[who]], t)) left.push(who + ': ' + t); if (who === 'dazza') assert.ok(has(S.dazzaf, t), 'and for a woman: ' + t); }
  const todo = ['matt', 'angus'].flatMap(w => csv('tools/voices/' + w + '-lines-to-record.csv').map(r => w + ': ' + r.line)); assert.ok(n > 300); assert.deepEqual(left.filter(t => !todo.includes(t)), [], 'no voice, and not down to be recorded');
  for (const w of ['matt', 'angus']) for (const r of [...csv('tools/voices/' + w + '-lines.csv'), ...csv('tools/voices/' + w + '-lines-to-record.csv')]) assert.equal(r.game_key, norm(r.line), r.file + ' is looked up by what it says');
  // and everything Dazza and Simon say is either recorded or down to be (a full stop more or less is the same word)
  for (const [w, L] of [['dazza', LINES.dazza], ['simon', [...LINES.simon, ...Object.values(SIMON_SAYS).flat()]]]) { const done = 'tools/voices/' + w + '-lines.csv', got = new Set([...csv('tools/voices/' + w + '-lines-to-record.csv'), ...(fs.existsSync(new URL('../' + done, import.meta.url)) ? csv(done) : [])].map(r => r.game_key.replace(/\.$/, ''))); assert.deepEqual([...L].filter(t => !got.has(t.replace(/\.$/, ''))), [], w + ' says something that’s not in the list'); }
  assert.equal(execFileSync('node', ['tools/voices/cast.mjs', 'check'], { cwd: new URL('..', import.meta.url), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }), '', 'not in the file of whoever says it (node tools/voices/cast.mjs puts it there)');
  assert.ok(![...LINES.madman].some(t => /dingo|district/i.test(t))); assert.deepEqual([...LINES.dazza].filter(t => t.length < 9).length > 2, true);
});

test('the effects pack covers both story scripts without the old music', () => {
  const scripts = ['story-acts.mjs', 'story-brew.mjs'].map(f=>read(f).toString()).join('\n');
  const got = new Set(head('story-sfx-v1.bin').map(r => r[0].replace(/_\d$/, ''))), used = new Set([...scripts.matchAll(/sySfx\('(\w+)'/g)].map(m => m[1])); assert.ok(used.size > 5); for (const k of [...used, 'pass', 'fail']) assert.ok(got.has(k), k);
  assert.ok(!got.has('chase'));
  assert.ok(!/fa_clack|fa_flap/.test(read('story-acts.mjs').toString()), 'those two aren’t recordings');
});

test('where the resort is', () => {
  for (const [a, b] of [[0, 0], [54, 0], [-40, 33], [90, -45]]) { const [x, z] = spot(a, b), [c, d] = local(x, z); assert.ok(Math.hypot(a - c, b - d) < 1e-6); } assert.ok(Math.hypot(spot(0, 0)[0] - PLACE.x, spot(0, 0)[1] - PLACE.z) < 1e-9);
  const q = facing(Math.PI / 2), [x0, z0] = spot(0, 0), [x1, z1] = spot(10, 0); assert.ok(Math.abs(Math.sin(q) * 10 - (x1 - x0)) < 1e-6 && Math.abs(Math.cos(q) * 10 - (z1 - z0)) < 1e-6);
  for (const [k, p] of Object.entries(AT)) for (const [a, b] of Array.isArray(p[0]) ? p : [p]) if (Number.isFinite(b)) assert.ok(inside(...spot(a, b)), k + ' is inside'); assert.ok(!inside(...spot(-20, 0)) && drivable(...spot(-20, 0)) && !drivable(...spot(-70, 0)) && !drivable(...spot(60, 80)));
});
