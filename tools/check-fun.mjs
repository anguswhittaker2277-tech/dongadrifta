// The rules of the games on the THINGS TO DO board: what's a star, what's kept, the ghost, and thousands of goes at the cricket,
// the fishing and the tin cans, played by robots that are better or worse at it. (The games themselves, in the yard: check-games.cjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSES } from '../yard-rules.mjs';
import { ACTS, ACT, LAP_STARS, LIST, FIRST, RANKS, ICONS, FISH, FISHES, GHOST_STEP, FunBook, beatsDay, clock, courseStars, dayKey, ghostAt,
  lapNext, lapStars, nextStar, packGhost, rankFor, readGhost, starsFor, suggest, tally, todays } from '../fun.mjs';
import { Angler, CAN, CAST, Cans, Cricket, FIELD, PITCH, RAILS, batOn, hookUp } from '../fun-games.mjs';

// the same rolls of the dice every time it's run
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const bell = r => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(6.283 * r());
const mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1];

test('everything on the board has a name, a picture and three stars to go for', () => {
  assert.equal(new Set(ACTS.map(a => a.id)).size, ACTS.length); assert.equal(new Set(LIST.map(t => t.id)).size, LIST.length);
  for (const a of ACTS) {
    assert.ok(ICONS[a.icon], a.id + ' picture'); for (const k of ['name', 'line']) assert.ok(a[k] && !/undefined|—/.test(a[k]), a.id + ' ' + k); assert.ok(a.kind === 'game' ? a.how || a.id === 'darts' : a.who, a.id);
    if (a.goals) { assert.equal(a.goals.length, 3); for (let i = 1; i < 3; i++) assert.ok(a.low ? a.goals[i] < a.goals[i - 1] : a.goals[i] > a.goals[i - 1], a.id + ' goals go the right way'); for (const g of a.goals) assert.match(a.say(g), /\d/); }
    else assert.ok(a.laps ? COURSES[a.laps] : a.stars, a.id + ' has stars from somewhere');
  }
  for (const t of LIST) assert.ok(t.name && t.hint && !/undefined|—/.test(t.name + t.hint), t.id);
  assert.ok(FIRST.length >= 5 && FIRST.every(t => t.first.length < 40)); assert.equal(FIRST[0].id, 'wheels');
});

test('stars', () => {
  assert.equal(starsFor([10, 20, 30], null), 0); assert.equal(starsFor([10, 20, 30], 9.99), 0); assert.equal(starsFor([10, 20, 30], 20), 2); assert.equal(starsFor([10, 20, 30], 99), 3);
  assert.equal(starsFor([30, 20, 10], 20, true), 2); assert.equal(starsFor([30, 20, 10], 31, true), 0); assert.equal(starsFor([30, 20, 10], NaN, true), 0);
  assert.deepEqual(nextStar([10, 20, 30], 12), { star: 2, at: 20 }); assert.equal(nextStar([10, 20, 30], 30), null); assert.deepEqual(nextStar([30, 20, 10], null, true), { star: 1, at: 30 });
  for (const [course, C] of Object.entries(COURSES)) for (const car of C.who) {
    const G = LAP_STARS[course][car]; assert.ok(G?.length === 3 && G[0] > G[1] && G[1] > G[2] && G[2] > 3, course + ' ' + car);
    assert.equal(lapStars(course, car, G[2]), 3); assert.equal(lapStars(course, car, G[0] + .01), 0); assert.equal(lapNext(course, car, G[1]).star, 3);
  }
  assert.equal(courseStars('ground', {}), 0); assert.equal(courseStars('ground', { ground_bmw: LAP_STARS.ground.bmw[0], ground_tele: LAP_STARS.ground.tele[2] }), 3);
  assert.equal(clock(83.456), '1:23.46'); assert.equal(clock(60, 0), '1:00');
});

test('you can get to the top rank, and every one on the way', () => {
  for (let i = 1; i < RANKS.length; i++) assert.ok(RANKS[i][0] > RANKS[i - 1][0]);
  const all = tally(Object.fromEntries(ACTS.map(a => [a.id, 3])), new FunBook(() => ({ did: Object.fromEntries(LIST.map(t => [t.id, 1])) }), () => {})); assert.ok(all.all >= RANKS.at(-1)[0], 'there are enough stars for it');
  assert.equal(rankFor(0).name, RANKS[0][1]); assert.equal(rankFor(9999).next, null); for (const [at, name] of RANKS) assert.equal(rankFor(at).name, name);
});

test('today’s go is the same for everybody, and can be done', () => {
  const seen = new Set(); for (let i = 0; i < 1500; i++) {
    const key = dayKey(new Date(2026, 11, 1 + i, 12)), t = todays(key); assert.deepEqual(todays(key), t); const a = ACT[t.id]; assert.ok(a && t.at > 0, key); seen.add(t.id);
    if (a.laps) { const G = LAP_STARS[a.laps][t.car]; assert.ok(G && t.at >= G[2], key + ': no quicker than three stars'); assert.ok(beatsDay(t, t.id, t.at, t.car) && !beatsDay(t, t.id, t.at, 'tractor')); }
    else { assert.ok(a.low ? t.at >= a.goals[2] : t.at <= a.goals[2], key + ' ' + t.id + ' ' + t.at); assert.ok(beatsDay(t, t.id, t.at) && !beatsDay(t, t.id, a.low ? t.at * 1.1 : t.at * .9)); }
    assert.ok(!beatsDay(t, 'nothing', t.at));
  }
  assert.ok(seen.size >= 8, 'a bit of everything');
});

test('your scores are kept, and rubbish isn’t', () => {
  let kept = null; const B = new FunBook(() => null, m => { kept = JSON.parse(JSON.stringify(m)); });
  let r = B.add('skid', 5000, 'bmw'); assert.ok(r.first && r.best && r.stars === 1 && r.up === 1); r = B.add('skid', 4000, 'buggy'); assert.ok(!r.best && r.was === 5000 && r.now === 5000 && r.up === 0);
  r = B.add('skid', 21000, 'buggy'); assert.ok(r.best && r.up === 2 && r.next === null); assert.equal(kept.best.skid, 21000); assert.equal(kept.car.skid, 'buggy'); assert.equal(kept.goes.skid, 3);
  B.add('land', 4); assert.ok(!B.add('land', 9).best); assert.ok(B.add('land', 0).best, 'right on the X'); B.add('fish', null); assert.equal(kept.best.fish, undefined); assert.equal(kept.goes.fish, 1);
  assert.ok(B.tick('fly') && !B.tick('fly') && !B.tick('nothing')); const t = todays('2026-12-25'); assert.ok(B.day(t, t.id, t.at, t.car) && !B.day(t, t.id, t.at, t.car)); assert.equal(B.days, 1);
  assert.deepEqual(B.land(FISHES.carp, 3), { fresh: true, big: true }); assert.deepEqual(B.land(FISHES.carp, 2), { fresh: false, big: false }); B.land(FISHES.boot, 1); assert.equal(B.kinds, 1, 'a boot isn’t a fish');
  const back = new FunBook(() => kept, () => { throw Error('full'); }); assert.deepEqual(back.m, kept); back.add('cans', 10);      // (no room left: you still get to play)
  for (const junk of [null, 'x', 7, [], { best: { skid: 'lots', nope: 4, cans: 50 }, did: { fly: 1, nope: 1 }, fish: { carp: 'big', cod: [1, 'x'] }, split: { ground_bmw: ['x'], ok: [1, 2] }, rank: 'boss', hush: [] }]) {
    const J = new FunBook(() => junk, () => {}); assert.equal(J.m.best.skid, undefined); assert.equal(J.m.best.nope, undefined); assert.equal(J.m.did.nope, undefined); assert.equal(J.m.rank, 0); assert.ok(!J.m.fish.carp && !J.m.fish.cod && !J.m.split.ground_bmw); J.add('skid', 1); assert.equal(J.m.best.skid, 1);
  }
  assert.doesNotThrow(() => new FunBook(() => { throw Error('blocked'); }, () => {}));
});

test('what to have a go at next', () => {
  const B = new FunBook(() => null, () => {}), none = Object.fromEntries(ACTS.map(a => [a.id, 0]));
  for (let i = 0; i < 40; i++) { const s = suggest(B, none, 'skid', i / 40); assert.ok(s.kind === 'game' && s.id !== 'skid'); }
  for (const a of ACTS) if (a.kind === 'game' && a.id !== 'fish') B.add(a.id, a.goals ? a.goals[0] : null); assert.equal(suggest(B, none, 'skid', .9).id, 'fish', 'somewhere new first');
  B.add('fish', 1); const most = Object.fromEntries(ACTS.map(a => [a.id, a.id === 'cans' ? 2 : 3])); assert.equal(suggest(B, most, 'skid', .5).id, 'cans', 'then where there’s a star left');
  assert.ok(suggest(B, Object.fromEntries(ACTS.map(a => [a.id, 3])), 'skid', .5));
});

test('the ghost goes where you went', () => {
  const at = t => [40 * Math.cos(t / 5), 5 + 3 * Math.sin(t / 3), 40 * Math.sin(t / 5), t / 2, .2 * Math.sin(t), .1 * Math.cos(t)], rows = []; for (let t = 0; t <= 120; t += GHOST_STEP) rows.push(at(t));
  const text = packGhost(rows), back = readGhost(text); assert.equal(back.length, rows.length); assert.ok(text.length < 11000, 'small enough to keep one for every machine'); const turn = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  rows.forEach((r, i) => { for (let k = 0; k < 3; k++) assert.ok(Math.abs(back[i][k] - r[k]) < .006); for (let k = 3; k < 6; k++) assert.ok(turn(back[i][k] - r[k]) < .002, 'no winding up'); });
  for (let t = .3; t < 119; t += .37) { const p = ghostAt(back, t), q = at(t); assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < .05); }
  assert.equal(ghostAt(back, -1), null); assert.equal(ghostAt(back, 500), null); assert.equal(packGhost([]), ''); assert.equal(packGhost([[0, 0, 0, 0], [900, 0, 0, 0]]), '', 'nobody goes 900 metres in a fifth of a second');
  for (const junk of ['', 'x', '1,2,3;', '1,2,3,4,5,6;!!', '1,2,3,4,5,6;AAAA', null, undefined, 7]) assert.ok(readGhost(junk) === null || readGhost(junk).length === 1, String(junk));
});

// sigma: how far out their timing is. right: how often they pick the side the ball's on
function innings(r, sigma, right) {
  const C = new Cricket(r); let T = 0, tap = 0, want = 0, out = '', first = false; const n = {};
  while (T < 1500 && !out) {
    for (const [k, a] of C.step(1 / 60)) { if (k === 'bowl') { tap = a.at - PITCH.swing + bell(r) * sigma; want = r() < right ? a.line : Math.floor(r() * 3) - 1; } if (k === 'out') out = a; if (k === 'first') first = true; if (k === 'runs') n[a] = (n[a] || 0) + 1; }
    if (C.st === 'fly' && C.shot === null && C.t >= tap) C.swing(want); assert.ok(C.pos.every(Number.isFinite)); T += 1 / 60;
  }
  assert.ok(out, 'everybody gets out in the end'); assert.ok(C.balls > 1, 'not first ball'); return { runs: C.runs, n, out, T };
}
test('cricket: anybody gets a few, and it takes a good eye to get a hundred', () => {
  const r = dice(7), go = (s, p) => Array.from({ length: 160 }, () => innings(r, s, p)), poor = go(.11, .6), ok = go(.055, .85), good = go(.028, .97), runs = L => mid(L.map(i => i.runs));
  assert.ok(runs(poor) >= 4 && runs(poor) < 25, 'a beginner: ' + runs(poor)); assert.ok(runs(ok) > runs(poor)); assert.ok(runs(good) > runs(ok) && runs(good) < 160, 'a good one: ' + runs(good)); assert.ok(good.some(i => i.runs >= 100)); assert.ok(mid(ok.map(i => i.T)) < 110, 'a minute or so');
  const all = [...poor, ...ok, ...good], n = {}; for (const i of all) for (const k in i.n) n[k] = (n[k] || 0) + i.n[k]; for (const k of [0, 1, 2, 4, 6]) assert.ok(n[k] > 0, k + 's do happen');
  // leave a straight one and you're out, unless it's the first
  const L = new Cricket(() => .1); let gone = '', let1 = false; for (let i = 0; i < 6000 && !gone; i++) for (const [k, a] of L.step(1 / 60)) { if (k === 'first') let1 = true; if (k === 'out') gone = a; } assert.equal(gone, 'bowled'); assert.ok(let1); assert.equal(L.balls, 2);
  assert.equal(batOn(0, 0, 0, 18).kind, 'hit'); assert.equal(batOn(.4, 0, 0, 18).kind, 'miss'); assert.ok(batOn(-.08, 1, 1, 18).ang > batOn(.08, 1, 1, 18).ang, 'early goes to leg'); assert.ok(FIELD.every(f => Math.hypot(f.a, f.b) + f.r < PITCH.rope + 2));
});

// react: how long before they notice it's running and let go
function cast(r, react, power, brute) {
  const A = new Angler(r); let T = 0, seen = 9e9, res = '', want = false, lag = 0; A.press();
  while (T < 160 && !res) {
    for (const [k, a] of A.step(1 / 60)) { if (k === 'lost') res = a; if (k === 'landed') res = k; if (k === 'bite') seen = T + react + r() * .3; }
    if (A.st === 'aim' && Math.abs(A.out - power) < .03) A.let(); if (A.st === 'bite' && T > seen) A.press();
    if (A.st === 'fight') { const need = brute || (!(A.line > .72) && !(A.runs && A.pull > .6 && A.line > .5)); if (need !== want && (lag += 1 / 60) > react) { want = need; lag = 0; A.held = want; } else if (need === want) lag = 0; }
    assert.ok(Number.isFinite(A.d) && Number.isFinite(A.line)); T += 1 / 60;
  }
  assert.ok(res, 'every cast comes to something'); return { res, fish: A.fish, T };
}
test('fishing: ease off when it runs and you’ll land it, haul on a big one and you won’t', () => {
  const r = dice(11), go = (n, ...a) => Array.from({ length: n }, () => cast(r, ...a)), fair = go(300, .35, .9), brute = go(300, .35, .9, true), won = L => L.filter(c => c.res === 'landed').length / L.length, big = L => L.filter(c => c.fish.kg > 6 && !c.fish.f.junk);
  assert.ok(won(fair) > .85, 'patient: ' + won(fair)); assert.ok(big(brute).length > 5 && won(big(brute)) < .35, 'hauling on big ones: ' + won(big(brute))); assert.ok(mid(fair.map(c => c.T)) < 40);
  for (const f of FISH) assert.ok(f.kg[0] < f.kg[1] && f.note); const far = Array.from({ length: 800 }, () => hookUp(.95, r(), r())), near = Array.from({ length: 800 }, () => hookUp(.1, r(), r())), cod = L => L.filter(c => c.f.id === 'cod').length;
  assert.ok(cod(far) > 3 * cod(near), 'the cod are out deep'); assert.ok(far.every(c => c.kg >= c.f.kg[0] && c.kg <= c.f.kg[1])); assert.ok(far.some(c => c.kg >= ACT.fish.goals[2]) && CAST.far > CAST.near);
  // strike too soon, or don't strike at all
  const A = new Angler(() => .5); A.press(); for (let i = 0; i < 40; i++) A.step(1 / 60); A.let(); for (let i = 0; i < 80; i++) A.step(1 / 60); assert.equal(A.st, 'wait'); A.press(); assert.equal(A.why, 'early'); A.again(); assert.equal(A.st, 'ready');
  A.press(); A.step(.5); A.let(); let why = ''; for (let i = 0; i < 900 && !why; i++) for (const [k, a] of A.step(1 / 60)) if (k === 'lost') why = a; assert.equal(why, 'late');
});

function shoot(r, gap, eye) {
  const C = new Cans(r); let T = 0, next = .5, over = false, mult = 1; for (let i = 0; i < 300; i++) C.step(1 / 60); assert.equal(C.left, CAN.time, 'the clock waits for your first shot');
  while (T < 80 && !over) { T += 1 / 60; for (const [k] of C.step(1 / 60)) if (k === 'over') over = true; if (T >= next) { next = T + gap; const up = C.cans.filter(c => c.st === 'up' && !c.stub), c = up.find(c => c.gold) || up[Math.floor(r() * up.length)]; C.shot(r() < eye ? C.air && r() < .5 ? 'air' : c : null); mult = Math.max(mult, C.mult); } assert.ok(C.score >= 0 && C.mult <= CAN.top); }
  assert.ok(over); assert.ok(Math.abs(T - .5 - CAN.time) < .1, 'forty-five seconds: ' + T); assert.equal(C.shot(C.cans[0]), null, 'and that’s it'); return C;
}
test('tin cans: hits in a row are what it’s about', () => {
  const r = dice(3), go = (g, e) => mid(Array.from({ length: 120 }, () => shoot(r, g, e).score)), poor = go(2.2, .5), ok = go(1.2, .78), good = go(.95, .88), ace = go(.75, .95);
  assert.ok(poor >= 400 && poor < ACT.cans.goals[0] * 1.6, 'first go: ' + poor); assert.ok(ok > ACT.cans.goals[0] && ok < ACT.cans.goals[2]); assert.ok(good > ACT.cans.goals[1] && good < ACT.cans.goals[2] * 1.25, 'a good shot: ' + good); assert.ok(ace > ACT.cans.goals[2], 'and one that hardly misses: ' + ace);
  const C = new Cans(dice(5)), can = () => C.cans.find(c => c.st === 'up' && !c.stub) || Object.assign(C.cans[0], { st: 'up', gold: false, stub: false }); let n = 0; for (let i = 0; i < CAN.per; i++) { const s = C.shot(Object.assign(can(), { gold: false })); assert.equal(s.m, 1); n += s.n; }
  assert.equal(n, CAN.per * CAN.pts); assert.equal(C.mult, 2); C.shot(null); assert.equal(C.mult, 1, 'a miss starts you again'); const b = Object.assign(can(), { stub: true }); C.shot(b); assert.equal(C.score, n - CAN.stubby, 'leave Madman’s alone'); assert.equal(RAILS.flatMap(R => R.at).length, C.cans.length);
});
