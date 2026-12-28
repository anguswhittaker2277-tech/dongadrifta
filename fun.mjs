// THINGS TO DO: every game and job in the yard, what each star takes, the ranks, the list of things worth trying, and what's
// kept of your goes. Nothing in here touches the page or the 3D view, so tools/check-fun.mjs can run it on its own.
import { COURSES } from './yard-rules.mjs?v=1';

const num = v => Math.round(v).toLocaleString('en-AU');
export const clock = (s, d = 2) => { const m = Math.floor(s / 60 + 1e-9), r = Math.max(0, s - m * 60); return m + ':' + (r < 10 ? '0' : '') + r.toFixed(d); };
const plural = (one, many) => v => num(v) + ' ' + (Math.round(v) === 1 ? one : many);
const metres = v => v.toFixed(1) + ' m';
const near = v => v < 1 ? Math.max(1, Math.round(v * 100)) + ' cm' : v.toFixed(1) + ' m';

/* Everything there is to do, in the order the board shows it.
     goals  what one, two and three stars take. low: less is better.
     say    how a score reads.  line: what it is, in a breath.  how: what to press.
   The games start wherever you are and take about a minute. The jobs take you to whoever's giving them out. */
export const ACTS = [
  { id: 'skid', kind: 'game', icon: 'skid', name: 'Skid attack', line: 'One minute. Get it sideways and keep it there.', how: 'Slide through the blue rings. One long skid’s worth more. Straighten up to bank it.', goals: [3000, 9000, 20000], say: num, unit: 'points' },
  { id: 'loop', kind: 'game', icon: 'loop', name: 'Yard loop', line: 'A lap of the yard against the clock, in anything with wheels.', how: 'Through the blue markers. Your best lap drives along with you as a ghost.', laps: 'ground', low: true, say: v => clock(v), unit: '' },
  { id: 'shed', kind: 'game', icon: 'ring', name: 'Shed run', line: 'Fly the rings round the sheds.', how: 'Through the blue rings. Your best run flies along with you as a ghost.', laps: 'air', low: true, say: v => clock(v), unit: '' },
  { id: 'send', kind: 'game', icon: 'send', name: 'The big send', line: 'Flat out at the big ramp. How far can you jump it?', how: 'Hold the gas and keep it straight. Hit BOOST right on the yellow strip.', goals: [45, 75, 100], say: metres, unit: '' },
  { id: 'fmx', kind: 'game', icon: 'flip', name: 'Trick jump', line: 'Dirt bike, big ramp, tricks in the air.', how: 'Send it off the ramp, tap a trick in the air, and be done before you land.', goals: [500, 1200, 2000], say: num, unit: 'points' },
  { id: 'cans', kind: 'game', icon: 'can', name: 'Tin cans', line: 'Forty-five seconds with the slug gun.', how: 'Tap a tin to shoot it. Don’t miss, and they’re worth more each time. The brown stubbies are Madman’s.', goals: [1500, 5000, 12000], say: num, unit: 'points' },
  { id: 'cricket', kind: 'game', icon: 'bat', name: 'Backyard cricket', line: 'Bat till you’re out. The bin’s the stumps.', how: 'Hit it leg side, straight or off side. Swing as the ball gets to you, and pick the gap.', goals: [20, 50, 100], say: plural('run', 'runs'), unit: '' },
  { id: 'fish', kind: 'game', icon: 'fish', name: 'Fishing', line: 'Throw a line in the dam and see what’s down there.', how: 'Hold to cast. When the float goes under, strike. Reel it in without snapping the line.', goals: [1, 4, 12], say: v => v.toFixed(v < 10 ? 2 : 1) + ' kg', unit: '' },
  { id: 'land', kind: 'game', icon: 'target', name: 'Spot landing', line: 'The motor’s cut out. Put the paraglider on the X.', how: 'Steer left and right. Pull down to brake, push up to dive. No motor, so no second try.', goals: [15, 6, 2], low: true, say: near, unit: '' },
  { id: 'crush', kind: 'game', icon: 'crush', name: 'Car crush', line: 'One minute in the monster truck. Flatten the lot.', how: 'Drive over the wrecks till they’re flat. Two at once is worth more.', goals: [6, 12, 20], say: plural('car', 'cars'), unit: '' },
  { id: 'darts', kind: 'game', icon: 'dart', name: 'Darts', line: 'Nine darts in the rec room. Madman’s on 210.', how: 'Hold and drag to aim. Let go in the green.', goals: [100, 211, 320], say: num, unit: 'points' },

  { id: 'thieves', kind: 'job', icon: 'jerry', name: 'Diesel thieves', who: 'Night mission', line: 'Somebody’s after the diesel. Catch them before they’re out the gate.', goals: [1, 3500, 4500], say: num, unit: 'points' },
  { id: 'pies', kind: 'job', icon: 'pie', name: 'Pie run', who: 'Shaz, at the bakery', line: 'Get the pies round town while they’re hot.', stars: true, say: num, unit: 'points' },
  { id: 'burnout', kind: 'job', icon: 'smoke', name: 'Burnout comp', who: 'Robbo, by the roundabout', line: 'Show the crowd how it’s done.', stars: true, say: num, unit: 'points' },
  { id: 'race', kind: 'job', icon: 'flag', name: 'Race the thieves', who: 'Jaxon and Brayden, at the caravan', line: 'Once round the block against the bomb.', stars: true, low: true, say: v => clock(v / 1000), unit: '' },
  { id: 'cops', kind: 'job', icon: 'siren', name: 'Outrun the police', who: 'Sgt Reid, at the station', line: 'Do something silly in town, then don’t get caught.', goals: [1, 60, 150], say: v => clock(v, 0), unit: 'on the run' },
  { id: 'rocket', kind: 'job', icon: 'rocket', name: 'Matt’s rocket', who: 'Matt, in his shed', line: 'Fetch the parts, weld the fins, press the button.', goals: [1, 3, 6], say: plural('launch', 'launches'), unit: '' },
  { id: 'picker', kind: 'job', icon: 'spanner', name: 'Picker trouble', who: 'Matt, in his shed', line: 'The cotton picker’s playing up. Give Matt a hand.', goals: [1, 3, 5], say: plural('job', 'jobs'), unit: '' },
  { id: 'spray', kind: 'job', icon: 'spray', name: 'Spray a block', who: 'Angus, at the spray pad', line: 'With the drone or the crop duster. Miss nothing.', goals: [70, 85, 95], say: v => Math.round(v) + '%', unit: 'covered' },
  { id: 'mix', kind: 'job', icon: 'drum', name: 'Mix a batch', who: 'Angus, at the spray pad', line: 'The right drums, in the right order.', goals: [1, 3, 5], say: plural('batch', 'batches'), unit: '' },
  { id: 'pigs', kind: 'job', icon: 'pig', name: 'Pig hunt', who: 'Madman, at the dongas', line: 'Out the ute’s window, with Madman driving.', goals: [150, 110, 70], low: true, say: v => clock(v, 0), unit: '' },
  { id: 'sauna', kind: 'job', icon: 'steam', name: 'Sauna challenge', who: 'Dima, by the sauna', line: 'Chop the wood, sit the heat, jump in the cold tub.', goals: [1, 6, 8], say: plural('ladle', 'ladles'), unit: '' },
  { id: 'bench', kind: 'job', icon: 'bar', name: 'Bench day', who: 'Dima, by the sauna', line: 'Spot him on his record. Then it’s your turn.', goals: [1, 2, 4], say: plural('set', 'sets'), unit: '' },
  { id: 'urea', kind: 'job', icon: 'truck', name: 'Back it in', who: 'The Mack, at the grain shed', line: 'Reverse the truck in and tip the urea. Five levels.', goals: [2, 8, 14], say: v => v + ' of 15 stars', unit: '' },
];
export const ACT = Object.fromEntries(ACTS.map(a => [a.id, a]));

/* What a lap takes in each machine, in seconds, for one, two and three stars. A robot that brakes properly and clips every
   marker does about what three stars takes. */
export const LAP_STARS = {
  ground: { bmw: [46, 35, 28], buggy: [46, 34, 27], trophy: [46, 35, 28], dirtbike: [48, 36, 29], suv: [48, 37, 30], tractor: [64, 51, 43], tele: [66, 53, 45], bike: [64, 52, 44], scooter: [78, 64, 54], dozer: [160, 130, 112] },
  air: { racer: [40, 27, 20], drone: [40, 30, 23], flyer: [42, 30, 23], spray: [56, 43, 35], gyro: [130, 90, 62] },
};

export const starsFor = (goals, v, low) => v == null || !Number.isFinite(v) ? 0 : goals.reduce((n, g) => n + (low ? v <= g : v >= g), 0);
// The next star up from a score, or nothing if there isn't one.
export const nextStar = (goals, v, low) => { const n = starsFor(goals, v, low); return n < 3 ? { star: n + 1, at: goals[n] } : null; };

/* ---------- the ranks: a star for every star, and one for everything ticked off the list ---------- */
export const RANKS = [[0, 'Blow-in'], [3, 'Rouseabout'], [9, 'Station hand'], [18, 'Ringer'], [30, 'Leading hand'], [45, 'Overseer'], [64, 'Boss of the yard'], [88, 'Local legend']];
export function rankFor(stars) {
  let i = 0; while (i < RANKS.length - 1 && stars >= RANKS[i + 1][0]) i++;
  const up = RANKS[i + 1] || null;
  return { i, name: RANKS[i][1], at: RANKS[i][0], next: up && { at: up[0], name: up[1] } };
}

/* ---------- the list: things worth trying, that tick themselves off as you do them ----------
   first: what somebody new is walked through, in order.  go: where "Show me" takes the blue line. */
export const LIST = [
  { id: 'wheels', name: 'Get behind the wheel', hint: 'The BMW’s out the front of the dongas. Walk up to it and tap its name.', first: 'Hop in the BMW', go: 'bmw' },
  { id: 'slide', name: 'Get it sideways for two seconds', hint: 'On the dirt: turn in, then plenty of gas. A dab of handbrake helps.', first: 'Get it sideways for 2 seconds' },
  { id: 'game', name: 'Have a go at a game', hint: 'Any of them. They’re behind the star up the top, or look for the signs round the yard.', first: 'Have a go at a game', go: 'cans' },
  { id: 'fly', name: 'Get off the ground', hint: 'The paraglider’s the easy one. Push up and hold it.', first: 'Take the paraglider up', go: 'para' },
  { id: 'flat', name: 'Flatten a car', hint: 'The monster truck’s out the back of Matt’s shed.', first: 'Flatten something in the monster truck', go: 'monster' },
  { id: 'warren', name: 'Drive into Warren', hint: 'Out the gate and follow the road. It’s about five kilometres.', first: 'Drive into Warren', go: 'warren' },
  { id: 'talk', name: 'Have a yarn with somebody', hint: 'Madman, Dima, Matt, Angus, or anyone in Warren. Walk up and hit Talk.', go: 'people' },
  { id: 'ring', name: 'Get something delivered', hint: 'Tap the phone up the top and pick anything you like. Simon’ll bring it to you.' },
  { id: 'gun', name: 'Get yourself armed', hint: 'The gun locker’s next to the diesel tank. Or grab something that’s glowing.', go: 'locker' },
  { id: 'roof', name: 'Grab the gear off a roof', hint: 'There are four up there, glowing. The paraglider will get you up.', go: 'roof' },
  { id: 'air2', name: 'Two seconds in the air', hint: 'The big ramp at the FMX park, flat out, in just about anything.', go: 'ramp' },
  { id: 'back', name: 'Land a backflip', hint: 'Dirt bike, big ramp, tap BACKFLIP on the way up.', go: 'dirtbike' },
  { id: 'fast', name: 'Do 160', hint: 'The road to Warren’s long and straight.' },
  { id: 'dig', name: 'Have a go in the excavator', hint: 'In the machinery shed. The levers take some getting used to.', go: 'exc' },
  { id: 'hook', name: 'Hook something up behind the tractor', hint: 'Back up to one of the implements by the shed.', go: 'tractor' },
  { id: 'cotton', name: 'Pick some cotton', hint: 'The big green picker, in the paddock past the sheds.', go: 'picker' },
  { id: 'silo', name: 'Climb a silo', hint: 'There’s a ladder up each of them. Watch the drop.', go: 'silo' },
  { id: 'steam', name: 'Sit in the sauna', hint: 'Light the stove and take a bench. Dima might join you.', go: 'sauna' },
  { id: 'tub', name: 'Jump in the cold tub', hint: 'Out the front of the sauna. It’s as cold as it looks.', go: 'sauna' },
  { id: 'dance', name: 'Bust a move', hint: 'The smiley up the top. Dazza’s better than you’d think.' },
  { id: 'house', name: 'Find the old homestead', hint: 'In the scrub north of the yard.', go: 'house' },
  { id: 'boom', name: 'Blow something up', hint: 'The gun locker’s a start. Stand back.' },
  { id: 'fix', name: 'Fix a wreck', hint: 'Walk up to it and get to work.' },
  { id: 'mad', name: 'Get on Madman’s bad side', hint: 'Lay a finger on his ute.', go: 'ute' },
  { id: 'lost', name: 'Lose the cops', hint: 'They’re in Warren. They don’t like skids.' },
  { id: 'night', name: 'See the yard at night', hint: 'Tap the clock up the top.' },
  { id: 'music', name: 'Put some music on', hint: 'The BMW’s radio, or the stereo in the rec room.' },
  { id: 'six', name: 'Hit a six', hint: 'Backyard cricket. Get right under one.', go: 'cricket' },
  { id: 'fish3', name: 'Catch three kinds of fish', hint: 'Yellowbelly, catfish, cod. The boot doesn’t count.', go: 'fish' },
  { id: 'five', name: 'Have a go at five different games', hint: 'They’re all on the board.' },
  { id: 'mate', name: 'Play with a mate', hint: 'Menu, then Play with a mate. Send them the code.' },
];
export const FIRST = LIST.filter(t => t.first);

/* ---------- today's go: the same one for everybody, worked out from the date ----------
   Miss a day and nothing happens. Do it and it's a star. */
const DARES = [
  ['skid', 0, .8], ['send', 0, 1.3], ['cans', 0, 1.6], ['cricket', 0, 1.2], ['land', 1, 1.4], ['crush', 0, 1.2], ['fish', 0, 2], ['loop', 1, 1], ['fmx', 0, 1.6], ['skid', 1, .8], ['cans', 1, .9], ['cricket', 1, .7], ['send', 1, .9], ['land', 1, .8], ['shed', 0, .9],
];
export const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const DAY_CAR = { ground: ['bmw', 'buggy', 'trophy', 'suv', 'dirtbike'], air: ['drone', 'racer', 'flyer'] };
export function todays(key = dayKey()) {
  const [y, m, d] = key.split('-').map(Number), n = Math.round(Date.UTC(y, m - 1, d) / 864e5);
  const [id, star, k] = DARES[n % DARES.length], act = ACT[id];
  if (act.laps) { const cars = DAY_CAR[act.laps], car = cars[Math.floor(n / DARES.length) % cars.length]; return { key, id, car, at: Math.round(LAP_STARS[act.laps][car][star] * k), low: true }; }
  const raw = act.goals[star] * k, step = raw >= 1000 ? 100 : raw >= 100 ? 10 : raw >= 20 ? 5 : raw >= 5 ? 1 : .5;
  return { key, id, car: '', at: Math.round(raw / step) * step, low: !!act.low };
}
export const beatsDay = (t, id, v, car) => t.id === id && (!t.car || t.car === car) && (t.low ? v <= t.at : v >= t.at);

/* ---------- what's in the water ----------
   kg: the lightest and the heaviest. Big ones are rare. pull: how hard it fights for its weight. often: how often you'd hook one.
   deep: how far out it lives, 0 by the bank to 1 in the middle. */
export const FISH = [
  { id: 'carp', name: 'Carp', kg: [.6, 7], pull: .8, often: 30, deep: .4, note: 'A pest. It’s not going back.' },
  { id: 'yellow', name: 'Yellowbelly', kg: [.5, 6], pull: 1, often: 24, deep: .55, note: 'Good eating, that.' },
  { id: 'cat', name: 'Eel-tailed catfish', kg: [.4, 4], pull: .9, often: 14, deep: .3, note: 'Mind the spines.' },
  { id: 'silver', name: 'Silver perch', kg: [.3, 3], pull: 1.1, often: 9, deep: .6, note: 'You don’t see many of them. Back it goes.' },
  { id: 'cod', name: 'Murray cod', kg: [2, 38], pull: 1.25, often: 9, deep: .9, note: 'That’s what you come for.' },
  { id: 'yabby', name: 'Yabby', kg: [.05, .2], pull: .1, often: 7, deep: .1, note: 'Bait, or lunch.' },
  { id: 'boot', name: 'A boot', kg: [.7, 1.1], pull: .25, often: 4, deep: .2, junk: true, note: 'Size eleven. Just the one.' },
  { id: 'spanner', name: 'One of Matt’s spanners', kg: [.4, .5], pull: .1, often: 2, deep: .15, junk: true, note: 'He’s been looking for that.' },
  { id: 'gnome', name: 'A garden gnome', kg: [1.5, 1.6], pull: .1, often: 1, deep: .5, junk: true, note: 'No idea.' },
];
export const FISHES = Object.fromEntries(FISH.map(f => [f.id, f]));

/* ---------- what's kept ----------
   Best scores, what they were done in, how many goes, what's ticked off, the days done, the fish and the split times. load gives
   back what was saved (or nothing), save keeps it. Anything odd in there is dropped, not trusted. */
const obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
const nums = (o, ok = () => true) => Object.fromEntries(Object.entries(obj(o)).filter(([k, v]) => Number.isFinite(v) && ok(k)));
export class FunBook {
  constructor(load, save) {
    let m; try { m = obj(load()); } catch { m = {}; }
    this.save = save;
    this.m = { best: nums(m.best, k => ACT[k]), car: obj(m.car), goes: nums(m.goes, k => ACT[k]), did: nums(m.did, k => LIST.some(t => t.id === k)), days: nums(m.days),
      fish: Object.fromEntries(Object.entries(obj(m.fish)).filter(([k, v]) => FISHES[k] && Array.isArray(v) && v.every(Number.isFinite))),
      split: Object.fromEntries(Object.entries(obj(m.split)).filter(([, v]) => Array.isArray(v) && v.every(Number.isFinite))),
      first: Number.isFinite(m.first) ? m.first : 0, hush: obj(m.hush), rank: Number.isFinite(m.rank) ? m.rank : 0, met: !!m.met };
  }
  keep() { try { this.save(this.m); } catch { /* storage full or blocked: it's only scores */ } }
  // Somebody's finished a go. Says what it was worth and what's next.
  add(id, v, car = '') {
    const a = ACT[id], was = this.m.best[id], had = was != null, better = !had || (a.low ? v < was : v > was);
    this.m.goes[id] = (this.m.goes[id] || 0) + 1; if (v == null) { this.keep(); return { first: false, best: false, was: had ? was : null, now: was ?? null, up: 0 }; }      // (a go that came to nothing)
    if (better) { this.m.best[id] = v; if (car) this.m.car[id] = car; }
    const out = { first: !had, best: better, was: had ? was : null, now: this.m.best[id] };
    if (a.goals) { out.stars = starsFor(a.goals, v, a.low); out.had = starsFor(a.goals, was, a.low); out.up = Math.max(0, starsFor(a.goals, this.m.best[id], a.low) - out.had); out.next = nextStar(a.goals, this.m.best[id], a.low); }
    this.keep(); return out;
  }
  tick(id) { if (this.m.did[id] || !LIST.some(t => t.id === id)) return false; this.m.did[id] = Date.now(); this.keep(); return true; }
  day(t, id, v, car) { if (this.m.days[t.key] || !beatsDay(t, id, v, car)) return false; this.m.days[t.key] = 1; this.keep(); return true; }
  // A fish in the esky. Says whether it's a new kind, and whether it's your biggest of them.
  land(f, kg) { const e = this.m.fish[f.id], out = { fresh: !e, big: !e || kg > e[1] }; this.m.fish[f.id] = [(e ? e[0] : 0) + 1, Math.max(kg, e ? e[1] : 0)]; this.keep(); return out; }
  get kinds() { return Object.keys(this.m.fish).filter(k => !FISHES[k].junk).length; }
  get played() { return Object.keys(this.m.goes).filter(k => ACT[k].kind === 'game').length; }
  get days() { return Object.keys(this.m.days).length; }
}

// All your stars: each game and job's, one for everything ticked off and one for every day's go. stars: id -> 0 to 3. story: how many you've got from that.
export function tally(stars, book, story = 0) {
  const got = ACTS.reduce((n, a) => n + Math.min(3, stars[a.id] || 0), 0), ticks = Object.keys(book.m.did).length;
  return { got, of: ACTS.length * 3, ticks, list: LIST.length, days: book.days, story, all: got + ticks + book.days + story };
}

/* ---------- something to have a go at next ----------
   Somewhere you haven't been before somewhere you have, then wherever the next star's closest. not: what you've just done. */
export function suggest(book, stars, not = '', roll = Math.random()) {
  const games = ACTS.filter(a => a.kind === 'game' && a.id !== not), fresh = games.filter(a => !book.m.goes[a.id] && !(stars[a.id] > 0));
  if (fresh.length) return fresh[Math.min(fresh.length - 1, Math.floor(roll * Math.min(3, fresh.length)))];
  const open = games.filter(a => (stars[a.id] || 0) < 3); const L = open.length ? open : games;
  return L[Math.min(L.length - 1, Math.floor(roll * L.length))];
}

/* ---------- the ghost: where you were, five times a second, on your best lap ----------
   Each step is six whole numbers: x, y and z in cm and the three angles in milliradians, kept as the difference from the step
   before, so a lap packs down to a few kilobytes of text. */
export const GHOST_STEP = .2;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function packGhost(rows) {
  if (!rows.length) return ''; const q = rows.map(r => [Math.round(r[0] * 100), Math.round(r[1] * 100), Math.round(r[2] * 100), r[3], r[4] || 0, r[5] || 0]), a = new Int16Array((q.length - 1) * 6);
  const ang = q[0].slice(3).map(v => Math.round(wrap(v) * 1000)), first = [...q[0].slice(0, 3), ...ang];
  for (let i = 1, o = 0; i < q.length; i++) for (let k = 0; k < 6; k++) { let d; if (k < 3) d = q[i][k] - q[i - 1][k]; else { d = Math.round(wrap(q[i][k] - ang[k - 3] / 1000) * 1000); ang[k - 3] += d; } if (k < 3 && Math.abs(d) > 32000) return ''; a[o++] = d; }
  let s = ''; const b = new Uint8Array(a.buffer); for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return first.join(',') + ';' + btoa(s);
}
export function readGhost(text) {
  try {
    const [head, body] = String(text).split(';'), at = head.split(',').map(Number); if (at.length !== 6 || !at.every(Number.isFinite)) return null;
    const s = atob(body || ''), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    if (b.length % 12) return null; const a = new Int16Array(b.buffer), rows = [at.map((v, k) => v / (k < 3 ? 100 : 1000))];
    for (let o = 0; o < a.length; o += 6) { for (let k = 0; k < 6; k++) at[k] += a[o + k]; rows.push(at.map((v, k) => v / (k < 3 ? 100 : 1000))); }
    return rows;
  } catch { return null; }
}
// Where the ghost is t seconds in, smoothly between the steps. Past the end it's nowhere.
export function ghostAt(rows, t, out = []) {
  const u = t / GHOST_STEP, i = Math.floor(u), n = rows.length; if (t < 0 || i >= n - 1) return null;
  const f = u - i, a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(n - 1, i + 2)];
  for (let k = 0; k < 6; k++) out[k] = .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f);
  return out;
}

/* ---------- a game sign, a map dot and the board's little pictures ---------- */
export const ICONS = {
  skid: 'M4 21c5-3 0-7 5-11s1-6 5-7M10 21c5-3 0-7 5-11s1-6 5-7', loop: 'M12 7v6l4 2M9 2h6M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', ring: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8 12h8m-3-3 3 3-3 3',
  send: 'M2 20h9c4 0 6-3 7-8M13 4c4-2 7 0 7 4m0 0-3-2m3 2 2-3', flip: 'M20 13A8 8 0 1 1 12 4h8m-4-3 4 3-4 4', can: 'M7 5v14c0 3 10 3 10 0V5M7 5c0 3 10 3 10 0M7 5c0-3 10-3 10 0M7 12c0 3 10 3 10 0',
  bat: 'M14 2l3 3-3 3 1 2-8 10-4-4L13 8l1 2M20 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z', fish: 'M2 12c5-8 12-7 16 0-4 7-11 8-16 0Zm16 0 4-4v8zM7 11h.1M11 9q2 3 0 6', target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 1v5m0 12v5M1 12h5m12 0h5',
  crush: 'M3 17h18v3H3zM5 17l2-3h9l3 3M12 2v8m-4-3 4 4 4-4', dart: 'M11 13 21 3m-5 1v4h4M14 5a9 9 0 1 0 5 5M11 9a4 4 0 1 0 4 4', jerry: 'M5 7h11l3 3v11H5zM8 7V3h7v4M8 11l8 7m0-7-8 7', pie: 'M2 11h20l-3 8H5zM4 11c0-9 16-9 16 0M9 7l1 2m4-2-1 2',
  smoke: 'M8 21a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM8 17a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM14 20h3a3 3 0 0 0 1-6 4 4 0 0 0-3-6 5 5 0 0 0-8-2', flag: 'M5 22V3h15v11H5M10 3v11m5-11v11M5 8h15', siren: 'M5 20h14M7 20v-7a5 5 0 0 1 10 0v7M12 2v3M3 6l2 2m16-2-2 2M1 13h2m18 0h2',
  rocket: 'M12 2c5 4 5 9 4 14H8C7 11 7 6 12 2ZM8 12l-4 5v3l4-3m8-5 4 5v3l-4-3M10 20v2m4-2v2M12 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z', spanner: 'M14 7a5 5 0 0 0 7 5l-3 3L9 22a2 2 0 0 1-4-4l8-8a5 5 0 0 1 5-7l-3 3z', spray: 'M4 5h16M6 5v3m12-3v3M9 5h6v6H9zM8 15l-1 6m5-6v6m4-6 1 6',
  drum: 'M5 5v14c0 3 14 3 14 0V5M5 5c0 3 14 3 14 0S5 2 5 5m0 7c0 3 14 3 14 0', pig: 'M12 20a8 7 0 1 0 0-14 8 7 0 0 0 0 14ZM12 17a4 3 0 1 0 0-6 4 3 0 0 0 0 6ZM11 14h.1m1.9 0h.1M5 8 4 3l4 3m11 2 1-5-4 3', steam: 'M6 20h12M7 16c-3-4 3-5 0-10m5 10c-3-4 3-5 0-10m5 10c-3-4 3-5 0-10',
  bar: 'M6 12h12M4 7v10M7 5v14M17 5v14M20 7v10M1 12h3m16 0h3', truck: 'M1 5h12v12H1zM13 9h5l4 4v4h-9M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z', star: 'M12 2l3 7h7l-5.500 4.500 2 7.500-6.500-4.500L5.500 21l2-7.500L2 9h7z', dice: 'M4 4h16v16H4zM8 8h.1m7.9 8h.1M16 8h.1M8 16h.1M12 12h.1', tick: 'm5 12 5 5L20 7',
  phone: 'M5 3h4l2 5-2.5 1.5a12 12 0 0 0 6 6L16 13l5 2v4c0 1-1 2-2 2C10 21 3 13 3 5c0-1 1-2 2-2Z', lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4M12 15v2', clap: 'M4 10h16v10H4zM4 10 3 6l16-4 1 4zM8 9l-1-4m6 2.5-1-4m6 2-1-4',
};

// Which stars a lap's worth, and the next one up.
export const lapStars = (course, car, s) => starsFor(LAP_STARS[course][car], s, true);
export const lapNext = (course, car, s) => nextStar(LAP_STARS[course][car], s, true);
// The best you've done on a course, in stars, over everything you've driven round it. best: 'ground_bmw' -> seconds.
export const courseStars = (course, best) => Math.max(0, ...COURSES[course].who.map(car => { const s = best[course + '_' + car]; return s ? lapStars(course, car, s) : 0; }));
