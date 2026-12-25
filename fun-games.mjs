// The rules of the cricket, the fishing and the tin cans, on their own: what a hit's worth, who's out, what's on the line. Nothing
// in here touches the page or the 3D view, so tools/check-fun.mjs can play thousands of them. The game (THINGS TO DO in index.html)
// draws what they say. Each step hands back what's just happened, as a list of [what, details].
import { FISH } from './fun.mjs?v=1';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ================================ backyard cricket ================================
   Places are metres from the stumps: a towards the bowler, y up, b to the leg side. */
export const PITCH = { far: 17, high: 1.75, bat: 1.2, rope: 27, bin: .36, swing: .12 };
// Who's fielding, in the order they get put out. r and h: how far round and how high they'll reach.
export const FIELD = [
  { id: 'drum', a: 14, b: -9, r: 1.5, h: 2 }, { id: 'esky', a: 9.5, b: 12, r: 1.4, h: 1.7 }, { id: 'chair', a: 23, b: 2.5, r: 1.6, h: 2.1 }, { id: 'bin', a: -2.2, b: -2.4, r: 1.1, h: 2 },
  { id: 'drum', a: 20, b: 12, r: 1.6, h: 2.1 }, { id: 'chair', a: 8, b: -15, r: 1.6, h: 2.1 }, { id: 'esky', a: 18.5, b: -4.5, r: 1.5, h: 1.8 }, { id: 'bin', a: 14, b: 7, r: 1.4, h: 2 },
  { id: 'drum', a: 20, b: -14, r: 1.7, h: 2.1 }, { id: 'chair', a: 3.5, b: 17, r: 1.7, h: 2.1 }, { id: 'bin', a: 25, b: -6, r: 1.6, h: 2.1 },
];
const MORE_AT = [0, 0, 0, 0, 0, 12, 25, 38, 50, 65, 80];

/* What comes off the bat, from how early or late it was, whether you went for it on the side the ball was, and how fast it came.
     off  seconds early (-) or late (+).  shot, line: -1 off side, 0 straight, 1 leg side.  pace: the ball, m/s
   ang: 0 is back past the bowler, + is the leg side. up: how far off the ground it goes, in radians. sweet: 0 to 1. */
export function batOn(off, shot, line, pace) {
  const wrong = Math.abs(shot - line), win = (wrong === 0 ? .12 : wrong === 1 ? .088 : .055) * Math.min(1.2, 20 / pace), miss = win * 1.75, a = Math.abs(off);
  if (a > miss) return { kind: 'miss' };
  const pull = -off / miss * .6, sweet = Math.max(0, 1 - a / win);                      // early drags it round to leg, late slices it to the off
  if (a > win) { const thin = (a - win) / (miss - win); return { kind: 'edge', ang: off > 0 ? -2.75 + thin * .5 : 1.5 + thin * .5, up: .28 + .35 * thin, speed: 9 + pace * .22, sweet: 0 }; }
  // caught clean it goes up and over; not quite and it's along the ground; a bit off and it's a chip to somebody; badly off and it dribbles
  const speed = (10 + pace * .22 + 16 * sweet) * (wrong === 0 ? 1 : wrong === 1 ? .84 : .66);
  return { kind: 'hit', ang: shot * .93 + pull, up: sweet > .8 && !wrong ? .52 : sweet > .56 ? .1 : sweet > .3 ? .38 : .03, speed, sweet };
}
// far: how far it got before it stopped or somebody had it.
export const runsFor = far => far > PITCH.rope * .72 ? 3 : far > PITCH.rope * .5 ? 2 : far > PITCH.rope * .22 ? 1 : 0;

export class Cricket {
  constructor(rand = Math.random) { Object.assign(this, { rand, runs: 0, balls: 0, fours: 0, sixes: 0, st: 'wait', t: 1.4, field: FIELD.slice(0, 5), pos: [PITCH.far, PITCH.high, 0], vel: [0, 0, 0], D: null, hit: null, out: '', far: 0, shot: null, swungAt: -9, row: 0 }); }
  get pace() { return Math.min(27, 14.5 + this.runs * .11 + this.balls * .06); }
  // The next ball, worked out before it's bowled, so the machine can tip and light up for it.
  plan() {
    const r = this.rand(), quick = this.balls > 3 && this.rand() < .2, pace = this.pace * (quick ? 1.24 : .92 + this.rand() * .16), line = r < .44 ? 0 : r < .72 ? 1 : -1;
    const ab = 4 + this.rand() * 3.2, t1 = (PITCH.far - ab) / pace, t2 = (ab - PITCH.bat) / (pace * .82);
    this.D = { pace, line, quick, ab, t1, at: t1 + t2, b: line * .62, high: .55 + this.rand() * .35 };
  }
  // Where the ball is, t seconds after it's left the machine.
  flight(t) {
    const { ab, t1, at, b, high } = this.D, leg = (y0, y1, T, s) => y0 + (y1 - y0) * s / T + 4.9 * s * (T - s);
    if (t < t1) { const k = t / t1; return [PITCH.far + (ab - PITCH.far) * k, leg(PITCH.high, .04, t1, t), b * .6 * k]; }
    const s = t - t1, T = at - t1, k = s / T; return [ab + (PITCH.bat - ab) * k, Math.max(.04, leg(.04, high, T, s)), b * (.6 + .4 * k)];
  }
  // They've gone for it: -1 off side, 0 straight, 1 leg side. One swing a ball.
  swing(shot) { if (this.st !== 'fly' || this.shot !== null) return false; this.shot = shot; this.off = this.t + PITCH.swing - this.D.at; this.swungAt = this.t; return true; }
  step(dt) {
    const ev = []; this.t += this.st === 'wait' || this.st === 'wind' || this.st === 'dead' ? -dt : dt;
    if (this.st === 'wait') { if (this.t <= 0) { this.plan(); this.st = 'wind'; this.t = .85; this.shot = null; ev.push(['wind', this.D]); } }
    else if (this.st === 'wind') { if (this.t <= 0) { this.st = 'fly'; this.t = 0; this.balls++; this.bounced = false; ev.push(['bowl', this.D]); } }
    else if (this.st === 'fly') this.fly(ev);
    else if (this.st === 'hit') for (let n = Math.ceil(dt / .008), h = dt / n; n-- > 0 && this.st === 'hit';) this.roll(h, ev);
    else if (this.st === 'dead') { if (this.t <= 0 && !this.out) { this.st = 'wait'; this.t = .35; this.pos = [PITCH.far, PITCH.high, 0]; } }
    return ev;
  }
  fly(ev) {
    const D = this.D; this.pos = this.flight(Math.min(this.t, D.at)); if (!this.bounced && this.t >= D.t1) { this.bounced = true; ev.push(['bounce']); }
    const bat = this.shot === null ? null : batOn(this.off, this.shot, D.line, D.pace);
    if (bat && bat.kind !== 'miss' && this.t >= Math.max(D.at, this.swungAt + .05)) {
      const c = Math.cos(bat.up) * bat.speed; this.pos = this.flight(D.at); this.vel = [Math.cos(bat.ang) * c, Math.sin(bat.up) * bat.speed, Math.sin(bat.ang) * c]; this.hit = bat; this.st = 'hit'; this.t = 0; this.far = 0; this.landed = false; ev.push(['hit', bat]); return;
    }
    if (this.t < D.at) return; if (bat && bat.kind !== 'miss') return;
    // through to the stumps
    const s = this.t - D.at, v = D.pace * .8; this.pos = [PITCH.bat - v * s, Math.max(.06, D.high - 1.2 * s), D.b]; if (this.pos[0] > .1) return;
    if (D.line === 0) { if (this.balls === 1) { ev.push(['first']); this.done(0, ev, 'Can’t get out first ball'); } else this.gone('bowled', ev); }
    else this.done(0, ev, this.shot === null ? 'Left it' : 'Missed it');
  }
  roll(h, ev) {
    const p = this.pos, v = this.vel, sp = Math.hypot(...v), k = 1 - Math.min(.5, (this.landed ? .01 : .019) * sp * h); for (let i = 0; i < 3; i++) { v[i] *= k; p[i] += v[i] * h; } v[1] -= 9.8 * h;
    if (p[1] < .04) { p[1] = .04; if (!this.landed) { this.landed = true; ev.push(['land']); } if (v[1] < -1.4) { v[1] *= -.42; v[0] *= .78; v[2] *= .78; } else { v[1] = 0; const g = Math.hypot(v[0], v[2]), q = Math.max(0, g - 4.2 * h) / (g || 1); v[0] *= q; v[2] *= q; } }
    const far = this.far = Math.max(this.far, Math.hypot(p[0], p[2]));
    if (Math.hypot(p[0], p[2]) >= PITCH.rope) { const n = this.landed ? 4 : 6; if (n === 6) this.sixes++; else this.fours++; this.done(n, ev, n === 6 ? 'SIX!' : 'Four'); return; }
    for (const f of this.field) {
      const d = Math.hypot(p[0] - f.a, p[2] - f.b); if (d > f.r) continue;
      if (!this.landed && p[1] < f.h && p[1] > .25) { if (this.balls === 1) { ev.push(['first']); this.done(0, ev, 'Can’t get out first ball'); } else { this.by = f; this.gone('caught', ev); } return; }
      if (this.landed && p[1] < f.h * .6) { this.by = f; this.done(runsFor(far * .8), ev, ''); return; }
    }
    if (this.landed && Math.hypot(v[0], v[2]) < .8 && p[1] < .1 || this.t > 6) this.done(runsFor(far), ev, '');
  }
  done(n, ev, why) {
    this.runs += n; this.row = n ? 0 : this.row + 1; this.st = 'dead'; this.t = n >= 4 ? 1.35 : .8; ev.push(['runs', n, why]);
    const F = this.field.length; if (F < FIELD.length && this.runs >= MORE_AT[F]) { this.field = FIELD.slice(0, F + 1); ev.push(['more', FIELD[F]]); }
  }
  gone(how, ev) { this.out = how; this.st = 'dead'; this.t = 1.6; ev.push(['out', how, this.by]); }
}

/* ================================ fishing ================================
   Hold to throw it, further the later you let go. When the float goes right under, strike. Then hold to reel, and ease off when it
   runs, or the line goes. pull: how hard it's going, 0 to 1. line: how tight it is, 0 slack to 1 broken. */
export function hookUp(out, r1, r2) {
  const w = FISH.map(f => f.often * Math.exp(-(((f.deep - out) / .42) ** 2))), all = w.reduce((a, b) => a + b, 0);
  let r = r1 * all, f = FISH[0]; for (let i = 0; i < FISH.length; i++) if ((r -= w[i]) <= 0) { f = FISH[i]; break; }
  const [a, b] = f.kg; return { f, kg: a + (b - a) * r2 ** 2.6 };
}
export const CAST = { near: 7, far: 24 };
export class Angler {
  constructor(rand = Math.random) { Object.assign(this, { rand, st: 'ready', t: 0, held: false, out: 0, d: 0, line: 0, pull: 0, fish: null, dip: 0, dips: 0, runs: false, puff: 1, slack: 0 }); }
  press() {
    this.held = true;
    if (this.st === 'ready') { this.st = 'aim'; this.t = 0; return; }
    if (this.st === 'wait') { this.lose('early'); return; }
    if (this.st === 'bite') { this.st = 'fight'; this.t = 0; this.line = .3; this.puff = 1; this.slack = 0; this.runs = true; this.turn = .7 + this.rand() * .8; this.max = this.d + 14 + this.fish.kg * .4; this.say = 'on'; }
  }
  let() { this.held = false; if (this.st === 'aim') { this.st = 'cast'; this.d = CAST.near + (CAST.far - CAST.near) * this.out; this.t = 0; this.say = 'cast'; } }
  lose(why) { this.st = 'lost'; this.t = 0; this.why = why; this.say = 'lost'; }
  step(dt) {
    const ev = [], said = this.say; this.t += dt; if (said) { ev.push([said, this.why]); this.say = null; }
    if (this.st === 'aim') { const u = this.t / 1.15 % 2; this.out = u < 1 ? u : 2 - u; }
    else if (this.st === 'cast') { if (this.t > .95) { this.st = 'wait'; this.t = 0; this.fish = hookUp(this.out, this.rand(), this.rand()); this.at = 1.8 + this.rand() * 4.2; this.dips = this.rand() < .6 ? 1 + Math.floor(this.rand() * 2) : 0; this.nib = this.at * (.35 + this.rand() * .25); ev.push(['splash']); } }
    else if (this.st === 'wait') {
      this.dip = Math.max(0, this.dip - dt * 2.4); if (this.dips && this.t > this.nib) { this.dips--; this.dip = .45; this.nib += .7 + this.rand() * .8; this.at = Math.max(this.at, this.nib + .3); ev.push(['nibble']); }
      if (this.t > this.at) { this.st = 'bite'; this.t = 0; this.dip = 1; ev.push(['bite']); }
    } else if (this.st === 'bite') { if (this.t > 1.25) this.lose('late'); }
    else if (this.st === 'fight') this.fight(dt, ev);
    return ev;
  }
  fight(dt, ev) {
    const { f, kg } = this.fish, s = clamp(.2 + .17 * Math.log2(1 + kg * f.pull), .12, 1.02) * (f.junk ? .5 : 1);
    if ((this.turn -= dt) <= 0) { this.runs = !this.runs; this.turn = this.runs ? .8 + this.rand() * 1.1 : 1.1 + this.rand() * 1.3; if (this.runs && s > .3) ev.push(['run', s]); }
    this.pull += ((this.runs ? s : s * .22) * (.45 + .55 * this.puff) - this.pull) * (1 - Math.exp(-3.2 * dt)); this.puff = Math.max(0, this.puff - dt * (.035 + .06 * this.line) / (.5 + s));
    const want = this.held ? .3 + this.pull * 1.2 : this.pull * .5; this.line += (want - this.line) * (1 - Math.exp(-1.9 * dt));
    this.d += (this.held ? -3.3 * (1 - .72 * this.pull) : this.runs ? 2.6 * this.pull : -.1) * dt; this.slack = this.line < .1 && !f.junk ? this.slack + dt : 0;
    if (this.line >= 1) return this.lose('snap'); if (this.slack > 1.9) return this.lose('slack'); if (this.d > this.max) return this.lose('spool');
    if (this.d <= 1.4) { this.st = 'landed'; this.t = 0; ev.push(['landed', this.fish]); }
  }
  again() { this.st = 'ready'; this.t = 0; this.held = false; this.line = this.pull = this.dip = 0; this.fish = null; this.out = 0; }
}

/* ================================ tin cans ================================
   Two rails of them. Knock one off and another's put up. Hits in a row are worth more, a miss starts you again. Now and then
   one's gold, now and then one's thrown up in the air, and now and then it's Madman's stubby, which you leave alone. Places: side
   is metres to the right, up is metres off the ground, out is how far away. */
export const RAILS = [{ up: .98, out: 7, at: [-2.2, -1.1, 0, 1.1, 2.2] }, { up: 1.72, out: 8.2, at: [-2.7, -1.35, 0, 1.35, 2.7] }];
export const CAN = { time: 45, pts: 100, gold: 500, air: 250, stubby: 300, per: 5, top: 5, pump: .26 };
export class Cans {
  constructor(rand = Math.random) {
    Object.assign(this, { rand, on: false, left: CAN.time, score: 0, row: 0, bestRow: 0, hits: 0, shots: 0, oops: 0, cans: [], air: null, goldIn: 5, airIn: 9, stubIn: 7, over: false });
    RAILS.forEach((R, r) => R.at.forEach((side, i) => this.cans.push({ i: this.cans.length, r, side, up: R.up, out: R.out, st: (r + i) % 2 ? 'up' : 'off', t: this.rand() * 2, gold: false, stub: false })));
  }
  get mult() { return Math.min(CAN.top, 1 + Math.floor(this.row / CAN.per)); }
  // A shot's gone off: at which can (or 'air'), or null for a miss.
  shot(c) {
    if (this.over) return null; this.on = true; this.shots++;
    if (!c) { this.row = 0; return null; }
    if (c.stub) { const n = -Math.min(this.score, CAN.stubby); this.score += n; this.row = 0; this.oops++; c.st = 'hit'; c.t = .8; return { n, m: 1, up: false, stub: true }; }
    const m = this.mult, n = (c === 'air' ? CAN.air : c.gold ? CAN.gold : CAN.pts) * m; this.row++; this.hits++; this.bestRow = Math.max(this.bestRow, this.row); this.score += n;
    if (c === 'air') this.air = null; else { c.st = 'hit'; c.t = .55; }
    return { n, m, up: this.mult > m };
  }
  step(dt) {
    const ev = []; if (this.over) return ev; if (this.on) { this.left -= dt; if (this.left <= 0) { this.left = 0; this.over = true; return [['over']]; } }
    const up = this.cans.filter(c => c.st === 'up' && !c.stub).length, want = 5 + (this.left < 15 ? 2 : 0), gone = CAN.time - this.left;
    for (const c of this.cans) {
      c.t -= dt; if (c.st === 'hit' && c.t <= 0) { c.st = 'off'; c.gold = c.stub = false; c.t = .25 + this.rand() * .5; }
      if ((c.gold || c.stub) && c.st === 'up' && c.t <= 0) { ev.push(['gone', c]); c.st = 'off'; c.gold = c.stub = false; c.t = .5; }
    }
    const free = this.cans.filter(c => c.st === 'off' && c.t <= 0), pick = () => free.splice(Math.floor(this.rand() * free.length), 1)[0];
    if (up < want && free.length) { const c = pick(); c.st = 'up'; c.gold = this.on && gone > this.goldIn; if (c.gold) { this.goldIn = gone + 8 + this.rand() * 4; c.t = 2.6; } ev.push([c.gold ? 'gold' : 'up', c]); }
    if (this.on && gone > this.stubIn && free.length) { const c = pick(); c.st = 'up'; c.stub = true; c.t = 3; this.stubIn = gone + 5.5 + this.rand() * 4; ev.push(['stub', c]); }
    if (this.air) { const a = this.air; a.t += dt; a.vy -= 7.5 * dt; a.up += a.vy * dt; a.side += a.vs * dt; if (a.up < .1) this.air = null; }
    else if (this.on && gone > this.airIn) { const s = this.rand() < .5 ? -1 : 1; this.airIn = gone + 6 + this.rand() * 4; this.air = { side: s * 3.9, up: .4, out: 7.6, vy: 6.6, vs: -s * (2.5 + this.rand() * 1.1), t: 0 }; ev.push(['throw']); }
    return ev;
  }
}
