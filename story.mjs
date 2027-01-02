// The story: the missions there are, what's kept of the ones you've done, and what runs one. Nothing in here touches the page or the
// 3D view, so tools/check-story.mjs can run it all. What happens in each mission is in story-acts.mjs, which is only fetched when you
// start one; THE STORY in index.html does what they ask for.

export const CHAPTER = { n: 1, name: 'While the Boss Is Away' };

/* A mission's worth a star for getting through it and one for each of its extras.
     letter   on the map, and on the marker you walk or drive into
     at       where that is: ['yard', x, z] in the world, or ['town', u, v] along Dubbo Street and Burton Street (see townPoint)
     ring     who lets you know about it, and what they say */
export const MISSIONS = [
  { id: 'piece', name: 'In One Piece', letter: 'B', at: ['yard', 188.6, 45.4], who: 'the Boss', line: 'The Boss has left you in charge, and somebody’s in the diesel.',
    extra: ['Get four cans of diesel back', 'Stop them before the bitumen'], ring: ['boss', 'Dazza! It’s the Boss. Pick up, I’m paying by the minute out here!'] },
  { id: 'cake', name: 'Piece of Cake', letter: 'S', at: ['town', 80.4, 7.6], who: 'Shaz', line: 'Run a wedding cake out to the bloke in the white suit. Slowly.',
    extra: ['Three storeys or more still standing', 'A minute to spare'], ring: ['shaz', 'Dazza, love? It’s Shaz at the bakery. I know who’s after your farm. Come and see me, and bring a ute.'] },
  { id: 'night', name: 'Night Shift', letter: 'N', at: ['yard', 62, 349], who: 'Madman', line: 'Pigs in the wheat, and a gun on the back of the ute. What could go wrong?',
    extra: ['Save three quarters of the wheat', 'Get eight of them in the head'], ring: ['madman', 'Dazza. We’re on night shift. There’s pigs in the wheat. I’ve got the esky.'] },
  { id: 'eye', name: 'Bird’s Eye', letter: 'A', at: ['yard', 195.6, 344.6], who: 'Madman and Angus', line: 'Crispin’s having investors over for lunch. Angus has half a tank left.',
    extra: ['Not one golf ball hits the drone', 'Don’t run out of pig shit'], ring: ['madman', 'Dazza. Get over to Angus. We’re gonna have a look over White Suit’s fence.'] },
  { id: 'royal', name: 'Happy Hour', letter: 'M', at: ['town', 104, 9], who: 'Merv', line: 'Six blokes called Steve want to turn the Royal into a juice bar.',
    extra: ['Stay on your feet', 'Drop three of them yourself'], ring: ['merv', 'Dazza? It’s Merv. There’s six blokes in the Royal and they’re all called Steve. You’d better bring your big mate.'] },
  { id: 'brew', name: 'Home Brew', letter: 'D', at: ['yard', 187.4, 47.4], who: 'Dima', line: 'Dima’s made his grandmother’s mushroom soup. One bowl each, he said.',
    extra: ['Catch 20 pies on the way', 'Don’t let the giant hit you'], ring: ['dima', 'Dazza. Is Dima. I make soup. Bring Madman. Bring spoon.'] },
  { id: 'valet', name: 'Valet Parking', letter: 'M', at: ['yard', 160, 50.5], who: 'Madman', line: 'They’ve taken his ute. Nobody say anything.',
    extra: ['Flatten every golf buggy', 'Keep the monster truck over half health'], ring: ['madman', 'Dazza. Come to the dongas. They took me ute.'] },
  { id: 'launch', name: 'Launch Day', letter: 'R', at: ['yard', 150, 44], who: 'Robbo', line: 'Crispin’s come for the farm, and he’s starting with the dunny.',
    extra: ['Not a scratch on the dunny', 'Hit the ball first go'], ring: ['robbo', 'Dazza! White Suit just went past the roundabout with a whole convoy! They’re all called Steve and they’re headed for your joint!'] },
];
export const MISSION = Object.fromEntries(MISSIONS.map(m => [m.id, m]));

// Who's who, for the subtitles. The colour's their name's.
export const CAST = {
  boss: ['The Boss', '#ffd166'], dazza: ['Dazza', '#8fd3ff'], madman: ['Madman', '#ff9d5c'], matt: ['Matt', '#9be28a'], angus: ['Angus', '#7fe0cf'], dima: ['Dima', '#e6a3ff'],
  shaz: ['Shaz', '#ffb3c7'], merv: ['Merv', '#d9c7a0'], robbo: ['Robbo', '#ffe27a'], jaxon: ['Jaxon', '#ff8f8f'], brayden: ['Brayden', '#ffc0a8'], reid: ['Sgt Reid', '#9fc2ff'], nguyen: ['Const. Nguyen', '#9fc2ff'],
  simon: ['Simon', '#d9f26b'], crispin: ['Crispin', '#ffffff'], bigsteve: ['Big Steve', '#c9ced2'], lilsteve: ['Little Steve', '#c9ced2'], steve: ['Steve', '#c9ced2'], mummy: ['Mummy', '#ffffff'],
  prudence: ['Prudence', '#d9c6ff'], barnaby: ['Barnaby', '#f6e08a'],
  pig: ['The pig', '#ffb3a8'], boar: ['Pig with a gun', '#ff8f8f'], moon: ['The moon', '#e6d9ff'], giant: ['Really big Steve', '#c9ced2'], grounds: ['Steve from Grounds', '#c9ced2'],
};

/* ---------- what's kept ---------- */
export class Book {
  // load gives back whatever was saved last time, keep saves it
  constructor(load, keep) {
    const m = load() || {}, done = {}; for (const { id } of MISSIONS) { const d = m.done?.[id]; if (d) done[id] = { n: d.n | 0 || 1, x: d.x & 3 }; }
    this.m = { done, owe: Math.max(0, +m.owe || 0), rung: typeof m.rung === 'string' ? m.rung : '' }; this.save = () => keep(this.m);
  }
  // Stars for a mission: one for getting to the end, and whichever extras you've ever managed
  stars(id) { const d = this.m.done[id]; return d ? 1 + (d.x & 1) + (d.x >> 1 & 1) : 0; }
  get all() { return MISSIONS.reduce((n, m) => n + this.stars(m.id), 0); }
  // The one you're up to, or null when you've been right through
  get next() { return MISSIONS.find(m => !this.m.done[m.id]) || null; }
  // you've done the one before it, or it, or anything after it (there might be a new one in the middle since you were last here)
  open(id) { const i = MISSIONS.findIndex(m => m.id === id); return i === 0 || i > 0 && MISSIONS.slice(i - 1).some(m => !!this.m.done[m.id]); }
  // extras: [did the first, did the second]. bill: what you've broken, in dollars. True if it's the first time you've done it
  pass(id, extras, bill = 0) {
    const d = this.m.done[id], x = (extras[0] ? 1 : 0) | (extras[1] ? 2 : 0); this.m.done[id] = { n: (d?.n || 0) + 1, x: (d?.x || 0) | x }; this.m.owe += Math.max(0, Math.round(bill)); this.save(); return !d;
  }
}

/* ---------- running one ----------
   A mission's a list of stages, and each stage is a generator. What it yields is what it's waiting for: a number of seconds, a function
   that comes back with something once it's happened (that's what the yield gives you), or nothing, for the next step. A stage that's
   given fresh = true has to set everything up for itself: that's where you start again from after a fail. */
export class Thread {
  constructor(gen) { this.gen = gen; this.wait = 0; this.till = null; this.done = false; this.v = undefined; }
  step(dt) {
    if (this.done) return true;
    if (this.wait > 0) { this.wait -= dt; if (this.wait > 0) return false; this.wait = 0; }
    if (this.till) { const v = this.till(dt); if (!v) return false; this.till = null; this.v = v; }
    for (let n = 0; n < 500; n++) {
      const r = this.gen.next(this.v); this.v = undefined; if (r.done) return this.done = true; const w = r.value;
      if (typeof w === 'number') { if (w > 0) { this.wait = w; return false; } } else if (typeof w === 'function') { const v = w(0); if (!v) { this.till = w; return false; } this.v = v; } else return false;
    }
    throw new Error('a stage that never waits for anything');
  }
  stop() { if (!this.done) { this.done = true; this.gen.return?.(); } }
}
export class Run {
  constructor(G, stages, from = 0) { this.G = G; this.stages = stages; this.i = Math.max(0, Math.min(stages.length - 1, from)); this.state = 'go'; this.why = ''; this.t = 0; this.go(true); }
  go(fresh) { this.side = []; this.main = new Thread(this.stages[this.i](this.G, fresh)); }
  // Something that goes on alongside, till the stage is over
  also(gen) { const t = new Thread(gen); this.side.push(t); return t; }
  step(dt) {
    if (this.state !== 'go') return this.state; this.t += dt;
    for (const t of [...this.side]) { t.step(dt); if (this.state !== 'go') return this.state; }
    this.side = this.side.filter(t => !t.done);
    if (this.main.step(dt) && this.state === 'go') { this.halt(); if (++this.i >= this.stages.length) { this.i--; this.state = 'passed'; } else this.go(false); }
    return this.state;
  }
  halt() { for (const t of this.side) t.stop(); this.side = []; }
  fail(why) { if (this.state !== 'go') return; this.state = 'failed'; this.why = why; }
  // Everything let go of, whatever it was in the middle of
  stop() { this.halt(); this.main.stop(); if (this.state === 'go') this.state = 'off'; }
}

/* ---------- lines and scenes ---------- */
// Every line there is, by who says it. They're all written down where story-acts.mjs starts, so once that's loaded this is the lot,
// and the voices are made from it (see tools/voices).
export const LINES = {};
export function say(who, text, o = {}) { if (!CAST[who]) throw new Error('who’s ' + who + '?'); (LINES[who] ||= new Set()).add(text); return { who, text, ...o }; }
export const voice = who => (text, o) => say(who, text, o);
export const shot = (kind, ...args) => ({ shot: kind, args });
// Where this is, written up in the corner for a few seconds. Every scene says so when it opens, and when it goes somewhere else
export const place = (name, what) => ({ place: [name, what] });
// Something that has to happen whether you watch the scene or skip it
export const must = fn => Object.assign(G => fn(G), { must: true });
// How long somebody takes to read it, or to say it if there's no recording
export const readSecs = text => Math.max(1.5, Math.min(7, .7 + text.length * .058));

/* Plays a scene. Each bit of it is a line, a camera shot (which stays till the next one), a number of seconds, or something to do,
   which can be a generator itself. Skipping goes straight past everything but the bits that must happen. */
export function* play(G, list) { G.sceneOn(list); if (G.warm) { yield* G.warm(); G.open(); } yield* bits(G, list); G.sceneOff(); }      // (warm: if it's starting in the dark, see syPeek in index.html)
// Dazza gets a say: up to three things he could say, and what comes of each. Think about it for too long and it's the first one
export const pick = (opts, secs = 9) => ({ pick: Object.entries(opts).map(([k, then]) => [say('dazza', k), then]), secs });
function* picked(G, { pick: P, secs }) {
  const got = G.pick(P.map(([l]) => l.text)); let left = secs, i = null; try { yield dt => G.skipped() || (i = got()) != null || (left -= dt) <= 0; } finally { G.pick(null); }
  if (!G.skipped()) yield* bits(G, [P[i ?? 0][0], ...P[i ?? 0][1]]);
}
function* bits(G, list) {
  for (const b of list) {
    const off = G.skipped(); if (off && !b.must) continue;
    if (typeof b === 'function') { const g = b(G); if (g && typeof g.next === 'function') yield* g; }
    else if (typeof b === 'number') { let left = b; yield dt => G.skipped() || (left -= dt) <= 0; }
    else if (b.shot) { b.seen = true; G.shot(b.shot, ...b.args); } else if (b.place) G.place(...b.place); else if (b.pick) yield* picked(G, b);
    else { G.line(b.who, b.text, b); if (!b.over) { yield () => G.skipped() || !G.talking(); if (b.gap) { let left = b.gap; yield dt => G.skipped() || (left -= dt) <= 0; } } }
  }
}
// Things to say along the way, one after the other, whenever nobody else is talking
export function* chat(G, lines, first = 2, gap = 5) { yield first; for (const l of lines) { yield () => !G.talking(); G.line(l.who, l.text, l); yield () => !G.talking(); yield l.gap ?? gap; } }
// A handful of lines for the same sort of moment. Next one each time, and not so often that it gets on your nerves.
export class Quips {
  constructor(lines, every = 6) { this.lines = lines; this.every = every; this.i = 0; this.at = -1e9; }
  say(G, now, force) { if (!force && (now - this.at < this.every || G.talking())) return false; this.at = now; const l = this.lines[this.i++ % this.lines.length]; G.line(l.who, l.text, l); return true; }
}
export const money = n => '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, ',');
